/** Small in-memory sliding-window limiter (one instance; for several instances put a shared store in front). */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly limit: number, private readonly windowMs: number) {}

  /** true if allowed. */
  take(key: string): boolean {
    const now = Date.now();
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 50_000) this.sweep();
    return true;
  }

  private sweep() {
    const now = Date.now();
    for (const [k, v] of this.hits) if (!v.some((t) => now - t < this.windowMs)) this.hits.delete(k);
  }
}

/** Remembers one-time values (used auth codes, rotated refresh tokens) until they expire anyway. */
export class UsedSet {
  private items = new Map<string, number>();
  /** Returns false if the value was already used. */
  use(id: string, expUnix: number): boolean {
    const now = Date.now() / 1000;
    if (this.items.size > 100_000) for (const [k, e] of this.items) if (e < now) this.items.delete(k);
    if (this.items.has(id)) return false;
    this.items.set(id, expUnix);
    return true;
  }
}
