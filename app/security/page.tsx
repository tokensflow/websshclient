import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Security – How Web SSH Client Handles Your Credentials",
  description:
    "Your SSH password and private key never leave your browser. The SSH protocol runs on your device, and our relay forwards only encrypted bytes. Limits and logging explained.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">How Web SSH Client handles your credentials</h1>
      <p className="mt-4 text-lg">
        Your password and private key never leave your browser. The SSH protocol runs inside the page, and our server
        only passes encrypted bytes between your browser and your server.
      </p>

      <h2>SSH runs in your browser, not on our server</h2>
      <p>
        Most web SSH tools send your password to their server, which logs in to your machine for you. That server
        could read everything you type. We built it the other way around. When you open the terminal, your browser
        downloads an SSH client compiled to WebAssembly from the Go project&apos;s <code>golang.org/x/crypto/ssh</code>{" "}
        library. That client does the key exchange, encryption, and login on your device.
      </p>
      <p>
        Our relay sees the host and port you connect to, because it has to open the TCP connection. After that it
        forwards bytes that are already encrypted with keys only your browser and your server know. It cannot read your
        password, your private key, your commands, or their output.
      </p>

      <h2>What happens to your password or key</h2>
      <ul>
        <li>It stays in the memory of your browser tab and is used only by the in-page SSH client.</li>
        <li>It is never sent to our server, never written to cookies or local storage, and never logged.</li>
        <li>When you close or reload the tab, it is gone. We have no account system in this version, so we store nothing.</li>
      </ul>

      <h2>Host key checks protect you from impostors</h2>
      <p>
        The first time you connect to a server, the terminal shows its host key fingerprint so you can compare it with
        your server&apos;s. Your browser remembers the fingerprint and warns you if it ever changes, just like the{" "}
        <code>known_hosts</code> file of the desktop ssh command. Because of this check, not even the relay could
        pretend to be your server.
      </p>

      <h2>What we log</h2>
      <p>
        We log connection metadata only: time, your IP address, the target host and port, how long the session lasted,
        how many bytes passed, and why it ended. We never log commands, keystrokes, or terminal output, and we could not
        decrypt them if we tried.
      </p>

      <h2>Limits that keep the service safe</h2>
      <ul>
        <li>The relay refuses loopback, private, link-local, and cloud metadata addresses (such as 127.0.0.1, 10.0.0.0/8, 192.168.0.0/16, 169.254.169.254, and their IPv6 equivalents), checked after DNS resolution.</li>
        <li>At most 2 sessions at once from one IP address.</li>
        <li>Sessions end after 60 minutes, or after 10 minutes without input.</li>
        <li>Connection attempts are rate-limited, with a daily cap for anonymous use.</li>
      </ul>

      <h2>What you should still do</h2>
      <ul>
        <li>Use a dedicated key for browser sessions, and avoid pasting your main key on shared computers.</li>
        <li>Check the host key fingerprint on first connection.</li>
        <li>Prefer key login and disable password login on your server where you can.</li>
      </ul>

      <p className="mt-10">
        <Link href="/terminal" className="text-emerald-400 underline">Open the SSH terminal</Link>
      </p>
    </article>
  );
}
