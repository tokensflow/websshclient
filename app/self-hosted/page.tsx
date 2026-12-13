import type { Metadata } from "next";
import Link from "next/link";
import CopyButton from "./CopyButton";

export const metadata: Metadata = {
  title: { absolute: "Self-Hosted SSH Client – Run It in Docker on Your Own Server" },
  description:
    "Run this web SSH client on your own VPS with one docker run command. Keys and connection logs never leave your machine. Free for personal use.",
  alternates: { canonical: "/self-hosted" },
};

const IMAGE = "ghcr.io/tokensflow/websshclient:latest";
const REPO = "https://github.com/tokensflow/websshclient";

// Every command on this page was run as written against the published image.
// The data-cmd names let the release check pull them out of the HTML.
const cmd = {
  installDocker: "curl -fsSL https://get.docker.com | sh",
  pull: `docker pull ${IMAGE}`,
  run: `docker run -d --name webssh --restart unless-stopped \\
  -p 3000:3000 -v ./data:/data \\
  -e BASE_URL=http://$(curl -4fsS https://ifconfig.me):3000 \\
  ${IMAGE}`,
  open: `echo "Open http://$(curl -4fsS https://ifconfig.me):3000/terminal"`,
  runProxied: `docker run -d --name webssh --restart unless-stopped \\
  -p 127.0.0.1:3000:3000 -v ./data:/data \\
  -e BASE_URL=https://ssh.example.com -e TRUSTED_PROXIES=172.16.0.0/12 \\
  ${IMAGE}`,
  caddyfile: `ssh.example.com {
	reverse_proxy 127.0.0.1:3000
}`,
  caddyReload: "sudo systemctl reload caddy",
  nginx: `location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
}`,
  backup: "docker stop webssh && tar czf webssh-data-$(date +%F).tar.gz data && docker start webssh",
  restore: "tar xzf webssh-data-*.tar.gz",
  inspect: `docker exec webssh node --disable-warning=ExperimentalWarning -e "const db=new (require('node:sqlite').DatabaseSync)('/data/webssh.db');console.table(db.prepare('SELECT * FROM daily_connections').all())"`,
  upgradePull: `docker pull ${IMAGE}`,
  upgradeRm: "docker rm -f webssh",
  health: "curl -s localhost:3000/api/health",
  logs: "docker logs webssh",
};

const env: [string, string, string][] = [
  ["BASE_URL", "(required)", "The address people open, such as https://ssh.example.com, with no path. The relay accepts WebSocket connections only from pages served at this address; any other Origin gets 403. Comma-separate several addresses. Missing: the container exits with an error."],
  ["PORT", "3000", "Port the Node process listens on inside the container."],
  ["DATA_DIR", "/data", "Where the SQLite file is kept. Mount a volume here."],
  ["ALLOW_PRIVATE_TARGETS", "false", "true lets the relay reach 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 100.64.0.0/10, and fc00::/7. Loopback, link-local, and metadata addresses stay blocked."],
  ["TRUSTED_PROXIES", "(empty)", "IPs or CIDR ranges of reverse proxies whose X-Forwarded-For header is believed. Empty means the header is ignored."],
  ["MAX_CONCURRENT_PER_IP", "2", "Sessions one client IP may hold at once."],
  ["SESSION_MAX_MINUTES", "60", "A session is closed after this many minutes."],
  ["IDLE_TIMEOUT_MINUTES", "10", "A session with no keyboard input for this many minutes is closed."],
  ["CONNECTIONS_PER_IP_PER_DAY", "40", "Connection attempts one client IP may make per UTC day. Counts survive restarts."],
];

