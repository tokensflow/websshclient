// Browser side of the SSH connection. Loads the Go WASM SSH client
// (wasm/main.go), opens the relay WebSocket, and wires the two together.
// Credentials go to the WASM module only; the WebSocket carries the target
// host and port in its URL and then SSH-encrypted bytes.

type Controller = {
  push(data: Uint8Array): void;
  transportClosed(reason: string): void;
  write(data: Uint8Array | string): void;
  resize(cols: number, rows: number): void;
  close(): void;
};

declare global {
  interface Window {
    Go: new () => { importObject: WebAssembly.Imports; run(i: WebAssembly.Instance): Promise<void> };
    websshConnect?: (opts: object) => Controller;
  }
}

let loading: Promise<void> | null = null;

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}

/** Loads the WASM SSH client once per page. */
export function loadSshClient() {
  loading ??= (async () => {
    await loadScript("/wasm_exec.js");
    const go = new window.Go();
    const { instance } = await WebAssembly.instantiateStreaming(fetch("/ssh.wasm"), go.importObject);
    void go.run(instance);
  })().catch((err) => {
    loading = null;
    throw err;
  });
  return loading;
}

export type ConnectOptions = {
  host: string;
  port: number;
  user: string;
  password: string;
  privateKey: string;
  passphrase: string;
  cols: number;
  rows: number;
  onData(data: Uint8Array): void;
  onStatus(text: string): void;
  onReady(): void;
  onClose(error: string): void;
  onHostKey(fingerprint: string, type: string): boolean;
};

export type Session = { write(d: string): void; resize(c: number, r: number): void; close(): void };

export async function connect(o: ConnectOptions): Promise<Session> {
  o.onStatus("Loading SSH client…");
  await loadSshClient();
  o.onStatus(`Connecting to ${o.host}:${o.port}…`);

  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const url = `${proto}//${location.host}/relay?host=${encodeURIComponent(o.host)}&port=${o.port}`;
  const ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  let ctrl: Controller | null = null;
  let closed = false;
  const finish = (msg: string) => {
    if (closed) return;
    closed = true;
    o.onClose(msg);
  };

  ws.onmessage = (ev) => {
    if (typeof ev.data === "string") {
      // The relay's only text message says the TCP connection is open.
      if (ctrl) return;
      o.onStatus("Negotiating SSH…");
      ctrl = window.websshConnect!({
        target: `${o.host}:${o.port}`,
        user: o.user,
        password: o.password,
        privateKey: o.privateKey,
        passphrase: o.passphrase,
        cols: o.cols,
        rows: o.rows,
        send: (d: Uint8Array) => ws.readyState === WebSocket.OPEN && ws.send(d),
        onData: (d: Uint8Array) => o.onData(d),
        onReady: () => o.onReady(),
        onHostKey: (fp: string, type: string) => (o.onHostKey(fp, type) ? "ok" : "no"),
        onClose: (err: string) => {
          ws.close(1000);
          finish(err);
        },
      });
      return;
    }
    ctrl?.push(new Uint8Array(ev.data as ArrayBuffer));
  };
  ws.onclose = (ev) => {
    const reason = ev.reason || (ev.code === 1006 ? "Connection to the relay was lost." : "");
    if (ctrl) ctrl.transportClosed(reason || "connection closed");
    // Report the relay's reason (limits, refused host) even if SSH also errors.
    if (reason || !ctrl) finish(reason || "Connection closed.");
  };

  return {
    write: (d) => ctrl?.write(d),
    resize: (c, r) => ctrl?.resize(c, r),
    close: () => {
      ctrl?.close();
      ws.close(1000);
    },
  };
}
