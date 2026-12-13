import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for iPhone – Fix Your Server From Your Phone" },
  description:
    "SSH from an iPhone in Safari for quick fixes: what fits on a small screen, how to work without Ctrl and Esc keys, curly quotes, and what to do when the session drops.",
  alternates: { canonical: "/free-ssh-client-for-iphone" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function IphonePage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for iPhone, for quick fixes on the go</h1>
      <p className="mt-4 text-lg">
        An iPhone is not where you want to edit config files for an hour, but it is often the only thing in your
        pocket when a service falls over. The terminal works in Safari with no app to install, and on a phone screen
        it uses a smaller font so more of each line fits.
      </p>

      <h2>Connect from an iPhone</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link> in Safari.</li>
        <li>Enter host, port, and user name.</li>
        <li>
          For a key, copy it from your password manager and paste it into the key box, or pick it from the Files app.
          Copy it before you start: switching apps mid-session can drop the connection.
        </li>
        <li>Tap Connect, check the fingerprint, then tap the black terminal area to type.</li>
      </ol>

      <h2>Working without Ctrl and Esc</h2>
      <p>
        The iPhone keyboard has no Ctrl, Esc, or arrow keys, and the terminal does not add an extra key row yet. That
        means you cannot press Ctrl+C to stop a command or leave vim with Esc from the on-screen keyboard. Plan around it:
      </p>
      <ul>
        <li>Prefer commands that end on their own: <code>tail -n 50</code> instead of <code>tail -f</code>, <code>top -b -n 1</code> instead of top, or wrap them as <code>timeout 30 &lt;command&gt;</code>.</li>
        <li>Use <code>sed -i</code> or <code>echo ... &gt;&gt;</code> for one-line config changes instead of opening an editor.</li>
        <li>If something hangs, open the terminal in a second Safari tab (2 sessions are allowed) and <code>kill</code> it from there.</li>
        <li>For longer work, pair a Bluetooth keyboard; Ctrl and Esc then work normally.</li>
      </ul>

      <h2>Small-screen tips</h2>
      <p>
        Turn the phone sideways: the terminal refits to the wider screen and tells the server, so <code>htop</code> and
        long log lines become readable. If quotes or double dashes come out wrong in commands, turn off Smart
        Punctuation in Settings → General → Keyboard; it turns straight quotes into curly ones that the shell does not
        understand.
      </p>

      <h2>Common errors on an iPhone</h2>
      <ul>
        <li><strong>Connection to the relay was lost</strong>: you switched apps or the screen locked. Reconnect; if you started <code>tmux</code>, your work is still there.</li>
        <li><strong>At most 2 sessions at once</strong>: an old tab still holds a session. Close it, or wait for its idle timeout.</li>
        <li><strong>Daily connection limit reached</strong>: 40 connections per day per IP on the free plan; on mobile data your IP may be shared. See <Link href="/pricing" className="underline">pricing</Link>.</li>
      </ul>

      <OtherPlatforms current="/free-ssh-client-for-iphone" />
      <GuideLinks current="/free-ssh-client-for-iphone" />
    </article>
  );
}
