import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Booking, PreferencesPatch } from '@skypass/domain';
import { AuthStore } from '../../auth/application/auth.store';
import { MemoryTripStore } from './memory-trip-store';
import {
  Connectivity,
  FlightStream,
  type PatchResult,
  TripsGateway,
  TripStore,
  Unreachable,
} from './ports';
import { TripsStore } from './trips.store';

const booking = {
  id: 'b1',
  version: 1,
  preferences: { meal: 'standard', wheelchairAssistance: false },
} as Booking;

class FlakyServer extends TripsGateway {
  down = false;
  current = booking;
  patches: PreferencesPatch[] = [];
  recovery = jest.fn();
  rebook = jest.fn();

  async fetchAll() {
    if (this.down) throw new Unreachable();
    return [this.current];
  }
  async patchPreferences(_id: string, _v: number, patch: PreferencesPatch): Promise<PatchResult> {
    if (this.down) throw new Unreachable();
    this.patches.push(patch);
    this.current = {
      ...this.current,
      version: this.current.version + 1,
      preferences: { ...this.current.preferences, ...patch },
    };
    return { kind: 'ok', booking: this.current };
  }
}

/** A connection that stays open and silent, so these tests are only about syncing. */
const IDLE_STREAM = {
  open: () => ({
    [Symbol.asyncIterator]: () => ({ next: () => new Promise<never>(() => undefined) }),
  }),
};

describe('TripsStore', () => {
  const status = signal<'signed-in' | 'signed-out'>('signed-in');
  const online = signal(true);
  let server: FlakyServer;
  let local: MemoryTripStore;

  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    jest.useRealTimers();
    status.set('signed-in');
    online.set(true);
    server = new FlakyServer();
    local = new MemoryTripStore();
    TestBed.configureTestingModule({
      providers: [
        { provide: TripStore, useValue: local },
        { provide: TripsGateway, useValue: server },
        { provide: FlightStream, useValue: IDLE_STREAM },
        { provide: Connectivity, useValue: { online } },
        { provide: AuthStore, useValue: { status } },
      ],
    });
  });

  it('loads from the server once signed in', async () => {
    const store = TestBed.inject(TripsStore);
    TestBed.tick();
    await flush();
    expect(store.bookings()).toHaveLength(1);
    expect(store.stale()).toBe(false);
  });

  it('shows an offline edit immediately and keeps it queued until the server is back', async () => {
    const store = TestBed.inject(TripsStore);
    TestBed.tick();
    await flush();

    server.down = true;
    await store.setPreferences('b1', { meal: 'halal' });
    await flush();

    expect(store.find('b1')?.preferences.meal).toBe('halal');
    expect(store.pendingCount()).toBe(1);
    expect(store.stale()).toBe(true);

    server.down = false;
    await store.sync();
    expect(store.pendingCount()).toBe(0);
    expect(store.find('b1')?.preferences.meal).toBe('halal');
    expect(store.stale()).toBe(false);
  });

  it('flags the screen as stale while the device is offline', async () => {
    const store = TestBed.inject(TripsStore);
    online.set(false);
    expect(store.stale()).toBe(true);
  });

  it('erases local data when the session ends', async () => {
    const store = TestBed.inject(TripsStore);
    TestBed.tick();
    await flush();
    expect(await local.bookings()).toHaveLength(1);

    status.set('signed-out');
    TestBed.tick();
    await flush();

    expect(await local.bookings()).toEqual([]);
    expect(store.bookings()).toEqual([]);
  });
});
