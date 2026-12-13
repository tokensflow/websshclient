import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks, { OtherPlatforms } from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Free SSH Client for Linux – Browser SSH When You Can't Use Yours" },
  description:
    "Linux has ssh built in, so when is a browser SSH client useful? Locked-down desktops, live USBs, kiosks, and outbound-blocked networks. Steps, shortcut clashes, and errors.",
  alternates: { canonical: "/free-ssh-client-for-linux" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function LinuxPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Free SSH client for Linux, for machines where ssh is not an option</h1>
      <p className="mt-4 text-lg">
        On your own Linux desktop, use <code>ssh</code>. A browser client earns its place elsewhere: a live USB with no
        keys on it, a library or lab machine without a terminal, a locked-down corporate image, or a network that
        blocks outgoing port 22 but allows HTTPS. The terminal talks to our relay over HTTPS on port 443, and the relay
        makes the SSH connection to your server.
      </p>

      <h2>Connect from Linux</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link> in Firefox or Chromium.</li>
        <li>Enter host, port, and user name.</li>
        <li>
          For a key, press the file button. In the GTK file dialog, <strong>Ctrl+H</strong> shows hidden folders such
          as <code>~/.ssh</code>; or type <code>~/.ssh/</code> straight into the dialog. Unlike the ssh command, the
          browser does not care about file permissions, so a key copied from a USB stick with mode 644 works.
        </li>
        <li>Connect and check the host key fingerprint.</li>
      </ol>

      <h2>Shortcut clashes with the browser</h2>
      <ul>
        <li><strong>Ctrl+Shift+V</strong> pastes. Plain Ctrl+V goes to the server as a control character.</li>
        <li><strong>Ctrl+Shift+C</strong> does not copy here: Chrome and Firefox open the element inspector. Copy with the mouse: select, right-click, Copy.</li>
        <li><strong>Ctrl+W</strong>, Ctrl+T, and Ctrl+N belong to the browser, so Ctrl+W closes the tab instead of deleting a word. Use Alt+Backspace in bash.</li>
        <li><strong>Alt</strong> sends Meta, as in GNOME Terminal and Konsole, unless your desktop has bound that combination itself.</li>
        <li>Middle-click pasting of the primary selection depends on your browser and desktop and may not work; use the clipboard instead.</li>
      </ul>

      <h2>What you lose compared with OpenSSH</h2>
      <p>
        No <code>~/.ssh/config</code>, so aliases, <code>ProxyJump</code>, and custom ports must be typed in. No
        ssh-agent and no FIDO2 security keys (<code>sk-ssh-ed25519</code>). No <code>-L</code> or <code>-R</code>{" "}
        forwarding and no scp. If you need those regularly on a restricted network, consider{" "}
        <Link href="/self-hosted" className="underline">self-hosting</Link> the relay where you control the limits.
      </p>

      <h2>Common errors on Linux</h2>
      <ul>
        <li><strong>Private, loopback, link-local, and metadata addresses are not allowed</strong>: you typed a LAN address such as 192.168.1.20, or a name that resolves to one. websshclient.com only reaches public servers.</li>
        <li><strong>Could not resolve</strong>: the name exists only in your <code>/etc/hosts</code> or local DNS. Use the public IP.</li>
        <li><strong>Too many connection attempts</strong>: more than 6 attempts in a minute from your IP. Wait a minute.</li>
      </ul>
      <p>
        Other free-plan limits are on <Link href="/pricing" className="underline">pricing</Link>.
      </p>

      <OtherPlatforms current="/free-ssh-client-for-linux" />
      <GuideLinks current="/free-ssh-client-for-linux" />
    </article>
  );
}
