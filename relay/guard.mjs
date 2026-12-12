// Decides whether the relay may open a TCP connection to a target.
// The relay must never reach loopback, private, link-local, or cloud metadata
// addresses, so it resolves the hostname once, checks every address, and then
// connects to the checked IP itself. Connecting by IP (not by name) means a
// second DNS answer cannot swap in a private address (DNS rebinding).
//
// Plain JavaScript with no Node imports, so the Node relay (relay.mjs) and the
// Cloudflare Worker relay (worker/index.mjs) share it. Each passes its own DNS
// lookup.

const V4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** @param {string} s @returns {bigint | null} */
function parseV4(s) {
  if (!V4.test(s)) return null;
  return s.split(".").reduce((n, o) => (n << 8n) | BigInt(o), 0n);
}

/** @param {string} s @returns {bigint | null} */
function parseV6(s) {
  if (!s.includes(":") || s.includes("%")) return null;
  let tail = [];
  const lastColon = s.lastIndexOf(":");
  if (s.slice(lastColon + 1).includes(".")) {
    const v4 = parseV4(s.slice(lastColon + 1));
    if (v4 === null) return null;
    tail = [Number(v4 >> 16n), Number(v4 & 0xffffn)].map((n) => n.toString(16));
    s = s.slice(0, lastColon + 1) + "0";
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (tail.length) (halves.length === 2 ? rest : head).splice(-1, 1, ...tail);
  const missing = 8 - head.length - rest.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  return groups.reduce((n, g) => (n << 16n) | BigInt(parseInt(g, 16)), 0n);
}

/** 4 or 6 for a valid IP literal, else 0. @param {string} s */
export function ipFamily(s) {
  if (parseV4(s) !== null) return 4;
  if (parseV6(s) !== null) return 6;
  return 0;
}

const blocked4 = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT, incl. 100.100.100.200 (Alibaba metadata)
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, incl. 169.254.169.254 (cloud metadata)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments, incl. 192.0.0.192 (Oracle metadata)
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay anycast
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, incl. broadcast
].map(([p, bits]) => [parseV4(p), BigInt(32 - bits)]);

const blocked6 = [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["::ffff:0:0", 96], // IPv4-mapped: would reach IPv4 space
  ["::", 96], // IPv4-compatible (deprecated)
  ["64:ff9b::", 96], // NAT64: embeds IPv4
  ["64:ff9b:1::", 48], // local-use NAT64
  ["100::", 64], // discard
  ["2001::", 32], // Teredo: embeds IPv4
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4: embeds IPv4
  ["fc00::", 7], // unique local, incl. fd00:ec2::254 (AWS metadata)
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated)
  ["ff00::", 8], // multicast
].map(([p, bits]) => [parseV6(p), BigInt(128 - bits)]);

// Self-hosters may opt in to these (ALLOW_PRIVATE_TARGETS=true) to reach their
// own LAN, Tailscale, or Docker hosts. Loopback, link-local, and the metadata
// addresses below stay blocked even then. The Cloudflare relay never opts in.
const private4 = [
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
].map(([p, bits]) => [parseV4(p), BigInt(32 - bits)]);
const private6 = [["fc00::", 7]].map(([p, bits]) => [parseV6(p), BigInt(128 - bits)]);
const metadata = [parseV4("100.100.100.200"), parseV6("fd00:ec2::254")];

/** True when ip is in a range the private-targets opt-in opens. @param {string} ip */
function isOptInPrivate(ip) {
  const v4 = parseV4(ip);
  if (v4 !== null) return !metadata.includes(v4) && private4.some(([p, shift]) => v4 >> shift === p >> shift);
  const v6 = parseV6(ip);
  if (v6 !== null) return !metadata.includes(v6) && private6.some(([p, shift]) => v6 >> shift === p >> shift);
  return false;
}

/**
 * Parses a comma-separated list of IPs and CIDR ranges, such as
 * "172.16.0.0/12,10.0.0.5". Returns a matcher, or throws on a bad entry.
 * @param {string} list
 * @returns {(ip: string) => boolean}
 */
