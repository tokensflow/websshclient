import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for Android – SSH in Chrome, Nothing to Install" },
  description:
    "Connect to your server from an Android phone or tablet in Chrome. Which keyboard gives you Ctrl and Esc, loading a key from Downloads, and errors you are likely to see.",
  alternates: { canonical: "/free-ssh-client-for-android" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function AndroidPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for Android, in Chrome</h1>
      <p className="mt-4 text-lg">
        Android has good SSH apps, but on a work phone, a borrowed tablet, or when you simply do not want another app
        holding your keys, Chrome is enough. The terminal runs in the page, and your key stays in the tab.
      </p>

      <h2>Connect from Android</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link> in Chrome, Firefox, or Samsung Internet.</li>
        <li>Enter host, port, and user name.</li>
        <li>
          For a key, tap the file button and choose it from Downloads or Drive; Android&apos;s file picker shows files
          without extensions such as <code>id_ed25519</code>. Or paste the key text.
        </li>
        <li>Tap Connect, check the fingerprint, then tap the terminal to open the keyboard.</li>
      </ol>

      <h2>Pick a keyboard with Ctrl and Esc</h2>
      <p>
        Gboard and Samsung Keyboard have no Ctrl, Esc, Tab, or arrow keys, and the terminal has no key row of its own
        yet. Android, unlike iOS, lets you switch keyboards: install <strong>Hacker&apos;s Keyboard</strong> from Google
        Play, which has a full PC layout with Ctrl, Esc, Tab, and arrows, and switch to it only while you use the
        terminal. A USB-C or Bluetooth keyboard works too.
      </p>
      <p>
        Predictive keyboards sometimes hold back a word until you press space, or replace it with a correction. If
        letters arrive late or change, turn off suggestions for that keyboard or switch to Hacker&apos;s Keyboard.
      </p>

      <h2>Gestures and the background</h2>
      <ul>
        <li>The back gesture leaves the page and ends the session, so swipe from the screen edge with care while connected.</li>
        <li>When the screen turns off, Android may pause Chrome and the connection drops. Run long tasks in <code>tmux</code> and reattach.</li>
        <li>To paste a command, long-press the terminal and choose Paste if your browser offers it, or paste from the keyboard&apos;s clipboard button.</li>
        <li>On tablets and foldables, unfolding or rotating refits the terminal to the new size.</li>
      </ul>

      <h2>Common errors on Android</h2>
      <ul>
        <li><strong>Timed out connecting</strong>: if you whitelisted your phone&apos;s IP in the server firewall, that does not help; the server sees our relay&apos;s address.</li>
        <li><strong>this private key is encrypted: enter its passphrase</strong>: keys exported from apps such as Termux or JuiceSSH are often encrypted; type the passphrase in the field below the key.</li>
        <li><strong>Session reached the 60-minute limit</strong>: free sessions last an hour. Reconnect; see <Link href="/pricing" className="underline">pricing</Link> for all limits.</li>
      </ul>

      <OtherPlatforms current="/free-ssh-client-for-android" />
      <GuideLinks current="/free-ssh-client-for-android" />
    </article>
  );
}
