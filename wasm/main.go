//go:build js && wasm

// Command sshclient is the in-browser SSH client. It runs the whole SSH
// protocol (key exchange, encryption, authentication) inside the page, and
// moves only encrypted bytes through the relay WebSocket. Passwords and keys
// never leave the browser.
//
// JavaScript calls websshConnect(opts) and gets back a controller. See
// lib/ssh-client.ts for the JavaScript side of this contract.
package main

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"net"
	"sync"
	"syscall/js"
	"time"

	"golang.org/x/crypto/ssh"
)

// queue is an unbounded, ordered byte buffer. JavaScript callbacks push into
// it without blocking the event loop, and goroutines read from it.
type queue struct {
	mu     sync.Mutex
	cond   *sync.Cond
	buf    bytes.Buffer
	closed bool
	err    error
}

func newQueue() *queue {
	q := &queue{}
	q.cond = sync.NewCond(&q.mu)
	return q
}

func (q *queue) push(p []byte) {
	q.mu.Lock()
	if !q.closed {
		q.buf.Write(p)
	}
	q.mu.Unlock()
	q.cond.Broadcast()
}

func (q *queue) close(err error) {
	q.mu.Lock()
	if !q.closed {
		q.closed = true
		q.err = err
	}
	q.mu.Unlock()
	q.cond.Broadcast()
}

func (q *queue) Read(p []byte) (int, error) {
	q.mu.Lock()
	defer q.mu.Unlock()
	for q.buf.Len() == 0 && !q.closed {
		q.cond.Wait()
	}
	if q.buf.Len() > 0 {
		return q.buf.Read(p)
	}
	return 0, q.err
}

// wsConn is a net.Conn over the relay WebSocket, which JavaScript owns.
type wsConn struct {
	in   *queue
	send js.Value
}

type addr string

func (a addr) Network() string { return "websocket" }
func (a addr) String() string  { return string(a) }

func (c *wsConn) Read(p []byte) (int, error) { return c.in.Read(p) }
func (c *wsConn) Write(p []byte) (int, error) {
	c.in.mu.Lock()
	closed := c.in.closed
	c.in.mu.Unlock()
	if closed {
		return 0, net.ErrClosed
	}
	c.send.Invoke(toJS(p))
	return len(p), nil
}
func (c *wsConn) Close() error                       { c.in.close(io.EOF); return nil }
func (c *wsConn) LocalAddr() net.Addr                { return addr("browser") }
func (c *wsConn) RemoteAddr() net.Addr               { return addr("relay") }
func (c *wsConn) SetDeadline(t time.Time) error      { return nil }
func (c *wsConn) SetReadDeadline(t time.Time) error  { return nil }
func (c *wsConn) SetWriteDeadline(t time.Time) error { return nil }

func toJS(p []byte) js.Value {
	arr := js.Global().Get("Uint8Array").New(len(p))
	js.CopyBytesToJS(arr, p)
	return arr
}

func fromJS(v js.Value) []byte {
	if v.Type() == js.TypeString {
		return []byte(v.String())
	}
	p := make([]byte, v.Get("length").Int())
	js.CopyBytesToGo(p, v)
	return p
}

func authMethods(password, key, passphrase string) ([]ssh.AuthMethod, error) {
	var methods []ssh.AuthMethod
	if key != "" {
		signer, err := ssh.ParsePrivateKey([]byte(key))
		var missing *ssh.PassphraseMissingError
		if errors.As(err, &missing) {
			if passphrase == "" {
				return nil, errors.New("this private key is encrypted: enter its passphrase")
			}
			signer, err = ssh.ParsePrivateKeyWithPassphrase([]byte(key), []byte(passphrase))
		}
		if err != nil {
			return nil, fmt.Errorf("could not read the private key: %v", err)
		}
		methods = append(methods, ssh.PublicKeys(signer))
	}
	if password != "" {
		methods = append(methods,
			ssh.Password(password),
			// Many servers ask for the password through keyboard-interactive.
			ssh.KeyboardInteractive(func(_, _ string, questions []string, echos []bool) ([]string, error) {
				answers := make([]string, len(questions))
				for i := range questions {
					if !echos[i] {
						answers[i] = password
					}
				}
				return answers, nil
			}),
		)
	}
	if len(methods) == 0 {
		return nil, errors.New("enter a password or a private key")
	}
	return methods, nil
}