// The FAQPage structured data below uses these exact strings.
const faqs: [string, string][] = [
  [
    "Can it connect to machines on my local network?",
    "Not by default: private addresses are refused, as on websshclient.com. Start the container with -e ALLOW_PRIVATE_TARGETS=true to reach 10.x, 172.16-31.x, 192.168.x, Tailscale's 100.64.0.0/10, and IPv6 unique-local addresses. Loopback, link-local, and cloud metadata addresses stay blocked even then. Anyone who can open your site could then reach those machines' SSH ports, so keep such an instance behind a login or a VPN.",
  ],
  [
    "Does it support SSH key authentication?",
    "Yes. Paste or load an Ed25519, ECDSA, or RSA private key, with or without a passphrase, or log in with a password. The key is used by the SSH client inside your browser tab and is never sent to the server, including your own.",
  ],
  [
    "Where is my data stored?",
    "On the server, only in the /data volume: one SQLite file with each client IP's connection count for today. No hosts, usernames, passwords, keys, or terminal output are stored. In the browser, the terminal remembers each server's host key fingerprint in local storage, like a known_hosts file. Passwords and keys live only in the tab's memory.",
  ],
  [
    "Do people need to log in before using a shared instance?",
    "No. There are no accounts: anyone who can open the URL gets the terminal, and each person still needs their own SSH login for the servers they connect to. Per-IP limits apply to each visitor. To restrict who can open the page, use your reverse proxy's authentication or a VPN.",
  ],
  [
    "Can I use Cloudflare Tunnel?",
    "Yes. Point cloudflared at http://localhost:3000, publish the container port on 127.0.0.1 only, set BASE_URL to the tunnel's hostname, and set TRUSTED_PROXIES=172.16.0.0/12 so the relay sees each visitor's address from the tunnel's X-Forwarded-For header. Cloudflare passes the WebSocket through without extra settings.",
  ],
  [
    "How is this different from running ssh myself?",
    "It is the same SSH protocol and encryption, implemented by Go's golang.org/x/crypto/ssh library running in your browser, so it works where you cannot install or run ssh: a borrowed laptop, a locked-down work machine, a Chromebook, or an iPad. It does not do port forwarding, agent forwarding, SFTP, or scp, and the browser downloads a 2 MB SSH client the first time.",
  ],
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Web SSH Client (self-hosted)",
    url: "https://websshclient.com/self-hosted",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Linux (Docker)",
    description:
      "A web SSH client you run on your own server as one Docker container: the site, the browser terminal, and the SSH relay in one Node.js process.",
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: "0",
      highPrice: "59",
      offerCount: 2,
      offers: [
        { "@type": "Offer", name: "Personal use", price: "0", priceCurrency: "USD" },
        {
          "@type": "Offer",
          name: "Commercial or team use",
          price: "59",
          priceCurrency: "USD",
          priceSpecification: { "@type": "UnitPriceSpecification", price: "59", priceCurrency: "USD", billingDuration: "P1Y" },
        },
      ],
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  },
];

function Cmd({ name, children }: { name: keyof typeof cmd; children?: React.ReactNode }) {
  return (
    <div className="not-prose relative my-4">
      <pre data-cmd={name} className="overflow-x-auto rounded-md border border-zinc-800 bg-zinc-900 px-4 pt-9 pb-4 text-sm leading-6 text-zinc-100">
        <code>{cmd[name]}</code>
      </pre>
      <CopyButton text={cmd[name]} />
      {children}
    </div>
  );
}

