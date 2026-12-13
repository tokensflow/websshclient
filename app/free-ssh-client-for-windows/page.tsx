import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for Windows – No PuTTY, No Install" },
  description:
    "SSH from Windows 10 or 11 in Edge or Chrome without installing PuTTY. How to load your key (including .ppk files), copy and paste, and fix common connection errors.",
  alternates: { canonical: "/free-ssh-client-for-windows" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function WindowsPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for Windows, in your browser</h1>
      <p className="mt-4 text-lg">
        On a Windows PC where you cannot or would rather not install PuTTY, open the terminal in Edge, Chrome, or
        Firefox and connect. It is free, needs no account, and works the same on Windows 10 and 11.
      </p>

      <h2>Connect from Windows</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link> in your browser.</li>
        <li>Type the server&apos;s IP or host name, the port, and your user name.</li>
        <li>
          Choose Password, or choose Private key and press the file button. Your OpenSSH keys are in{" "}
          <code>C:\Users\&lt;you&gt;\.ssh\</code>; pick <code>id_ed25519</code> or <code>id_rsa</code>, not the{" "}
          <code>.pub</code> file. Typing <code>%USERPROFILE%\.ssh</code> in the file dialog&apos;s address bar jumps there.
        </li>
        <li>Press Connect and compare the host key fingerprint with your server&apos;s.</li>
      </ol>

      <h2>Coming from PuTTY: convert .ppk keys first</h2>
      <p>
        The terminal reads OpenSSH, PEM, and PKCS#8 keys, not PuTTY&apos;s <code>.ppk</code> format. Open the key in
        PuTTYgen, then choose Conversions → Export OpenSSH key and load the exported file. If your Windows has the
        built-in OpenSSH client, keys made with <code>ssh-keygen</code> in PowerShell already work as they are.
      </p>

      <h2>Keyboard differences on Windows</h2>
      <ul>
        <li><strong>Ctrl+C</strong> interrupts the running command, as in any Linux terminal. It does not copy. To copy, select text with the mouse, right-click, and choose Copy.</li>
        <li><strong>Ctrl+Shift+V</strong> or right-click → Paste pastes. Plain Ctrl+V sends Ctrl+V to the server, which bash reads as &ldquo;insert the next key literally&rdquo;.</li>
        <li><strong>Ctrl+W</strong> closes the browser tab before the terminal sees it, and the session with it. In bash use Alt+Backspace to delete a word; in nano use F6 to search instead of Ctrl+W.</li>
        <li><strong>Alt</strong> works as Meta, so Alt+B and Alt+F move by word in bash.</li>
      </ul>

      <h2>Common errors on Windows</h2>
      <ul>
        <li><strong>could not read the private key: ssh: no key found</strong>: usually a .ppk file or the .pub file. Convert or pick the private key.</li>
        <li><strong>this private key is encrypted: enter its passphrase</strong>: fill in the passphrase field under the key.</li>
        <li><strong>Timed out connecting</strong>: a corporate network may block outgoing connections, or the server&apos;s firewall only allows your office IP. Our relay connects from Cloudflare, not from your PC.</li>
      </ul>
      <p>
        Free use allows 2 sessions at once and 40 connections a day; see <Link href="/pricing" className="underline">pricing</Link>.
      </p>

      <OtherPlatforms current="/free-ssh-client-for-windows" />
      <GuideLinks current="/free-ssh-client-for-windows" />
    </article>
  );
}
