// Per-client-IP limits for the relay. All state is in memory, which fits a
// single relay process. Running several relay instances needs a shared store.

export const LIMITS = {
  maxConcurrentPerIp: 2,
  sessionMaxMs: 60 * 60 * 1000,
  idleMs: 10 * 60 * 1000,
  connectsPerMinute: 6,
  connectsPerDay: 40,
};

export class Limiter {
  constructor(limits = LIMITS, now = () => Date.now()) {
    this.limits = limits;
    this.now = now;
    /** @type {Map<string, number>} */
    this.active = new Map();
    /** @type {Map<string, number[]>} */
    this.recent = new Map();
    /** @type {Map<string, {day: string, count: number}>} */
    this.daily = new Map();
  }

  /**
   * Records a connect attempt and returns a refusal message, or null when the
   * attempt may proceed. Every attempt counts, including refused ones, so a
   * client cannot probe hosts faster than the rate limit.
   * @param {string} ip
   */
  tryStart(ip) {
    const t = this.now();
    const window = (this.recent.get(ip) ?? []).filter((s) => t - s < 60_000);
    if (window.length >= this.limits.connectsPerMinute) {
      this.recent.set(ip, window);
      return { code: 4429, message: "Too many connection attempts. Wait a minute and try again." };
    }
    window.push(t);
    this.recent.set(ip, window);

    const day = new Date(t).toISOString().slice(0, 10);
    const d = this.daily.get(ip);
    const count = d && d.day === day ? d.count : 0;
    if (count >= this.limits.connectsPerDay) {
      return { code: 4429, message: "Daily connection limit reached for anonymous use. Try again tomorrow." };
    }
    this.daily.set(ip, { day, count: count + 1 });

    const active = this.active.get(ip) ?? 0;
    if (active >= this.limits.maxConcurrentPerIp) {
      return { code: 4429, message: `At most ${this.limits.maxConcurrentPerIp} sessions at once. Close one and try again.` };
    }
    this.active.set(ip, active + 1);
    return null;
  }

  /** Releases a session slot taken by a successful tryStart. @param {string} ip */
  end(ip) {
    const n = (this.active.get(ip) ?? 1) - 1;
    if (n <= 0) this.active.delete(ip);
    else this.active.set(ip, n);
  }

  /** Drops expired rate-limit entries so memory does not grow without bound. */
  sweep() {
    const t = this.now();
    const day = new Date(t).toISOString().slice(0, 10);
    for (const [ip, w] of this.recent) if (w.every((s) => t - s >= 60_000)) this.recent.delete(ip);
    for (const [ip, d] of this.daily) if (d.day !== day) this.daily.delete(ip);
  }
}
