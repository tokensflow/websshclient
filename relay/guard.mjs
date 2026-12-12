// Decides whether the relay may open a TCP connection to a target.
// The relay must never reach loopback, private, link-local, or cloud metadata
// addresses, so it resolves the hostname once, checks every address, and then
// connects to the checked IP itself. Connecting by IP (not by name) means a
// second DNS answer cannot swap in a private address (DNS rebinding).
import dns from "node:dns/promises";
import net from "node:net";

// One list per family: a single BlockList also matches IPv4 addresses against
// IPv6 rules as IPv4-mapped, so ::ffff:0:0/96 would block every IPv4 address.
const blocked4 = new net.BlockList();
const blocked6 = new net.BlockList();
for (const [prefix, bits] of [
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
]) {
  blocked4.addSubnet(prefix, bits, "ipv4");
}
for (const [prefix, bits] of [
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
]) {
  blocked6.addSubnet(prefix, bits, "ipv6");
}

export class RefusedError extends Error {
  /** @param {number} code WebSocket close code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} ip */
export function isBlockedAddress(ip) {
  const family = net.isIP(ip);
  if (family === 0) return true;
  return family === 4 ? blocked4.check(ip, "ipv4") : blocked6.check(ip, "ipv6");
}

const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.?$/i;

/**
 * Resolves and checks a target. Returns the single IP the relay must connect to.
 * @param {string} host
 * @param {string|number} port
 * @param {(host: string) => Promise<{address: string, family: number}[]>} [lookup]
 */
export async function resolveTarget(host, port, lookup = (h) => dns.lookup(h, { all: true, verbatim: true })) {
  const portNum = Number(port);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    throw new RefusedError(4400, "Invalid port.");
  }
  let name = String(host ?? "").trim();
  if (name.startsWith("[") && name.endsWith("]")) name = name.slice(1, -1);
  if (!name) throw new RefusedError(4400, "Enter a host.");

  /** @type {{address: string, family: number}[]} */
  let addresses;
  if (net.isIP(name)) {
    addresses = [{ address: name, family: net.isIP(name) }];
  } else {
    if (!HOSTNAME.test(name) || /^localhost\.?$/i.test(name) || /\.(localhost|local|internal)\.?$/i.test(name)) {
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
  if (addresses.some((a) => isBlockedAddress(a.address))) {
    throw new RefusedError(4403, "Private, loopback, link-local, and metadata addresses are not allowed.");
  }
  return { ip: addresses[0].address, port: portNum };
}
