// Settings for the self-hosted server (server.mjs), read from the environment.
// Unset optional variables take the defaults below, which match
// websshclient.com. A variable that is set but invalid, or a missing BASE_URL,
// stops startup with a message naming the variable: the server never starts
// on a guess.
import { parseCidrList } from "./guard.mjs";

/** @param {string} name @param {string | undefined} raw @param {number} def @param {number} min @param {number} max */
function int(name, raw, def, min, max, problems) {
  if (raw === undefined) return def;
  const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!(n >= min && n <= max)) problems.push(`${name}="${raw}" must be a whole number from ${min} to ${max}.`);
  return n;
}

/**
 * @param {Record<string, string | undefined>} env
 * @param {{dev?: boolean}} [opts] dev defaults BASE_URL to http://localhost:PORT
 */
export function loadConfig(env, { dev = false } = {}) {
  /** @type {string[]} */
  const problems = [];
  // Treat VAR= (empty, as docker compose passes an unset .env line) as unset.
  const get = (name) => (env[name] === undefined || env[name].trim() === "" ? undefined : env[name].trim());

  for (const [old, now] of [["TRUST_PROXY", "TRUSTED_PROXIES"], ["ALLOWED_ORIGINS", "BASE_URL"]]) {
    if (get(old) !== undefined) problems.push(`${old} is no longer read; use ${now} instead.`);
  }

  const port = int("PORT", get("PORT"), 3000, 1, 65535, problems);

  /** @type {string[]} */
  const origins = [];
  const baseUrl = get("BASE_URL") ?? (dev ? `http://localhost:${port}` : undefined);
  if (baseUrl === undefined) {
    problems.push(
      "BASE_URL is required: the address people open in the browser, such as https://ssh.example.com or http://203.0.113.10:3000. The relay accepts WebSocket connections only from pages served at this address.",
    );
  } else {
    for (const entry of baseUrl.split(",").map((s) => s.trim()).filter(Boolean)) {
      let url;
      try {
        url = new URL(entry);
      } catch {
        url = null;
      }
      if (!url || !/^https?:$/.test(url.protocol) || url.pathname !== "/" || url.search || url.hash || url.username) {
        problems.push(`BASE_URL entry "${entry}" must be an http:// or https:// address with no path, such as https://ssh.example.com.`);
      } else {
        origins.push(url.origin);
      }
    }
  }

  const allowRaw = (get("ALLOW_PRIVATE_TARGETS") ?? "false").toLowerCase();
  if (!["true", "false"].includes(allowRaw)) problems.push(`ALLOW_PRIVATE_TARGETS="${allowRaw}" must be true or false.`);

  let isTrustedProxy = () => false;
  try {
    isTrustedProxy = parseCidrList(get("TRUSTED_PROXIES") ?? "");
  } catch (err) {
    problems.push(`TRUSTED_PROXIES: ${err.message}`);
  }

  const config = {
    port,
    origins,
    dataDir: get("DATA_DIR") ?? "./data",
    allowPrivateTargets: allowRaw === "true",
    isTrustedProxy,
    trustedProxies: get("TRUSTED_PROXIES") ?? "",
    limits: {
      maxConcurrentPerIp: int("MAX_CONCURRENT_PER_IP", get("MAX_CONCURRENT_PER_IP"), 2, 1, 1000, problems),
      sessionMaxMs: int("SESSION_MAX_MINUTES", get("SESSION_MAX_MINUTES"), 60, 1, 1440, problems) * 60_000,
      idleMs: int("IDLE_TIMEOUT_MINUTES", get("IDLE_TIMEOUT_MINUTES"), 10, 1, 1440, problems) * 60_000,
      connectsPerMinute: 6,
      connectsPerDay: int("CONNECTIONS_PER_IP_PER_DAY", get("CONNECTIONS_PER_IP_PER_DAY"), 40, 1, 100000, problems),
    },
  };
  return { config, problems };
}