export default function SelfHostedPage() {
  return (
    <article className="prose-page mx-auto w-full max-w-3xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h1 className="text-3xl font-bold tracking-tight">Self-Hosted SSH Client with Docker</h1>
      <p className="mt-4 text-lg">
        The whole service, the site, the browser terminal, and the SSH relay, ships as one Docker image that runs a single
        Node.js process on your own machine.{" "}
        <Link href="/web-ssh" className="underline">SSH still runs in the browser</Link>, so even your server only forwards encrypted
        bytes. Your keys, passwords, and connection logs never pass through us, and nothing calls home: no analytics, no
        license server.
      </p>

      <p>
        Source code and image:{" "}
        <a href={REPO} className="text-emerald-400 underline">github.com/tokensflow/websshclient</a>
      </p>

      <h2>Quick start</h2>
      <p>On any Linux server with Docker 23 or newer, run as root or prefix each command with sudo:</p>
      <Cmd name="pull" />
      <Cmd name="run" />
      <Cmd name="open" />
      <p className="text-sm">
        Needs at least 1 vCPU, 512 MB of memory, 5 GB of disk, and any Linux that runs Docker. No Docker yet? Install it
        first with <code>{cmd.installDocker}</code>. Open port 3000 in your provider&apos;s firewall.
      </p>
      <p>
        The run command fills in your server&apos;s public IP, because the relay only accepts pages served from{" "}
        <code>BASE_URL</code>. If you open the site by another address, set <code>BASE_URL</code> to that address. Plain
        HTTP is fine for a first try: the SSH session is encrypted end to end either way. But anyone on the network path
        could alter the page itself, so put it behind HTTPS before you rely on it.
      </p>

      <h2>Behind a reverse proxy</h2>
      <p>
        The terminal talks to the relay over a WebSocket at <code>/relay</code>, so your proxy must pass the WebSocket
        upgrade through and must not close a quiet connection. Run the container on 127.0.0.1 only, with your domain as{" "}
        <code>BASE_URL</code>. <code>TRUSTED_PROXIES=172.16.0.0/12</code> trusts Docker&apos;s bridge gateway, the address
        your proxy appears from inside the container, so the per-IP limits apply to each visitor rather than to the proxy.
      </p>
      <Cmd name="runProxied" />

      <h3 className="mt-6 font-semibold text-zinc-100">Caddy (recommended)</h3>
      <p>
        Caddy gets and renews the HTTPS certificate for you and passes WebSockets through with no extra settings. Point
        your domain&apos;s DNS at the server, open ports 80 and 443, and put this in <code>/etc/caddy/Caddyfile</code>:
      </p>
      <Cmd name="caddyfile" />
      <Cmd name="caddyReload" />

      <h3 className="mt-6 font-semibold text-zinc-100">Nginx</h3>
      <p>Inside the <code>server</code> block that holds your domain&apos;s TLS certificate:</p>
      <Cmd name="nginx" />
      <p>Each of these lines matters, and leaving them out fails in a specific way:</p>
      <ul>
        <li>
          Without <code>proxy_set_header Upgrade $http_upgrade</code> and <code>Connection &quot;upgrade&quot;</code>, Nginx
          does not pass the WebSocket upgrade on, and the terminal fails at once with &quot;Connection to the relay was
          lost.&quot;
        </li>
        <li>
          Without <code>proxy_read_timeout 3600s</code>, Nginx closes the connection after its default 60 seconds without
          traffic. The terminal connects, works, and then drops as soon as you stop typing and the screen stays still
          for a minute.
        </li>
        <li>
          <code>proxy_http_version 1.1</code> is required for the upgrade, and <code>X-Forwarded-For</code> carries the
          visitor&apos;s address to the relay for the per-IP limits.
        </li>
      </ul>

      <h2>Environment variables</h2>
      <p>
        Pass them with <code>-e NAME=value</code>, or copy <a href={`${REPO}/blob/main/.env.example`} className="underline"><code>.env.example</code></a> from the repository and use{" "}
        <code>--env-file</code>. An invalid value stops the container at startup with a message that names the variable;
        it never falls back to a default silently.
      </p>
      <div className="not-prose overflow-x-auto">
        <table className="my-4 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-700 text-zinc-200">
              <th className="py-2 pr-4 font-semibold">Variable</th>
              <th className="py-2 pr-4 font-semibold">Default</th>
              <th className="py-2 font-semibold">What it does</th>
            </tr>
          </thead>
          <tbody>
            {env.map(([name, def, what]) => (
              <tr key={name} className="border-b border-zinc-800 align-top text-zinc-300">
                <td className="py-2 pr-4"><code className="text-zinc-100">{name}</code></td>
                <td className="py-2 pr-4 whitespace-nowrap">{def}</td>
                <td className="py-2 leading-6">{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Data and backups</h2>
      <p>
        Everything the server keeps is in the <code>data</code> directory you mount at <code>/data</code>: a single SQLite
        file, <code>webssh.db</code>, holding each client IP&apos;s connection count for the current day, so the daily cap
        survives restarts. There is no other state and no external database. Losing the file only resets today&apos;s
        counters. To see what is in it:
      </p>
      <Cmd name="inspect" />
      <p>To back up, stop the container for a consistent copy, archive the directory, and start it again:</p>
      <Cmd name="backup" />
      <p>
        To move to a new machine, copy the archive over, unpack it in the directory you will run from, and start the
        container with the same command as before:
      </p>
      <Cmd name="restore" />

      <h2>Upgrading</h2>
      <p>
        From the directory that holds <code>data</code>, pull the new image, remove the old container, and start it again
        with the same run command you used:
      </p>
      <Cmd name="upgradePull" />
      <Cmd name="upgradeRm" />
      <Cmd name="run" />
      <p>
        The <code>data</code> directory lives outside the container, so removing it loses nothing. Check the running
        version with:
      </p>
      <Cmd name="health" />

      <h2>Security defaults</h2>
      <p>The image keeps every limit websshclient.com runs with:</p>
      <ul>
        <li>
          The relay refuses loopback (127.0.0.0/8, ::1), private (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, fc00::/7),
          CGNAT (100.64.0.0/10), link-local (169.254.0.0/16, fe80::/10), documentation, benchmarking, multicast, and
          reserved ranges, and IPv6 forms that embed IPv4 (IPv4-mapped, NAT64, 6to4, Teredo). It checks every address a
          hostname resolves to, refuses the connection if any is blocked, and then connects to the checked IP, so a second
          DNS answer cannot swap in a private address.
        </li>
        <li>
          <code>ALLOW_PRIVATE_TARGETS=true</code> opens only 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 100.64.0.0/10,
          and fc00::/7, and logs a warning at every start. Loopback, link-local, and the metadata addresses
          169.254.169.254, 100.100.100.200, and fd00:ec2::254 stay blocked.
        </li>
        <li>
          Only pages served at <code>BASE_URL</code> may open the relay WebSocket; any other Origin gets HTTP 403.
        </li>
        <li>
          The log is one JSON line per event with these fields only: time, event, client IP, target host and port, the
          IP connected to, duration, bytes each way, and the reason the session ended. Commands, keystrokes, and terminal
          output are never logged. The relay cannot read them: the SSH client in the browser encrypts them first. Read the
          log with <code>{cmd.logs}</code>.
        </li>
        <li>
          Per client IP (IPv6: per /64): at most 2 sessions at once, 6 connection attempts per minute, and 40 per day.
          Sessions end after 60 minutes, or after 10 minutes without input. Every limit except attempts per minute can be
          changed with the variables above.
        </li>
        <li>
          The client IP comes from X-Forwarded-For only when the connection comes from an address in{" "}
          <code>TRUSTED_PROXIES</code>, and only the entries your proxies appended are believed.
        </li>
        <li>Node runs as the unprivileged <code>node</code> user, and the image contains no keys, tokens, or .env files.</li>
      </ul>

      <h2 id="licensing">Licensing</h2>
      <p>
        Personal use is free. Commercial or team use costs $59 per year. The software has no license check and never
        phones home; we rely on the honor system. To buy a commercial license, email{" "}
        <a href="mailto:sales@websshclient.com?subject=Web%20SSH%20Client%20commercial%20license" className="text-emerald-400 underline">
          sales@websshclient.com
        </a>{" "}
        and we will send an invoice.
      </p>

      <h2>FAQ</h2>
      <dl className="mt-4 space-y-6">
        {faqs.map(([q, a]) => (
          <div key={q}>
            <dt className="font-medium text-zinc-100">{q}</dt>
            <dd className="mt-1 leading-7 text-zinc-400">{a}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-10 flex flex-wrap gap-5 text-sm">
        <Link href="/terminal" className="text-emerald-400 underline">Try the online SSH terminal</Link>
        <Link href="/security" className="text-emerald-400 underline">How credentials are handled</Link>
        <Link href="/pricing" className="text-emerald-400 underline">Pricing</Link>
        <a href={REPO} className="text-emerald-400 underline">GitHub</a>
      </p>
    </article>
  );
}
