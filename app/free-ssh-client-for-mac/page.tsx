import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for Mac – SSH From Safari or Chrome" },
  description:
    "Use a free browser SSH client on macOS: when it beats Terminal.app, how to pick a key from the hidden ~/.ssh folder, how Option and Cmd keys behave, and fixes for common errors.",
  alternates: { canonical: "/free-ssh-client-for-mac" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function MacPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for Mac, without opening Terminal</h1>
      <p className="mt-4 text-lg">
        Every Mac already has <code>ssh</code> in Terminal.app. A browser client is for the other Macs: a managed work
        machine, a shared studio computer, or a friend&apos;s MacBook where you do not want your keys in their home
        folder. It runs in Safari, Chrome, or Firefox.
      </p>

      <h2>Connect from macOS</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link>.</li>
        <li>Enter host, port, and user name.</li>
        <li>
          For key login, choose Private key and the file button. The <code>~/.ssh</code> folder is hidden: press{" "}
          <strong>Cmd+Shift+.</strong> in the file dialog to show hidden files, or <strong>Cmd+Shift+G</strong> and type{" "}
          <code>~/.ssh</code>. Pick the file without <code>.pub</code>.
        </li>
        <li>Connect, and compare the fingerprint with <code>ssh-keygen -lf</code> output from the server.</li>
      </ol>

      <h2>Keyboard differences on a Mac</h2>
      <ul>
        <li><strong>Cmd+C</strong> and <strong>Cmd+V</strong> copy and paste. <strong>Ctrl+C</strong> interrupts, so the two never clash.</li>
        <li><strong>Option is not Meta.</strong> Option+B types &ldquo;∫&rdquo; instead of moving back a word, because the terminal leaves Option to macOS for special characters. Press Esc then B (or Esc then F) for word movement in bash and zsh.</li>
        <li><strong>Cmd+A</strong> selects the whole terminal buffer. Right-click selects the word under the pointer, ready to copy.</li>
        <li><strong>Cmd+W</strong> closes the tab and ends the session. Ctrl+W still deletes a word in the shell.</li>
      </ul>

      <h2>If your key lives in the macOS Keychain</h2>
      <p>
        If you added your key with <code>ssh-add --apple-use-keychain</code>, its passphrase is in the Keychain and you
        may have forgotten it. The browser cannot use the Keychain or ssh-agent, so it asks for the passphrase. Find it
        in Keychain Access by searching for &ldquo;SSH&rdquo;, or make a separate key for browser use.
      </p>

      <h2>Common errors on a Mac</h2>
      <ul>
        <li><strong>host key rejected</strong>: you pressed Cancel at the fingerprint prompt. If the warning said the key CHANGED and you reinstalled the server, that is expected; otherwise stop and find out why.</li>
        <li><strong>could not read the private key</strong>: you picked the <code>.pub</code> file or a certificate (<code>-cert.pub</code>).</li>
        <li><strong>Could not reach host:port</strong>: nothing answered on that port. If you use a nonstandard port in <code>~/.ssh/config</code>, type it in the Port field; the browser does not read that file.</li>
      </ul>
      <p>
        Limits for free use are listed on <Link href="/pricing" className="underline">pricing</Link>.
      </p>

      <OtherPlatforms current="/free-ssh-client-for-mac" />
      <GuideLinks current="/free-ssh-client-for-mac" />
    </article>
  );
}
