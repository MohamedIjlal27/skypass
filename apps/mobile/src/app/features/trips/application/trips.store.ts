import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  applyFlightEvent,
  applyPatch,
  type Booking,
  type FlightEvent,
  type PreferencesPatch,
} from '@skypass/domain';
import { backoffDelay } from '@skypass/shared-utils';
import { AuthStore } from '../../auth/application/auth.store';
import { runLiveStatus } from './live-status';
import {
  Connectivity,
  FlightStream,
  type PendingEdit,
  type RecoveryAdvice,
  TripsGateway,
  TripStore,
  Unreachable,
} from './ports';
import { SyncEngine, type SyncNotice } from './sync-engine';

const BACKOFF = { baseMs: 2_000, capMs: 5 * 60_000 };

/** What the screens read: the server's bookings with this device's unsent edits laid over them. */
@Injectable({ providedIn: 'root' })
export class TripsStore {
  private readonly store = inject(TripStore);
  private readonly gateway = inject(TripsGateway);
  private readonly engine = new SyncEngine(this.store, this.gateway);
  private readonly auth = inject(AuthStore);
  private readonly connectivity = inject(Connectivity);
  private readonly stream = inject(FlightStream);
  private live: AbortController | undefined;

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
  /** Flight changes that arrived live and have not been dismissed. */
  readonly alerts = signal<FlightEvent[]>([]);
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
      const active = this.connectivity.online() && this.auth.status() === 'signed-in';
      untracked(() => {
        if (active) this.startLive();
        else this.stopLive();
      });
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

  /** Needs the server: options depend on live schedules, so there is nothing sensible to show offline. */
  advice(bookingId: string, language: 'en' | 'ar'): Promise<RecoveryAdvice> {
    return this.gateway.recovery(bookingId, language);
  }

  async rebook(
    bookingId: string,
    flightNumber: string,
  ): Promise<'done' | 'changed' | 'refused' | 'unreachable'> {
    const booking =
      (await this.store.booking(bookingId)) ?? this.server().find((b) => b.id === bookingId);
    if (!booking) return 'refused';
    try {
      const result = await this.gateway.rebook(bookingId, booking.version, flightNumber);
      if (result.kind === 'rejected') return 'refused';
      await this.store.put(result.kind === 'ok' ? result.booking : result.current);
      await this.refreshLocal();
      return result.kind === 'ok' ? 'done' : 'changed';
    } catch (error) {
      if (error instanceof Unreachable) return 'unreachable';
      throw error;
    }
  }

  dismissNotices(): void {
    this.notices.set([]);
    this.alerts.set([]);
  }

  sync(): Promise<void> {
    this.inFlight ??= this.syncOnce().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  /** Connecting also syncs: the stream does not replay, so a (re)connection is the moment to catch up. */
  private startLive(): void {
    if (this.live) return;
    const controller = new AbortController();
    this.live = controller;
    void runLiveStatus({
      stream: this.stream,
      signal: controller.signal,
      onConnected: () => void this.sync(),
      onEvent: (event) => void this.applyLive(event),
    });
  }

  private stopLive(): void {
    this.live?.abort();
    this.live = undefined;
  }

  private async applyLive(event: FlightEvent): Promise<void> {
    const affected = (await this.store.bookings()).filter(
      (b) => b.flight.number === event.flightNumber,
    );
    const changed = affected.filter((b) => applyFlightEvent(b.flight, event) !== b.flight);
    if (changed.length === 0) return;
    for (const booking of changed) {
      await this.store.put({ ...booking, flight: applyFlightEvent(booking.flight, event) });
    }
    await this.refreshLocal();
    this.alerts.update((existing) => [
      ...existing.filter((a) => a.flightNumber !== event.flightNumber),
      event,
    ]);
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
    this.stopLive();
    await this.store.clear();
    this.server.set([]);
    this.queue.set([]);
    this.notices.set([]);
    this.alerts.set([]);
    this.syncedAt.set(undefined);
    this.failedAt.set(undefined);
    this.loaded.set(false);
  }
}