func connect(_ js.Value, args []js.Value) any {
	opts := args[0]
	in := newQueue()
	stdin := newQueue()
	conn := &wsConn{in: in, send: opts.Get("send")}

	var mu sync.Mutex
	var session *ssh.Session
	var client *ssh.Client
	var closeOnce sync.Once
	finish := func(err error) {
		closeOnce.Do(func() {
			msg := ""
			if err != nil && !errors.Is(err, io.EOF) {
				msg = err.Error()
			}
			opts.Call("onClose", msg)
		})
	}

	go func() {
		auth, err := authMethods(opts.Get("password").String(), opts.Get("privateKey").String(), opts.Get("passphrase").String())
		if err != nil {
			finish(err)
			return
		}
		cfg := &ssh.ClientConfig{
			User:          opts.Get("user").String(),
			Auth:          auth,
			ClientVersion: "SSH-2.0-WebSSHClient",
			HostKeyCallback: func(_ string, _ net.Addr, key ssh.PublicKey) error {
				verdict := opts.Call("onHostKey", ssh.FingerprintSHA256(key), key.Type()).String()
				if verdict != "ok" {
					return errors.New("host key rejected")
				}
				return nil
			},
		}
		target := opts.Get("target").String()
		sc, chans, reqs, err := ssh.NewClientConn(conn, target, cfg)
		if err != nil {
			finish(err)
			return
		}
		c := ssh.NewClient(sc, chans, reqs)
		s, err := c.NewSession()
		if err != nil {
			c.Close()
			finish(err)
			return
		}
		modes := ssh.TerminalModes{ssh.ECHO: 1, ssh.TTY_OP_ISPEED: 115200, ssh.TTY_OP_OSPEED: 115200}
		if err := s.RequestPty("xterm-256color", opts.Get("rows").Int(), opts.Get("cols").Int(), modes); err != nil {
			c.Close()
			finish(err)
			return
		}
		w, _ := s.StdinPipe()
		out, _ := s.StdoutPipe()
		errOut, _ := s.StderrPipe()
		onData := opts.Get("onData")
		pump := func(r io.Reader) {
			buf := make([]byte, 32*1024)
			for {
				n, err := r.Read(buf)
				if n > 0 {
					onData.Invoke(toJS(buf[:n]))
				}
				if err != nil {
					return
				}
			}
		}
		go pump(out)
		go pump(errOut)
		if err := s.Shell(); err != nil {
			c.Close()
			finish(err)
			return
		}
		mu.Lock()
		session, client = s, c
		mu.Unlock()
		opts.Call("onReady")
		go io.Copy(w, stdin)
		err = s.Wait()
		c.Close()
		var exit *ssh.ExitMissingError
		if errors.As(err, &exit) {
			err = nil
		}
		var exitErr *ssh.ExitError
		if errors.As(err, &exitErr) {
			err = nil
		}
		finish(err)
	}()

	return js.ValueOf(map[string]any{
		// push delivers bytes that arrived on the WebSocket.
		"push": js.FuncOf(func(_ js.Value, a []js.Value) any {
			in.push(fromJS(a[0]))
			return nil
		}),
		// transportClosed reports that the WebSocket closed.
		"transportClosed": js.FuncOf(func(_ js.Value, a []js.Value) any {
			in.close(errors.New(a[0].String()))
			stdin.close(io.EOF)
			return nil
		}),
		// write sends keystrokes to the remote shell.
		"write": js.FuncOf(func(_ js.Value, a []js.Value) any {
			stdin.push(fromJS(a[0]))
			return nil
		}),
		"resize": js.FuncOf(func(_ js.Value, a []js.Value) any {
			cols, rows := a[0].Int(), a[1].Int()
			mu.Lock()
			s := session
			mu.Unlock()
			if s != nil {
				go s.WindowChange(rows, cols)
			}
			return nil
		}),
		"close": js.FuncOf(func(_ js.Value, _ []js.Value) any {
			mu.Lock()
			c := client
			mu.Unlock()
			stdin.close(io.EOF)
			go func() {
				if c != nil {
					c.Close()
				}
				in.close(io.EOF)
			}()
			return nil
		}),
	})
}

func main() {
	js.Global().Set("websshConnect", js.FuncOf(connect))
	select {}
}
