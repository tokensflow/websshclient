import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ipFamily, isBlockedAddress, limitKey, parseCidrList, resolveTarget } from "./guard.mjs";
import { Limiter } from "./limits.mjs";
import { loadConfig } from "./config.mjs";
import { clientIp } from "./relay.mjs";
import { openStore } from "./store.mjs";

test("limits IPv6 clients by /64 and IPv4-mapped clients by their IPv4 address", () => {
  assert.equal(limitKey("2001:db8:1:2:aaaa::1"), limitKey("2001:db8:1:2:ffff::9"));
  assert.notEqual(limitKey("2001:db8:1:2::1"), limitKey("2001:db8:1:3::1"));
  assert.equal(limitKey("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(limitKey("203.0.113.7"), "203.0.113.7");
});

test("parses IP literals exactly like Node's net.isIP", () => {
  for (const s of [
    "1.2.3.4", "255.255.255.255", "256.1.1.1", "01.2.3.4", "1.2.3", "1.2.3.4.5", "::", "::1", "1::", "1:2:3:4:5:6:7:8",
    "1:2:3:4:5:6:7:8:9", "1:2:3:4:5:6:7::", "::1:2:3:4:5:6:7", "1::2::3", "::ffff:1.2.3.4", "1:2:3:4:5:6:1.2.3.4",
    "1:2:3:4:5:6:7:1.2.3.4", "::ffff:1.2.3", "gggg::1", "12345::1", "localhost", "", ":::", "1:",
  ]) {
    assert.equal(ipFamily(s), net.isIP(s), s);
  }
});

test("blocks alternate spellings of loopback and metadata", () => {
  for (const ip of ["0:0:0:0:0:0:0:1", "::ffff:7f00:1", "::FFFF:127.0.0.1", "0::ffff:a9fe:a9fe", "FE80::abcd", "fe80::1%eth0"]) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
});

test("blocks loopback, private, link-local, metadata, and IPv4-embedding IPv6", () => {
  for (const ip of [
    "127.0.0.1", "127.255.255.254", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "100.100.100.200", "0.0.0.0", "::1", "::", "fe80::1", "fd00:ec2::254",
    "fc00::1", "::ffff:127.0.0.1", "::ffff:169.254.169.254", "64:ff9b::a9fe:a9fe", "2002:7f00:1::1",
  ]) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
});

test("allows public addresses at the edges of blocked ranges", () => {
  for (const ip of ["172.15.255.255", "172.32.0.1", "169.253.255.255", "11.0.0.1", "8.8.8.8", "2606:4700::1111"]) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

test("refuses a hostname when any resolved address is private (rebinding)", async () => {
  const lookup = async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }];
  await assert.rejects(resolveTarget("evil.example.com", 22, lookup), { code: 4403 });
});

test("returns the checked IP so the relay connects by address, not by name", async () => {
  const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
  assert.deepEqual(await resolveTarget("ok.example.com", "2222", lookup), { ip: "93.184.216.34", port: 2222 });
});

test("refuses localhost names, bracketed loopback, and bad ports without DNS", async () => {
  const lookup = async () => assert.fail("must not resolve");
  await assert.rejects(resolveTarget("localhost", 22, lookup), { code: 4403 });
  await assert.rejects(resolveTarget("db.internal", 22, lookup), { code: 4403 });
  await assert.rejects(resolveTarget("[::1]", 22, lookup), { code: 4403 });
  await assert.rejects(resolveTarget("127.1", 22, lookup), { code: 4403 });
  await assert.rejects(resolveTarget("2130706433", 22, lookup), { code: 4403 });
  await assert.rejects(resolveTarget("8.8.8.8", 70000, lookup), { code: 4400 });
});

test("limits concurrent sessions per IP and frees a slot on end", () => {
  const l = new Limiter({ maxConcurrentPerIp: 2, connectsPerMinute: 100, connectsPerDay: 100 });
  assert.equal(l.tryStart("a"), null);
  assert.equal(l.tryStart("a"), null);
  assert.equal(l.tryStart("a")?.code, 4429);
  assert.equal(l.tryStart("b"), null, "other IPs are unaffected");
  l.end("a");
  assert.equal(l.tryStart("a"), null);
});

test("rate-limits per minute and caps per day", () => {
  let t = Date.UTC(2026, 0, 1, 12);
  const l = new Limiter({ maxConcurrentPerIp: 99, connectsPerMinute: 3, connectsPerDay: 5 }, () => t);
  for (let i = 0; i < 3; i++) assert.equal(l.tryStart("a"), null);
  assert.match(l.tryStart("a").message, /minute/);
  t += 61_000;
  assert.equal(l.tryStart("a"), null);
  assert.equal(l.tryStart("a"), null);
  t += 61_000;
  assert.match(l.tryStart("a").message, /Daily/);
  t += 24 * 3600_000;
  assert.equal(l.tryStart("a"), null, "cap resets the next day");
});

test("the private-targets opt-in opens LAN ranges but never loopback, link-local, or metadata", () => {
  const opt = { allowPrivate: true };
  for (const ip of ["192.168.1.1", "10.0.0.5", "172.17.0.1", "100.64.0.1", "fd12:3456::1"]) {
    assert.equal(isBlockedAddress(ip), true, `${ip} blocked by default`);
    assert.equal(isBlockedAddress(ip, opt), false, `${ip} allowed with opt-in`);
  }
  for (const ip of [
    "127.0.0.1", "::1", "169.254.169.254", "100.100.100.200", "fd00:ec2::254", "fe80::1", "0.0.0.0",
    "::ffff:192.168.1.1", "224.0.0.1",
  ]) {
    assert.equal(isBlockedAddress(ip, opt), true, ip);
  }
});

test("resolveTarget refuses 192.168.1.1 by default and admits it and .local names with the opt-in", async () => {
  const lookup = async () => [{ address: "192.168.1.20", family: 4 }];
  await assert.rejects(resolveTarget("192.168.1.1", 22, lookup), { code: 4403, message: /Private/ });
  await assert.rejects(resolveTarget("nas.local", 22, lookup), { code: 4403 });
  const opt = { allowPrivate: true };
  assert.deepEqual(await resolveTarget("192.168.1.1", 22, lookup, opt), { ip: "192.168.1.1", port: 22 });
  assert.deepEqual(await resolveTarget("nas.local", 22, lookup, opt), { ip: "192.168.1.20", port: 22 });
  await assert.rejects(resolveTarget("localhost", 22, lookup, opt), { code: 4403 });
  await assert.rejects(resolveTarget("meta.internal", 22, async () => [{ address: "169.254.169.254", family: 4 }], opt), {
    code: 4403,
  });
});

test("believes X-Forwarded-For only from trusted proxies and skips spoofed entries", () => {
  const trusted = parseCidrList("172.16.0.0/12, 10.0.0.9");
  const req = (peer, xff) => ({ socket: { remoteAddress: peer }, headers: xff ? { "x-forwarded-for": xff } : {} });
  // A direct client cannot claim another address.
  assert.equal(clientIp(req("203.0.113.5", "1.1.1.1"), trusted), "203.0.113.5");
  // Through one trusted proxy: the client is the hop the proxy appended.
  assert.equal(clientIp(req("::ffff:172.18.0.3", "1.1.1.1, 198.51.100.7"), trusted), "198.51.100.7");
  // Through two trusted proxies (Cloudflare Tunnel to Caddy, say).
  assert.equal(clientIp(req("172.18.0.3", "1.1.1.1, 198.51.100.7, 10.0.0.9"), trusted), "198.51.100.7");
  // Garbage in the header stops the walk at the last address a proxy vouched for.
  assert.equal(clientIp(req("172.18.0.3", "not-an-ip"), trusted), "172.18.0.3");
  assert.throws(() => parseCidrList("10.0.0.0/33"), /not an IP address/);
});

test("config needs BASE_URL, rejects invalid values, and defaults unset ones", () => {
  assert.match(loadConfig({}).problems.join(), /BASE_URL is required/);
  assert.deepEqual(loadConfig({}, { dev: true }).config.origins, ["http://localhost:3000"]);

  const bad = loadConfig({
    BASE_URL: "https://ssh.example.com/app",
    MAX_CONCURRENT_PER_IP: "0",
    SESSION_MAX_MINUTES: "1.5",
    ALLOW_PRIVATE_TARGETS: "yes",
    TRUSTED_PROXIES: "proxy",
    TRUST_PROXY: "1",
  }).problems.join("\n");
  for (const name of ["BASE_URL", "MAX_CONCURRENT_PER_IP", "SESSION_MAX_MINUTES", "ALLOW_PRIVATE_TARGETS", "TRUSTED_PROXIES", "TRUST_PROXY"]) {
    assert.match(bad, new RegExp(name), name);
  }

  const { config, problems } = loadConfig({
    BASE_URL: "https://ssh.example.com/, http://203.0.113.10:3000",
    IDLE_TIMEOUT_MINUTES: "5",
    MAX_CONCURRENT_PER_IP: "",
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(config.origins, ["https://ssh.example.com", "http://203.0.113.10:3000"]);
  assert.equal(config.allowPrivateTargets, false);
  assert.deepEqual(config.limits, {
    maxConcurrentPerIp: 2,
    sessionMaxMs: 3_600_000,
    idleMs: 300_000,
    connectsPerMinute: 6,
    connectsPerDay: 40,
  });
});

test("daily connection counts survive reopening the data directory", () => {
  const dir = mkdtempSync(join(tmpdir(), "webssh-"));
  try {
    const a = openStore(dir);
    a.saveDailyCount("203.0.113.5", "2026-12-12", 3);
    a.saveDailyCount("203.0.113.5", "2026-12-12", 4);
    a.saveDailyCount("203.0.113.5", "2026-12-11", 9);
    const b = openStore(dir);
    assert.deepEqual(b.dailyCounts("2026-12-12").map((r) => ({ ...r })), [{ ip: "203.0.113.5", day: "2026-12-12", count: 4 }]);
    b.pruneBefore("2026-12-12");
    assert.equal(b.dailyCounts("2026-12-11").length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
