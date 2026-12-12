// Cloudflare deployment of websshclient.com. Serves the statically exported
// site (out/) and runs the SSH relay at /relay. Same rules as the Node relay
// (relay/relay.mjs): the browser runs SSH, the relay forwards already-encrypted
// bytes and logs connection metadata only.
//
// The Worker request that holds the WebSocket pipes the bytes. A Durable
// Object per client IP (or IPv6 /64) holds only the counters: concurrent
// sessions, connects per minute, and connects per day.
import { connect } from "cloudflare:sockets";
import { DurableObject } from "cloudflare:workers";
import { limitKey, resolveTarget, RefusedError } from "../relay/guard.mjs";
import { Limiter, LIMITS } from "../relay/limits.mjs";

/** One JSON line per event, metadata only. */
function log(event) {
  console.log(JSON.stringify({ t: new Date().toISOString(), ...event }));
}

/** Resolves A and AAAA over DNS-over-HTTPS; the relay then connects by IP. */
async function dohLookup(name) {
  const query = async (type, code, family) => {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
    });
    if (!res.ok) throw new Error(`DNS ${res.status}`);
    const body = await res.json();
    if (body.Status !== 0 && body.Status !== 3) throw new Error(`DNS status ${body.Status}`);
    return (body.Answer ?? []).filter((a) => a.type === code).map((a) => ({ address: a.data, family }));
  };
  const [a, aaaa] = await Promise.all([query("A", 1, 4), query("AAAA", 28, 6)]);
  return [...a, ...aaaa];
}

/** Only pages served by this site may open relay sockets. */
function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length) return allowed.includes(origin);
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export class RelayLimits extends DurableObject {
  /** Takes a session slot. Returns {refusal} or {lease}. @param {string} key */
  async start(key) {
    const now = Date.now();
    const state = (await this.ctx.storage.get("state")) ?? { recent: [], daily: null, leases: {} };
    // A lease outlives the session cap, so a Worker that died without calling
    // end() cannot hold a slot forever.
    for (const [id, expires] of Object.entries(state.leases)) if (expires < now) delete state.leases[id];

    const limiter = new Limiter(LIMITS, () => now);
    limiter.recent.set(key, state.recent);
    if (state.daily) limiter.daily.set(key, state.daily);
    limiter.active.set(key, Object.keys(state.leases).length);
    const refusal = limiter.tryStart(key);
    state.recent = limiter.recent.get(key) ?? [];
    state.daily = limiter.daily.get(key) ?? null;

    let lease = null;
    if (!refusal) {
      lease = crypto.randomUUID();
      state.leases[lease] = now + LIMITS.sessionMaxMs + 60_000;
    }
    await this.ctx.storage.put("state", state);
    // Forget this client two days after its last attempt.
    await this.ctx.storage.setAlarm(now + 2 * 24 * 3600_000);
    return { refusal, lease };
  }

  /** Releases a slot taken by start(). @param {string} lease */
  async end(lease) {
    const state = await this.ctx.storage.get("state");
    if (!state?.leases[lease]) return;
    delete state.leases[lease];
    await this.ctx.storage.put("state", state);
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

/**
 * @param {WebSocket} ws server side of the client's WebSocket
 * @param {string} ip limit key for the client
 */
async function relay(ws, ip, host, port, env, ctx) {
  const limits = env.LIMITS.get(env.LIMITS.idFromName(ip));
  const started = Date.now();
  let up = 0;
  let down = 0;
  let ended = false;
  let lease = null;
  /** @type {import("cloudflare:sockets").Socket | null} */
  let socket = null;
  let idle;
  let cap;

  const end = (code, why) => {
    if (ended) return;
    ended = true;
    clearTimeout(idle);
    clearTimeout(cap);
    if (lease) ctx.waitUntil(limits.end(lease));
    socket?.close().catch(() => {});
    try {
      ws.close(code, why.slice(0, 120));
    } catch {
      // Already closed by the client.
    }
    log({ ev: "close", ip, host, port, ms: Date.now() - started, up, down, reason: why });
  };
  ws.addEventListener("close", () => end(1000, "client closed"));
  ws.addEventListener("error", () => end(1011, "websocket error"));

  const taken = await limits.start(ip);
  if (taken.refusal) {
    log({ ev: "refused", ip, host, port, reason: taken.refusal.message });
    end(taken.refusal.code, taken.refusal.message);
    return;
  }
  lease = taken.lease;
  if (ended) {
    ctx.waitUntil(limits.end(lease));
    return;
  }

  let target;
  try {
    target = await resolveTarget(host, port, dohLookup);
  } catch (err) {
    log({ ev: "refused", ip, host, port, reason: err.message });
    end(err instanceof RefusedError ? err.code : 4500, err.message);
    return;
  }
  if (ended) return;

  const resetIdle = () => {
    clearTimeout(idle);
    idle = setTimeout(() => end(4408, "Disconnected after 10 minutes without input."), LIMITS.idleMs);
  };
  resetIdle();
  cap = setTimeout(() => end(4408, "Session reached the 60-minute limit."), LIMITS.sessionMaxMs);

  log({ ev: "connect", ip, host, port, ip_target: target.ip });
  socket = connect({ hostname: target.ip, port: target.port });
  let timer;
  try {
    await Promise.race([
      socket.opened,
      new Promise((_, reject) => (timer = setTimeout(() => reject(new Error("timeout")), 15_000))),
    ]);
  } catch (err) {
    end(
      err.message === "timeout" ? 4504 : 4502,
      err.message === "timeout" ? `Timed out connecting to ${host}:${port}.` : `Could not reach ${host}:${port}.`,
    );
    return;
  } finally {
    clearTimeout(timer);
  }
  if (ended) return;

  const writer = socket.writable.getWriter();
  ws.addEventListener("message", (ev) => {
    if (typeof ev.data === "string") return;
    up += ev.data.byteLength;
    resetIdle();
    writer.write(new Uint8Array(ev.data)).catch(() => end(4502, "Connection to the server was lost."));
  });
  ws.send(JSON.stringify({ type: "open" }));

  const reader = socket.readable.getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      down += value.byteLength;
      ws.send(value);
    }
    end(1000, "server closed the connection");
  } catch {
    end(4502, "Connection to the server was lost.");
  }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,63}$/;
