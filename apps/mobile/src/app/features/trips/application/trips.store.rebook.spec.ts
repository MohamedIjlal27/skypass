import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Booking } from '@skypass/domain';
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

const original = {
  id: 'b1',
  version: 1,
  flight: { number: 'AUR 204' },
  preferences: {},
} as Booking;
const moved = { ...original, version: 2, flight: { number: 'AUR 206' } } as Booking;

const idle = {
  open: () => ({
    [Symbol.asyncIterator]: () => ({ next: () => new Promise<never>(() => undefined) }),
  }),
};

describe('TripsStore rebooking', () => {
  let result: PatchResult | Error;
  const rebook = jest.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  let local: MemoryTripStore;

  beforeEach(async () => {
    rebook.mockClear();
    local = new MemoryTripStore();
    await local.put(original);
    TestBed.configureTestingModule({
      providers: [
        { provide: TripStore, useValue: local },
        {
          provide: TripsGateway,
          useValue: { fetchAll: async () => [original], rebook, recovery: jest.fn() },
        },
        { provide: FlightStream, useValue: idle },
        { provide: Connectivity, useValue: { online: signal(false) } },
        { provide: AuthStore, useValue: { status: signal('signed-out') } },
      ],
    });
  });

  it('stores the new booking and sends the version the user saw', async () => {
    result = { kind: 'ok', booking: moved };
    expect(await TestBed.inject(TripsStore).rebook('b1', 'AUR 206')).toBe('done');
    expect(rebook).toHaveBeenCalledWith('b1', 1, 'AUR 206');
    expect((await local.booking('b1'))?.flight.number).toBe('AUR 206');
  });

  it('keeps the server’s newer booking and reports a conflict', async () => {
    result = { kind: 'conflict', current: moved };
    expect(await TestBed.inject(TripsStore).rebook('b1', 'AUR 206')).toBe('changed');
    expect((await local.booking('b1'))?.version).toBe(2);
  });

  it('reports a refusal and an unreachable server without touching local data', async () => {
    const trips = TestBed.inject(TripsStore);
    result = { kind: 'rejected' };
    expect(await trips.rebook('b1', 'AUR 999')).toBe('refused');
    result = new Unreachable();
    expect(await trips.rebook('b1', 'AUR 206')).toBe('unreachable');
    expect((await local.booking('b1'))?.flight.number).toBe('AUR 204');
  });

  it('refuses a booking it does not hold', async () => {
    expect(await TestBed.inject(TripsStore).rebook('nope', 'AUR 206')).toBe('refused');
    expect(rebook).not.toHaveBeenCalled();
  });
});
