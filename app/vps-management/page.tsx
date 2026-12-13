import type { Metadata } from "next";
import Link from "next/link";
import GuideLinks from "../GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "VPS Management From the Browser – Working Across Several Servers" },
  description:
    "Look after three or four VPSes without a laptop full of SSH config: a server list, one key per device, a few habits, and what a browser SSH client can and cannot do for you today.",
  alternates: { canonical: "/vps-management" },
};

export default function VpsManagementPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">VPS management across several servers, from any browser</h1>
      <p className="mt-4 text-lg">
        One VPS is easy to remember. By the third, at two providers, with different users and ports, the hard part is
        no longer typing commands but knowing where you are and how to get in. This page is about that part.
      </p>

      <h2>What Web SSH Client does for several servers today</h2>
      <p>
        Honestly, not much beyond the connection itself. There are no accounts yet, so it saves no server list, no
        usernames, and no keys: you enter host, port, user, and credentials each time. Two things do carry over. Each
        server&apos;s host key fingerprint is remembered in your browser, so you are warned if one changes. And you can
        keep 2 sessions open at once from one IP, in two tabs, for example a web server and its database server.
        Saved servers synced across devices are planned for the{" "}
        <Link href="/pricing" className="underline">Pro plan</Link> and are not available.
      </p>

      <h2>Keep your own server list</h2>
      <p>
        Until saving exists, a short note in your password manager works well and goes everywhere with you. For each
        server write the name, provider, IP, SSH port, login user, which key it accepts, and what runs on it. Store the
        host key fingerprint too: run <code>ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub</code> on each server once,
        and you can check the fingerprint the terminal shows on first connection against your note.
      </p>

      <h2>Habits that make several VPSes manageable</h2>
      <ul>
        <li>Use the same login user name on every server, with sudo, instead of root on some and ubuntu on others.</li>
        <li>Give each device its own key and add all of them to <code>authorized_keys</code>. Losing a phone then means deleting one line, not rotating everything.</li>
        <li>Set a hostname that says what the server does (<code>hostnamectl set-hostname db-1</code>), so the prompt tells you where you typed.</li>
        <li>Turn on automatic security updates (<code>unattended-upgrades</code> on Debian and Ubuntu, <code>dnf-automatic</code> on Fedora and RHEL).</li>
        <li>Run long jobs inside <code>tmux</code>. Browser sessions end after 60 minutes or 10 idle minutes; tmux keeps the work running and <code>tmux attach</code> brings it back.</li>
      </ul>

      <h2>Reaching servers that are not on the public internet</h2>
      <p>
        websshclient.com connects only to public addresses. If some of your machines live on a private network, a
        WireGuard or Tailscale mesh for example, you have two options. Log in to a public VPS and ssh onward from its
        shell, which needs a key stored on that VPS, since agent forwarding is not available. Or{" "}
        <Link href="/self-hosted" className="underline">run the service yourself</Link> inside that network with{" "}
        <code>ALLOW_PRIVATE_TARGETS=true</code>, which lets it reach 10.x, 172.16–31.x, 192.168.x, and 100.64.0.0/10
        addresses. Keep such an instance behind a VPN or login.
      </p>

      <h2>What to use something else for</h2>
      <p>
        Copying files between servers, port forwarding to a database admin page, and running the same command on ten
        machines at once are outside what this client does. Do them from a shell on one of your servers
        (<code>rsync</code>, <code>scp</code>, a loop over <code>ssh</code>) or with a configuration tool such as
        Ansible. For a quick look at a single server, the{" "}
        <Link href="/online-ssh" className="underline">emergency checklist</Link> is shorter.
      </p>

      <GuideLinks current="/vps-management" />
    </article>
  );
}
