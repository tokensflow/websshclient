// The self-hosted server: one Node process that serves the Next.js site, the
// SSH relay WebSocket (/relay), and a health check (/api/health) on one port.
// Settings come from the environment (relay/config.mjs, .env.example).
// Deploy on a long-running host (VPS, Docker), not serverless.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import next from "next";
import { loadConfig } from "./relay/config.mjs";
import { createRelay } from "./relay/relay.mjs";
import { openStore } from "./relay/store.mjs";

const dev = process.env.NODE_ENV !== "production";
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

const { config, problems } = loadConfig(process.env, { dev });
if (problems.length) {
  console.error("Web SSH Client cannot start. Fix these settings:\n" + problems.map((p) => `  - ${p}`).join("\n"));
  process.exit(1);
}

let store;
try {
  store = openStore(config.dataDir);
} catch (err) {
  console.error(`Web SSH Client cannot start: DATA_DIR "${config.dataDir}" is not writable (${err.message}).`);
  process.exit(1);
}

if (config.allowPrivateTargets) {
  console.warn(
    "WARNING: ALLOW_PRIVATE_TARGETS=true. Anyone who can open this site can reach SSH servers on your private networks " +
      "(10/8, 172.16/12, 192.168/16, 100.64/10, fc00::/7). Keep it behind a login or a VPN.",
  );
}

// The standalone build (Docker) has no next.config.ts to load; Next.js reads
// the config it recorded at build time from this variable instead.
if (!dev) {
  const { config: nextConfig } = JSON.parse(readFileSync(new URL("./.next/required-server-files.json", import.meta.url), "utf8"));
  process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(nextConfig);
}
const app = next({ dev, dir: import.meta.dirname });
const handle = app.getRequestHandler();
const relay = createRelay({
  origins: config.origins,
  limits: config.limits,
  allowPrivateTargets: config.allowPrivateTargets,
  isTrustedProxy: config.isTrustedProxy,
  store,
});

await app.prepare();
const nextUpgrade = app.getUpgradeHandler();
const server = createServer((req, res) => {
  if (req.url === "/api/health") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, version }));
    return;
  }
  handle(req, res);
});
// Node as PID 1 in a container ignores SIGTERM unless it handles it, which
// makes docker stop wait 10 seconds and then kill the process.
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => process.exit(0));
server.on("upgrade", (req, socket, head) => {
  if (!relay(req, socket, head)) nextUpgrade(req, socket, head);
});
server.listen(config.port, () => {
  console.log(
    JSON.stringify({
      t: new Date().toISOString(),
      ev: "start",
      version,
      port: config.port,
      base_url: config.origins,
      data_dir: config.dataDir,
      allow_private_targets: config.allowPrivateTargets,
      trusted_proxies: config.trustedProxies,
      limits: config.limits,
      mode: dev ? "development" : "production",
    }),
  );
});
