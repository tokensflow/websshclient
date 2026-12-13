import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for iPad – SSH in Safari, No App Needed" },
  description:
    "Use your iPad as an SSH terminal in Safari, no App Store app required. Loading a key from Files, getting Esc and Ctrl with a hardware keyboard, and why sessions drop in the background.",
  alternates: { canonical: "/free-ssh-client-for-ipad" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function IpadPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for iPad, right in Safari</h1>
      <p className="mt-4 text-lg">
        An iPad with a keyboard case is a decent machine for server work, and you do not need an SSH app from the App
        Store for it. Open the terminal in Safari and you get a full xterm with colors, so vim, htop, and tmux work.
      </p>

      <h2>Connect from an iPad</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link> in Safari.</li>
        <li>Enter host, port, and user name.</li>
        <li>
          For key login, put the private key in the Files app first (iCloud Drive or On My iPad), then tap the file
          button and pick it. You can also paste the key text from a password manager.
        </li>
        <li>Tap Connect, check the fingerprint, then tap the terminal to bring up the keyboard.</li>
      </ol>

      <h2>Keyboards on the iPad</h2>
      <p>
        The on-screen keyboard has Tab but no Esc, Ctrl, or arrow keys, and the terminal has no extra key row yet. For
        anything beyond typing commands, use a hardware keyboard.
      </p>
      <ul>
        <li><strong>No Esc key?</strong> Apple&apos;s Magic Keyboard and Smart Keyboard have none. Press <strong>Ctrl+[</strong>, which sends Esc and works in vim. Or remap Caps Lock to Escape in Settings → General → Keyboard → Hardware Keyboard → Modifier Keys.</li>
        <li><strong>Ctrl</strong> works for Ctrl+C, Ctrl+D, and tmux&apos;s Ctrl+B prefix.</li>
        <li><strong>Cmd+C and Cmd+V</strong> copy and paste. Hold Cmd on its own to see the shortcuts Safari keeps for itself, such as Cmd+W and Cmd+T.</li>
        <li><strong>Option</strong> types special characters rather than acting as Meta, as on a Mac; press Esc (or Ctrl+[) then B for word movement.</li>
      </ul>

      <h2>Multitasking and background</h2>
      <p>
        When Safari goes to the background, iPadOS may suspend the page, and the connection to your server drops after
        a short while. Keep the terminal visible in Split View or Stage Manager next to your docs, and work inside{" "}
        <code>tmux</code> so you can reattach after a drop. Rotating the iPad or resizing the window refits the
        terminal and tells the server the new size.
      </p>

      <h2>Common errors on an iPad</h2>
      <ul>
        <li><strong>Connection to the relay was lost</strong>: Safari was backgrounded or the iPad slept. Reconnect and run <code>tmux attach</code>.</li>
        <li><strong>Disconnected after 10 minutes without input</strong>: the idle limit, which also applies while you read docs in the other half of the screen.</li>
        <li><strong>could not read the private key</strong>: a key pasted from Notes can pick up changes; load it as a file from Files instead.</li>
      </ul>
      <p>
        Free use limits are on <Link href="/pricing" className="underline">pricing</Link>.
      </p>

      <OtherPlatforms current="/free-ssh-client-for-ipad" />
      <GuideLinks current="/free-ssh-client-for-ipad" />
    </article>
  );
}
