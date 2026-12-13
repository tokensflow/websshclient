import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Online SSH – Reach Your Server in an Emergency, From Any Browser" },
  description:
    "Site down and your laptop is not with you? Get a shell on your VPS from any browser in a minute: what to have ready, what to check, and what to do if SSH itself is broken.",
  alternates: { canonical: "/online-ssh" },
};

const ol = "mb-4 list-decimal space-y-2 pl-6";

export default function OnlineSshPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Online SSH for when something breaks and your laptop is elsewhere</h1>
      <p className="mt-4 text-lg">
        Your site is down, you are on a friend&apos;s computer or your phone, and you need a shell now. Online SSH gets
        you there without installing anything or making an account. This page is the short checklist.
      </p>

      <h2>What you need with you</h2>
      <ul>
        <li>The server&apos;s IP address or host name, and the SSH port if it is not 22.</li>
        <li>The username, often <code>root</code>, <code>ubuntu</code>, or <code>debian</code> on fresh VPSes.</li>
        <li>
          A password, or the private key itself. If your server only accepts keys and the key is on the laptop at home,
          online SSH cannot help; use your provider&apos;s web console instead (below).
        </li>
      </ul>
      <p>
        A copy of an emergency key in your password manager is the easiest way to always have one. Encrypted keys work;
        you enter the passphrase in the form.
      </p>

      <h2>Get in, in four steps</h2>
      <ol className={ol}>
        <li>Open the <Link href="/terminal" className="underline">SSH terminal</Link>. The SSH client starts downloading right away.</li>
        <li>Enter host, port, username, and the password or key, then press Connect.</li>
        <li>
          Check the host key fingerprint. If you do not know it by heart, it is fine to accept it now and verify later
          with <code>ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub</code> on the server.
        </li>
        <li>Start <code>tmux</code> (or <code>screen</code>) before you run anything long, so a dropped connection does not kill your fix.</li>
      </ol>

      <h2>First commands when a site is down</h2>
      <ul>
        <li><code>df -h</code>: a full disk stops databases and logs more often than anything else.</li>
        <li><code>free -m</code> and <code>dmesg | tail</code>: look for the out-of-memory killer.</li>
        <li><code>systemctl --failed</code> and <code>journalctl -u nginx -n 50</code>: which service died, and why.</li>
        <li><code>systemctl restart</code> the service, then check it from outside.</li>
      </ul>

      <h2>If the connection fails</h2>
      <ul>
        <li><strong>Timed out connecting:</strong> SSH may be down, or your firewall only allows certain IPs. Our relay connects from Cloudflare&apos;s network, not from your device.</li>
        <li><strong>Could not reach:</strong> nothing is listening on that port; the server may be off or out of memory.</li>
        <li><strong>Unable to authenticate:</strong> wrong user or password, or the server allows keys only.</li>
      </ul>
      <p>
        In all three cases, open your provider&apos;s web console (DigitalOcean, Hetzner, Vultr, Linode, and Lightsail
        all have one). It shows the server&apos;s own screen and works when SSH does not.
      </p>

      <h2>On a borrowed computer</h2>
      <p>
        Your password and key stay in the tab&apos;s memory and are gone when you close it. Use a private window so the
        accepted host key is not left in that browser, and paste the key instead of saving it to the machine&apos;s
        disk. Free use is limited to 2 sessions at once and 60 minutes each, which covers an emergency; see{" "}
        <Link href="/pricing" className="underline">pricing</Link> for the rest.
      </p>

      <GuideLinks current="/online-ssh" />
    </article>
  );
}
