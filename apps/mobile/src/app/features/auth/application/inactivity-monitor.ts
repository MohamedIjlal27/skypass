export interface InactivityPolicy {
  /** Foreground time without interaction before the session expires. */
  idleMs: number;
  /** Time spent in the background before the session expires. */
  backgroundMs: number;
}

export const SESSION_POLICY: InactivityPolicy = { idleMs: 15 * 60_000, backgroundMs: 2 * 60_000 };

export class InactivityMonitor {
  private timer?: ReturnType<typeof setTimeout>;
  private running = false;
  private backgroundedAt?: number;

  constructor(
    private readonly policy: InactivityPolicy,
    private readonly onExpire: () => void,
    private readonly now: () => number = Date.now,
  ) {}

  start(): void {
    this.running = true;
    this.backgroundedAt = undefined;
    this.arm(this.policy.idleMs);
  }

  stop(): void {
    this.running = false;
    this.backgroundedAt = undefined;
    clearTimeout(this.timer);
  }

  touch(): void {
    if (this.running && this.backgroundedAt === undefined) this.arm(this.policy.idleMs);
  }

  background(): void {
    if (!this.running || this.backgroundedAt !== undefined) return;
    this.backgroundedAt = this.now();
    this.arm(this.policy.backgroundMs);
  }

  foreground(): void {
    if (!this.running || this.backgroundedAt === undefined) return;
    const away = this.now() - this.backgroundedAt;
    this.backgroundedAt = undefined;
    // Timers are frozen while the WebView is suspended, so elapsed wall-clock time is the source of truth.
    if (away >= this.policy.backgroundMs) this.expire();
    else this.arm(this.policy.idleMs);
  }

  private arm(ms: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.expire(), ms);
  }

  private expire(): void {
    this.stop();
    this.onExpire();
  }
}
