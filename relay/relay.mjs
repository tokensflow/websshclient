// The SSH relay: a WebSocket endpoint that pipes bytes to a TCP target.
// The browser runs SSH itself, so everything this relay carries after the
// version banner is encrypted. It never parses, stores, or logs that data;
// it logs only connection metadata.
import dns from "node:dns/promises";
import net from "node:net";
import { WebSocketServer } from "ws";
import { ipFamily, limitKey, normalizeIp, resolveTarget, RefusedError } from "./guard.mjs";
import { Limiter, LIMITS } from "./limits.mjs";

export const RELAY_PATH = "/relay";

/** One JSON line per event, metadata only. */
function log(event) {
  console.log(JSON.stringify({ t: new Date().toISOString(), ...event }));
}

/**
 * The client IP. X-Forwarded-For counts only when the TCP peer is a trusted
 * proxy; the relay then walks the header from the right and takes the first
 * address that is not a trusted proxy. Anything left of that is
 * client-supplied and ignored, so a client cannot spoof its way past the
 * per-IP limits.
 * @param {import("node:http").IncomingMessage} req
 * @param {(ip: string) => boolean} isTrustedProxy
 */
export function clientIp(req, isTrustedProxy) {
  let ip = normalizeIp(req.socket.remoteAddress ?? "unknown");
  if (!isTrustedProxy(ip)) return ip;
  const hops = String(req.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  while (hops.length) {
    const hop = normalizeIp(hops.pop());
    if (!ipFamily(hop)) break;
    ip = hop;
    if (!isTrustedProxy(hop)) break;
  }
  return ip;
}

/**
 * Attaches the relay to an HTTP server. Returns an upgrade handler that
 * returns true when it took the request.
 * @param {{
 *   origins: string[],
 *   limits?: typeof LIMITS,
 *   allowPrivateTargets?: boolean,
 *   isTrustedProxy?: (ip: string) => boolean,
 *   store?: ReturnType<typeof import("./store.mjs").openStore>,
 *   resolve?: (host: string, port: string) => Promise<{ip: string, port: number}>,
 * }} opts origins: the only page origins that may open relay sockets.
 */
export function createRelay(opts) {
  const limits = opts.limits ?? LIMITS;
  const isTrustedProxy = opts.isTrustedProxy ?? (() => false);
  const allowPrivate = opts.allowPrivateTargets ?? false;
  const resolve =
    opts.resolve ??
    ((host, port) => resolveTarget(host, port, (h) => dns.lookup(h, { all: true, verbatim: true }), { allowPrivate }));
  const limiter = new Limiter(limits);
  // Daily caps survive a restart: reload today's counts from the store.
  const today = () => new Date().toISOString().slice(0, 10);
  for (const row of opts.store?.dailyCounts(today()) ?? []) limiter.daily.set(row.ip, { day: row.day, count: row.count });
  setInterval(() => {
    limiter.sweep();
    opts.store?.pruneBefore(today());
  }, 60_000).unref();
  const idleMessage = `Disconnected after ${limits.idleMs / 60_000} minutes without input.`;
  const capMessage = `Session reached the ${limits.sessionMaxMs / 60_000}-minute limit.`;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });

  wss.on("connection", async (ws, req, url) => {
    const ip = limitKey(clientIp(req, isTrustedProxy));
    const host = url.searchParams.get("host") ?? "";
    const port = url.searchParams.get("port") ?? "22";
    const started = Date.now();
    let bytesUp = 0;
    let bytesDown = 0;
    let reason = "client closed";
    /** @type {net.Socket | null} */
    let tcp = null;
    let timers = [];

    const refusal = limiter.tryStart(ip);
    const daily = limiter.daily.get(ip);
    if (daily) opts.store?.saveDailyCount(ip, daily.day, daily.count);
    if (refusal) {
      log({ ev: "refused", ip, host, port, reason: refusal.message });
      ws.close(refusal.code, refusal.message);
      return;
    }

    let ended = false;
    const end = (code, why) => {
      if (ended) return;
      ended = true;
      reason = why;
      timers.forEach(clearTimeout);
      limiter.end(ip);
      tcp?.destroy();
      if (ws.readyState === ws.OPEN || ws.readyState === ws.CONNECTING) ws.close(code, why.slice(0, 120));
      log({ ev: "close", ip, host, port, ms: Date.now() - started, up: bytesUp, down: bytesDown, reason });
    };

    ws.on("close", () => end(1000, reason));
    ws.on("error", () => end(1011, "websocket error"));

    let target;
    try {
      target = await resolve(host, port);
    } catch (err) {
      const code = err instanceof RefusedError ? err.code : 4500;
      log({ ev: "refused", ip, host, port, reason: err.message });
      end(code, err.message);
      return;
    }
    if (ended) return;

    let idle = setTimeout(() => end(4408, idleMessage), limits.idleMs);
    timers = [idle, setTimeout(() => end(4408, capMessage), limits.sessionMaxMs)];

    log({ ev: "connect", ip, host, port, ip_target: target.ip });
    tcp = net.connect({ host: target.ip, port: target.port });
    tcp.setTimeout(15_000, () => {
      if (bytesDown === 0) end(4504, `Timed out connecting to ${host}:${port}.`);
    });
    tcp.on("connect", () => {
      tcp.setTimeout(0);
      if (!ended) ws.send(JSON.stringify({ type: "open" }));
    });
    tcp.on("data", (chunk) => {
      bytesDown += chunk.length;
      ws.send(chunk);
      // Back-pressure: stop reading from the server while the browser lags.
      if (ws.bufferedAmount > 1 << 20) {
        tcp.pause();
        const resume = setInterval(() => {
          if (ended || ws.bufferedAmount < 1 << 18) {
            clearInterval(resume);
            tcp?.resume();
          }
        }, 50);
      }
    });
    tcp.on("end", () => end(1000, "server closed the connection"));
    tcp.on("error", (err) => end(4502, `Could not reach ${host}:${port} (${err.code ?? "error"}).`));

    ws.on("message", (data, isBinary) => {
      if (!isBinary) return;
      bytesUp += data.length;
      clearTimeout(idle);
      idle = setTimeout(() => end(4408, idleMessage), limits.idleMs);
      timers[0] = idle;
      tcp?.write(data);
    });
  });

  /**
   * @param {import("node:http").IncomingMessage} req
   * @param {import("node:stream").Duplex} socket
   * @param {Buffer} head
   */
  return function handleUpgrade(req, socket, head) {
    const url = new URL(req.url ?? "/", "http://relay");
    if (url.pathname !== RELAY_PATH) return false;
    // Only pages served at BASE_URL may open relay sockets.
    if (!opts.origins.includes(String(req.headers.origin ?? ""))) {
      socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return true;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req, url));
    return true;
  };
}