export function parseCidrList(list) {
  const ranges = list
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [addr, bits, extra] = entry.split("/");
      const v4 = parseV4(addr);
      const value = v4 ?? parseV6(addr);
      const width = v4 !== null ? 32 : 128;
      const prefix = bits === undefined ? width : /^\d{1,3}$/.test(bits) ? Number(bits) : NaN;
      if (value === null || extra !== undefined || !(prefix >= 0 && prefix <= width)) {
        throw new Error(`"${entry}" is not an IP address or CIDR range.`);
      }
      return { width, value, shift: BigInt(width - prefix) };
    });
  return (ip) => {
    const n = normalizeIp(ip);
    const v4 = parseV4(n);
    const value = v4 ?? parseV6(n);
    const width = v4 !== null ? 32 : 128;
    return value !== null && ranges.some((r) => r.width === width && value >> r.shift === r.value >> r.shift);
  };
}

/** Writes an IPv4-mapped IPv6 address ("::ffff:1.2.3.4") as plain IPv4. @param {string} ip */
export function normalizeIp(ip) {
  const v6 = parseV6(ip);
  if (v6 === null || v6 >> 32n !== 0xffffn) return ip;
  return [24n, 16n, 8n, 0n].map((s) => (v6 >> s) & 255n).join(".");
}

export class RefusedError extends Error {
  /** @param {number} code WebSocket close code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * True for anything that is not a public unicast IP. With allowPrivate, the
 * private, CGNAT, and unique-local ranges are allowed, except metadata IPs.
 * @param {string} ip
 * @param {{allowPrivate?: boolean}} [opts]
 */
export function isBlockedAddress(ip, { allowPrivate = false } = {}) {
  if (allowPrivate && isOptInPrivate(ip)) return false;
  const v4 = parseV4(ip);
  if (v4 !== null) return blocked4.some(([p, shift]) => v4 >> shift === p >> shift);
  const v6 = parseV6(ip);
  if (v6 !== null) return blocked6.some(([p, shift]) => v6 >> shift === p >> shift);
  return true;
}

/**
 * The key per-client limits count against: the IPv4 address, or the /64 of an
 * IPv6 address, since one IPv6 user usually holds a whole /64.
 * @param {string} ip
 */
export function limitKey(ip) {
  const v6 = parseV6(ip);
  if (v6 === null) return ip;
  if (v6 >> 32n === 0xffffn) return [24n, 16n, 8n, 0n].map((s) => (v6 >> s) & 255n).join(".");
  return [112n, 96n, 80n, 64n].map((s) => ((v6 >> s) & 0xffffn).toString(16)).join(":") + "::/64";
}

const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.?$/i;

/**
 * Resolves and checks a target. Returns the single IP the relay must connect to.
 * @param {string} host
 * @param {string|number} port
 * @param {(host: string) => Promise<{address: string, family: number}[]>} lookup
 * @param {{allowPrivate?: boolean}} [opts] allowPrivate also admits .local and
 *   .internal names; their addresses are still checked after resolution.
 */
export async function resolveTarget(host, port, lookup, { allowPrivate = false } = {}) {
  const portNum = Number(port);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    throw new RefusedError(4400, "Invalid port.");
  }
  let name = String(host ?? "").trim();
  if (name.startsWith("[") && name.endsWith("]")) name = name.slice(1, -1);
  if (!name) throw new RefusedError(4400, "Enter a host.");

  /** @type {{address: string, family: number}[]} */
  let addresses;
  if (ipFamily(name)) {
    addresses = [{ address: name, family: ipFamily(name) }];
  } else {
    // All-digit names such as "127.1" or "2130706433" are shorthand IPs to
    // some resolvers; refuse them outright.
    if (
      !HOSTNAME.test(name) ||
      /^[\d.]+$/.test(name) ||
      /^localhost\.?$/i.test(name) ||
      /\.localhost\.?$/i.test(name) ||
      (!allowPrivate && /\.(local|internal)\.?$/i.test(name))
    ) {
      throw new RefusedError(4403, "This host is not allowed.");
    }
    try {
      addresses = await lookup(name);
    } catch {
      throw new RefusedError(4404, `Could not resolve ${name}.`);
    }
    if (addresses.length === 0) throw new RefusedError(4404, `Could not resolve ${name}.`);
  }
  // Refuse if any answer is private, so a name cannot mix a public and a
  // private address and hope the relay picks the private one.
  if (addresses.some((a) => isBlockedAddress(a.address, { allowPrivate }))) {
    throw new RefusedError(
      4403,
      allowPrivate
        ? "Loopback, link-local, and metadata addresses are not allowed."
        : "Private, loopback, link-local, and metadata addresses are not allowed.",
    );
  }
  // Prefer IPv4: some hosts publish AAAA records that do not accept SSH.
  const pick = addresses.find((a) => a.family === 4) ?? addresses[0];
  return { ip: pick.address, port: portNum };
}
