import type { Metadata } from "next";
import Link from "next/link";
import TerminalClient from "./TerminalClient";
import WaitlistForm from "../WaitlistForm";

export const metadata: Metadata = {
  title: { absolute: "Online SSH Terminal – Free Web SSH in Your Browser" },
  description:
    "Paste a host and connect. A free online SSH terminal that runs in your browser — nothing to download. Join the waitlist to save servers and sync across devices.",
  alternates: { canonical: "/terminal" },
};

const appJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Web SSH Client",
  url: "https://websshclient.com/terminal",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any (web browser)",
  description:
    "A free online SSH terminal that runs in your browser. Password and private key login; SSH encryption runs on your device.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function TerminalPage() {
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="bg-[#09090b] px-3 pt-2 text-sm font-semibold text-zinc-300">Online SSH Terminal</h1>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }} />
      <TerminalClient />

      <div className="prose-page mx-auto w-full max-w-3xl px-4 py-10">
        <p>
          Enter the host name or IP address of your server, the SSH port (22 unless you changed it), and your username.
          Then log in with a password or a private key. Keys in OpenSSH, PEM, and PKCS#8 format work, and encrypted keys
          ask for their passphrase. The first time you connect to a server, you see its host key fingerprint; compare it
          with your server&apos;s before you continue. This browser remembers it and warns you if it changes.
        </p>
        <p>
          The terminal supports colors, resizing, copy and paste, and full-screen programs such as vim, htop, and tmux.
          Only servers on the public internet can be reached; private and local network addresses are refused. A session
          ends after 60 minutes, or after 10 minutes without input, and you can run 2 sessions at once.
        </p>
        <div className="not-prose my-6 max-w-md">
          <WaitlistForm
            source="terminal"
            label="Sign up for a free account to save servers and sync them across devices (coming soon): join the waitlist."
          />
        </div>

        <h2>Supported authentication methods</h2>
        <ul>
          <li>Password, including servers that ask for it through keyboard-interactive login.</li>
          <li>Private key: Ed25519, ECDSA, and RSA, pasted or loaded from a file, with or without a passphrase.</li>
        </ul>
        <p>
          Your password and key are used only by the SSH client in this tab. See{" "}
          <Link href="/security" className="underline">security</Link>.
        </p>

        <h2>Check for yourself where SSH runs</h2>
        <p>
          A web SSH tool either runs SSH in your browser or on its own server, and you can tell which from your
          browser&apos;s developer tools. Open them (F12, or Cmd+Option+I on a Mac), go to the Network panel, and reload
          this page.
        </p>
        <ul>
          <li>
            <strong>The SSH client loads into the page.</strong> Before you press Connect, the list shows{" "}
            <code>ssh.wasm</code> (type wasm, about 1.8 MB transferred) and <code>wasm_exec.js</code>. That file is
            the SSH client, built from the <code>wasm/</code> folder of the{" "}
            <a href="https://github.com/tokensflow/websshclient" className="underline">public source code</a>.
          </li>
          <li>
            <strong>Only the host and port go to the relay.</strong> Connect, then filter the list by WS. The one
            WebSocket is <code>wss://websshclient.com/relay?host=…&amp;port=…</code>; its address carries no user name or
            password.
          </li>
          <li>
            <strong>The frames are SSH, sent by your browser.</strong> Open that WebSocket&apos;s Messages tab (Response
            in Firefox). The relay first sends one text message, <code>{`{"type":"open"}`}</code>. The first binary frame
            your browser sends reads <code>SSH-2.0-WebSSHClient</code>, the version line of the SSH client in this page,
            and your server answers with its own, such as <code>SSH-2.0-OpenSSH_9.6</code>. The next few frames still
            show readable algorithm and key type names, because SSH negotiates them before encryption starts.
          </li>
          <li>
            <strong>Everything after that is encrypted.</strong> Type a word you will recognise, such as{" "}
            <code>echo pineapple42</code>. It shows on screen, but view the frames as UTF-8 or hex and no frame
            contains it, and none contains your password. A tool that runs SSH on its server looks different: your
            password goes out in a request, and its frames carry readable terminal text.
          </li>
          <li>
            <strong>The host key check happens here.</strong> The fingerprint prompt on first connection is a dialog
            from this page, and the accepted fingerprint is kept under <code>webssh.knownHosts</code> in this
            site&apos;s local storage (Application panel in Chrome, Storage in Firefox).
          </li>
        </ul>
        <p>
          What the relay itself does you can read in <code>worker/index.mjs</code> and <code>relay/relay.mjs</code>: it
          opens a TCP connection and copies bytes, and logs only the time, your IP, target host and port, duration, byte
          counts, and why the session ended. To see those log lines yourself, run the{" "}
          <Link href="/self-hosted" className="underline">self-hosted</Link> image and watch <code>docker logs webssh</code>.
        </p>

        <p>
          Using a phone or tablet? See the tips for{" "}
          <Link href="/free-ssh-client-for-ipad" className="underline">iPad</Link>,{" "}
          <Link href="/free-ssh-client-for-iphone" className="underline">iPhone</Link>, and{" "}
          <Link href="/free-ssh-client-for-android" className="underline">Android</Link>.
        </p>
        <p>
          Emergency access: the <Link href="/online-ssh" className="underline">online SSH checklist</Link> covers what to
          have ready and what to do when SSH itself is down.
        </p>

        <p className="mt-8 flex gap-5 text-sm">
          <Link href="/" className="text-emerald-400 underline">Web SSH Client home</Link>
          <Link href="/pricing" className="text-emerald-400 underline">Pricing</Link>
        </p>
      </div>
    </div>
  );
}
