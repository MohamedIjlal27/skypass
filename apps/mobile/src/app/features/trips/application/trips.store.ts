import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { applyPatch, type Booking, type PreferencesPatch } from '@skypass/domain';
import { backoffDelay } from '@skypass/shared-utils';
import { AuthStore } from '../../auth/application/auth.store';
import { Connectivity, type PendingEdit, TripStore } from './ports';
import { SyncEngine, type SyncNotice } from './sync-engine';
import { TripsGateway } from './ports';

const BACKOFF = { baseMs: 2_000, capMs: 5 * 60_000 };

/** What the screens read: the server's bookings with this device's unsent edits laid over them. */
@Injectable({ providedIn: 'root' })
export class TripsStore {
  private readonly store = inject(TripStore);
  private readonly engine = new SyncEngine(this.store, inject(TripsGateway));
  private readonly auth = inject(AuthStore);
  private readonly connectivity = inject(Connectivity);

  private readonly server = signal<Booking[]>([]);
  private readonly queue = signal<PendingEdit[]>([]);
  private readonly syncing = signal(false);
  private readonly loaded = signal(false);
  private readonly failedAt = signal<number | undefined>(undefined);
  private readonly syncedAt = signal<number | undefined>(undefined);
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private inFlight: Promise<void> | undefined;

  readonly isLoaded = this.loaded.asReadonly();
  readonly isSyncing = this.syncing.asReadonly();
  readonly lastSyncedAt = this.syncedAt.asReadonly();
  readonly pendingCount = computed(() => this.queue().length);
  readonly notices = signal<SyncNotice[]>([]);
  readonly offline = computed(() => !this.connectivity.online());
  /** True when the screen shows data the server has not confirmed recently. */
  readonly stale = computed(() => this.offline() || this.failedAt() !== undefined);

  readonly bookings = computed(() => {
    const edits = this.queue();
    return this.server().map((booking) =>
      edits
        .filter((edit) => edit.bookingId === booking.id)
        .reduce(
          (current, edit) => ({
            ...current,
            preferences: applyPatch(current.preferences, edit.patch),
          }),
          booking,
        ),
    );
  });

  constructor() {
    effect(() => {
      const status = this.auth.status();
      untracked(() => {
        if (status === 'signed-in') void this.open();
        // Bookings are personal data: leave nothing behind once the session ends for good.
        else if (status === 'signed-out') void this.wipe();
      });
    });
    effect(() => {
      if (this.connectivity.online() && this.auth.status() === 'signed-in') {
        untracked(() => void this.sync());
      }
    });
  }

  find(id: string): Booking | undefined {
    return this.bookings().find((booking) => booking.id === id);
  }

  async setPreferences(bookingId: string, patch: PreferencesPatch): Promise<void> {
    const current = this.find(bookingId);
    if (!current) return;
    await this.store.enqueue({ bookingId, patch, base: current.preferences });
    await this.reloadQueue();
    void this.sync();
  }

  dismissNotices(): void {
    this.notices.set([]);
  }

  sync(): Promise<void> {
    this.inFlight ??= this.syncOnce().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async open(): Promise<void> {
    await this.refreshLocal();
    this.loaded.set(true);
  }

  private async syncOnce(): Promise<void> {
    clearTimeout(this.retryTimer);
    this.syncing.set(true);
    try {
      const outcome = await this.engine.run();
      this.notices.update((existing) => [...existing, ...outcome.notices]);
      if (outcome.complete) {
        this.failedAt.set(undefined);
        this.syncedAt.set(Date.now());
      } else {
        this.failedAt.set(Date.now());
        this.retryTimer = setTimeout(
          () => void this.sync(),
          backoffDelay(outcome.attempts, BACKOFF),
        );
      }
      await this.refreshLocal();
    } finally {
      this.syncing.set(false);
    }
  }

  private async refreshLocal(): Promise<void> {
    this.server.set(await this.store.bookings());
    await this.reloadQueue();
  }

  private async reloadQueue(): Promise<void> {
    this.queue.set(await this.store.pending());
  }

  private async wipe(): Promise<void> {
    clearTimeout(this.retryTimer);
    await this.store.clear();
    this.server.set([]);
    this.queue.set([]);
    this.notices.set([]);
    this.syncedAt.set(undefined);
    this.failedAt.set(undefined);
    this.loaded.set(false);
  }
}