const WAITLIST_SOURCES = new Set(["home", "terminal", "pricing-pro", "pricing-personal", "pricing-free"]);
const CLIENT_EVENTS = new Set(["terminal_connected", "pricing_view"]);

const json = (body, status = 200) => Response.json(body, { status });

/** Stores one analytics event: its name, page path, and time. No IP, no email. */
function recordEvent(env, name, path) {
  return env.DB.prepare("INSERT INTO events (name, path, created_at) VALUES (?, ?, ?)")
    .bind(name, String(path ?? "").slice(0, 100), new Date().toISOString())
    .run();
}

/**
 * POST /api/waitlist {email, source} and POST /api/event {name, path}.
 * Same-origin only, rate-limited per client IP, small JSON bodies only.
 */
async function api(request, env, ctx, path) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!originAllowed(request, env)) return json({ error: "Forbidden." }, 403);
  const ip = limitKey(request.headers.get("CF-Connecting-IP") ?? "unknown");
  const limiter = path === "/api/waitlist" ? env.WAITLIST_LIMIT : env.EVENT_LIMIT;
  if (!(await limiter.limit({ key: ip })).success) return json({ error: "Too many requests. Try again in a minute." }, 429);
  if (Number(request.headers.get("Content-Length") ?? 0) > 1024) return json({ error: "Request too large." }, 413);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  if (path === "/api/event") {
    if (!CLIENT_EVENTS.has(body?.name)) return json({ error: "Unknown event." }, 400);
    ctx.waitUntil(recordEvent(env, body.name, body.path));
    return json({ ok: true });
  }

  const email = String(body?.email ?? "").trim().toLowerCase();
  const source = WAITLIST_SOURCES.has(body?.source) ? body.source : "home";
  if (!EMAIL.test(email)) return json({ error: "Enter a valid email address." }, 400);
  const res = await env.DB.prepare("INSERT OR IGNORE INTO waitlist (email, source, created_at) VALUES (?, ?, ?)")
    .bind(email, source, new Date().toISOString())
    .run();
  ctx.waitUntil(recordEvent(env, "waitlist_submit", source));
  const added = res.meta.changes > 0;
  log({ ev: "waitlist", source, added });
  return json({ ok: true, added });
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/waitlist" || url.pathname === "/api/event") return api(request, env, ctx, url.pathname);
    if (url.pathname !== "/relay") return env.ASSETS.fetch(request);

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket.", { status: 426 });
    }
    if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });

    // Cloudflare sets CF-Connecting-IP itself; clients cannot spoof it.
    const ip = limitKey(request.headers.get("CF-Connecting-IP") ?? "unknown");
    const [client, server] = Object.values(new WebSocketPair());
    // Recent compatibility dates deliver binary messages as Blob by default;
    // ArrayBuffer keeps them synchronous and in order.
    server.binaryType = "arraybuffer";
    server.accept();
    const host = url.searchParams.get("host") ?? "";
    const port = url.searchParams.get("port") ?? "22";
    relay(server, ip, host, port, env, ctx).catch((err) => {
      log({ ev: "error", ip, host, port, reason: String(err?.message ?? err) });
      try {
        server.close(1011, "Relay error.");
      } catch {
        // Already closed.
      }
    });
    return new Response(null, { status: 101, webSocket: client });
  },
};

export default worker;
