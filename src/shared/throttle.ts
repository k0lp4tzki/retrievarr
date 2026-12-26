/** Counts attempts per key within a time window. An attempt counts before its result is known. */
export class Throttle {
  readonly #attempts = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Seconds until the next attempt is allowed. 0 means that it is allowed now. Counts nothing. */
  wait(key: string, now: number): number {
    const recent = this.#recent(key, now);
    const [oldest] = recent;
    if (oldest === undefined || recent.length < this.limit) return 0;
    return Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
  }

  /** The same, but an attempt that is allowed is counted right away. */
  take(key: string, now: number): number {
    const seconds = this.wait(key, now);
    if (seconds > 0) return seconds;
    const recent = this.#recent(key, now);
    // Set again so that the key moves to the end: the longest unused one is dropped first.
    this.#attempts.delete(key);
    this.#attempts.set(key, [...recent, now]);
    if (this.#attempts.size > this.maxKeys) this.#attempts.delete(this.#attempts.keys().next().value as string);
    return 0;
  }

  /** True if the attempt just taken was the last one allowed for now. */
  isUsedUp(key: string): boolean {
    return (this.#attempts.get(key)?.length ?? 0) >= this.limit;
  }

  /** Takes the latest attempt back, for example because it was successful. */
  release(key: string): void {
    this.#attempts.get(key)?.pop();
  }

  clear(key: string): void {
    this.#attempts.delete(key);
  }

  /** If the clock was wrong and is set right, attempts far in the future are over as well. */
  #recent(key: string, now: number): number[] {
    return (this.#attempts.get(key) ?? []).filter((at) => Math.abs(now - at) < this.windowMs);
  }
}
