import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Web SSH – How SSH in the Browser Works and Where It Stops" },
  description:
    "What happens when you SSH from a web page: the SSH client runs in your tab as WebAssembly, a relay carries encrypted bytes, and these are the limits you should know.",
  alternates: { canonical: "/web-ssh" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function WebSshPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Web SSH: how SSH in a browser works, and where it stops</h1>
      <p className="mt-4 text-lg">
        Web SSH means logging in to a server from a web page instead of a terminal program. Browsers cannot open raw
        TCP connections, so every web SSH tool needs a server in the middle. What matters is what that server can see.
        This page explains how ours is built and what it cannot do yet.
      </p>
      <p>
        <Link href="/terminal" className="text-emerald-400 underline">Open the SSH terminal</Link> to try it, or read on
        first.
      </p>

      <h2>The path of one connection</h2>
      <ol className={ol}>
        <li>
          The terminal page downloads an SSH client, Go&apos;s <code>golang.org/x/crypto/ssh</code> compiled to
          WebAssembly. It is about 2 MB and is fetched once while you fill in the form.
        </li>
        <li>
          When you press Connect, the page opens a WebSocket to our relay and tells it only the host and port.
        </li>
        <li>
          The relay resolves the name, refuses private and local addresses, and opens a TCP connection to the IP it
          checked. It waits up to 15 seconds for the server to answer.
        </li>
        <li>
          From then on the relay copies bytes in both directions. The SSH client in your tab does the key exchange,
          checks the host key, logs in, and asks for a terminal of type <code>xterm-256color</code>.
        </li>
        <li>What you type goes into the encrypted channel in the tab; the output comes back the same way and is drawn by xterm.js.</li>
      </ol>
      <p>
        Because encryption starts in the tab, the relay never holds your password, key, commands, or output. It logs
        the time, your IP, the target, the session length, byte counts, and why the session ended.{" "}
        <Link href="/security" className="underline">Security</Link> covers this in detail.
      </p>

      <h2>Two other ways web SSH tools are built</h2>
      <p>
        Many hosted tools run the SSH client on their own server: you send them your password, they log in for you,
        and they stream the screen back. That is simpler to build, but the operator can read everything. Your VPS
        provider&apos;s web console is a third kind: it attaches to the machine&apos;s virtual screen, works even when
        SSH is broken, but only for servers at that provider.
      </p>

      <h2>Limits of web SSH here</h2>
      <ul>
        <li>Only servers on the public internet. Private ranges such as 10.x and 192.168.x, loopback, and cloud metadata addresses are refused, checked after DNS.</li>
        <li>Your server sees the connection coming from Cloudflare&apos;s network, not your own IP. A firewall that only allows your home IP will make the connection time out.</li>
        <li>Login by password or private key (Ed25519, ECDSA, RSA). A server that asks keyboard-interactive questions gets your password as every hidden answer, so one-time codes from an authenticator app do not work.</li>
        <li>No ssh-agent, no hardware security keys, no <code>~/.ssh/config</code> aliases, and no jump hosts.</li>
        <li>No file transfer (SFTP or scp) and no port forwarding. One shell per session.</li>
        <li>No accounts yet, so nothing is saved: you type the host and credentials each time. The host key fingerprints you accept are remembered in that browser&apos;s local storage.</li>
        <li>2 sessions at once per IP, 60 minutes per session, disconnect after 10 minutes without input, and 40 connections per day. See <Link href="/pricing" className="underline">pricing</Link>.</li>
      </ul>

      <h2>When a desktop ssh is still the better tool</h2>
      <p>
        If you copy files, forward ports, hop through a bastion, or keep sessions open all day, use OpenSSH on your own
        computer. Web SSH is for when that computer is not with you, or cannot install anything: a work laptop, a
        Chromebook, a tablet, or a phone. If you need private-network targets or different limits, you can{" "}
        <Link href="/self-hosted" className="underline">run the same service yourself</Link>. Looking after several
        servers? <Link href="/vps-management" className="underline">VPS management</Link> covers working across them.
      </p>

      <GuideLinks current="/web-ssh" />
    </article>
  );
}
