# Web SSH Client – spec

Domain: https://websshclient.com

A browser-based SSH tool for indie developers with 1–5 VPSes: open a web page and connect to your server, no client install.

## Page list (fixed)

Add no pages outside this list. Each page has a canonical URL pointing to itself, and no two pages target the same search term.

| Path | Target term | Phase |
| --- | --- | --- |
| `/` | web ssh, online ssh, ssh terminal | 0 |
| `/terminal` | online ssh terminal | 0 |
| `/security` | (how credentials are handled) | 0 |
| `/robots.txt`, `/sitemap.xml` | – | 0 |
| `/web-ssh` | web ssh (how it works, limits) | 2 |
| `/online-ssh` | online ssh (emergency access) | 2 |
| `/vps-management` | vps management | 2 |
| `/pricing` | pricing | 0 (paid plans shown as coming soon) |
| `/self-hosted` | self-hosted ssh client | 1 (Docker deployment docs) |
| `/free-ssh-client-for-{windows,mac,linux,ipad,iphone,android}` | free ssh client for {platform} | 2 |
| `/blog/{slug}` | | later |

Every page has a unique title, description, and H1, and its full text is in the server-rendered HTML (no empty client-rendered div).

## Phase 0 scope

- `/`: title "Web SSH Client – Connect to Any Server From Your Browser", H1 "Web SSH Client in Your Browser". Order: 60-word intro, "Open Terminal" button above the fold (no login), H2 three benefits, H2 how to use it in 3 steps, H2 privacy linking to /security, H2 FAQ (5 items), internal links to /pricing, /self-hosted, and the six platform pages.
- `/terminal`: title "Online SSH Terminal – Free Web SSH in Your Browser", H1 "Online SSH Terminal". Works with no login. The terminal fills the top of the screen; the form asks for host, port, user, and a password or private key. Below: about 150 words, one line about a free account for saving servers and syncing, an H2 on supported auth methods, links to / and /pricing. Tool page, no marketing copy.
- `/security`: explains how credentials are handled.
- Not in Phase 0: accounts, payments, SFTP, port forwarding, teams, mobile app, i18n.

## Architecture decision: SSH runs in the browser

The original spec named a Node `ssh2` relay. We chose to run the SSH protocol in the browser instead:

- The SSH client is Go's `golang.org/x/crypto/ssh` compiled to WebAssembly (`wasm/main.go` → `public/ssh.wasm`, about 1.9 MB gzipped). It does key exchange, encryption, host key checks, and authentication in the tab.
- The server (`relay/`) is a WebSocket-to-TCP relay. It sees the target host and port, then forwards bytes that are already SSH-encrypted.

Why: the server never sees passwords, keys, commands, or output, so /security can say so plainly, and a compromised or subpoenaed relay leaks nothing but connection metadata. The cost is a ~2 MB one-time download before the first connection, and host key checks must happen in the browser (trust on first use, stored in localStorage).

Fallback if this proves impractical: a Node `ssh2` relay, where the server performs SSH and therefore handles credentials in memory. /security would then have to say that.

## Hosting

Production runs entirely on Cloudflare (`wrangler.jsonc`, `npm run deploy`):

- The site is a static Next.js export (`out/`) served as Workers static assets.
- `worker/index.mjs` serves `/relay`: the Worker request holding the WebSocket opens the TCP connection with `connect()` and pipes bytes. DNS goes over DNS-over-HTTPS so the relay can check every address and connect by IP.
- A Durable Object per client IP (IPv6: per /64) holds only the limit counters. Session slots are leases that expire after the 60-minute cap, so a crashed Worker cannot hold a slot.
- The client IP comes from `CF-Connecting-IP`, which Cloudflare sets and clients cannot spoof.
- `www.websshclient.com` redirects to the apex.

Self-hosting uses the Node path instead: `server.mjs` serves Next.js, `/relay`, and `/api/health` on one port (a long-running process, so not Vercel serverless). Both relays share `relay/guard.mjs` and `relay/limits.mjs`.

## Self-hosted Docker image

One image, one container, one Node process: `Dockerfile` (multi-stage, Next.js standalone output, `node:22-slim`, Node runs as the `node` user), `docker-compose.yml`, `.env.example`. GitHub Actions (`.github/workflows/image.yml`) smoke-tests every push and publishes `ghcr.io/tokensflow/websshclient` as `:latest` and `:<version>` for amd64 and arm64 on a `v<version>` tag.

- Settings come from the environment and are checked at startup (`relay/config.mjs`); a missing `BASE_URL` or any invalid value stops startup with a message naming the variable. `BASE_URL` is the only required variable and is the Origin allow-list for `/relay`.
- State lives only in `DATA_DIR` (`/data`): an SQLite file (built-in `node:sqlite`) holding today's per-IP connection counts, so a restart does not reset the daily cap. No external database.
- The same safety limits apply with the same defaults. `MAX_CONCURRENT_PER_IP`, `SESSION_MAX_MINUTES`, `IDLE_TIMEOUT_MINUTES`, and `CONNECTIONS_PER_IP_PER_DAY` are configurable for self-hosters only; the Cloudflare relay keeps the fixed values.
- `ALLOW_PRIVATE_TARGETS=true` (default false, logged as a warning at startup) admits 10/8, 172.16/12, 192.168/16, 100.64/10, and fc00::/7. Loopback, link-local, and metadata addresses (169.254.169.254, 100.100.100.200, fd00:ec2::254) stay blocked. The Cloudflare relay never sets it.
- Behind a reverse proxy, X-Forwarded-For is read only when the TCP peer is in `TRUSTED_PROXIES` (IPs or CIDR ranges).
- Self-hosted builds (`NEXT_PUBLIC_SELF_HOSTED=1`) hide the websshclient.com waitlist and send no analytics events.

## Safety limits (mandatory, never simplify away)

- Refuse loopback, private, link-local, CGNAT, documentation, multicast, and cloud metadata ranges, IPv4 and IPv6, including IPv6 forms that embed IPv4. Check after DNS resolution, refuse if any answer is blocked, and connect to the checked IP (blocks DNS rebinding).
- Log connection metadata only, never command content or terminal output.
- At most 2 concurrent sessions per IP, 60-minute session cap, 10-minute idle disconnect.
- Rate-limit connection attempts (6 per minute per IP) and cap anonymous use at 40 connections per IP per day.
- Only pages served by this site may open the relay WebSocket (Origin check; self-hosted: `BASE_URL`).
