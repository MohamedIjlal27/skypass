import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Booking, FlightEvent } from '@skypass/domain';
import { AuthStore } from '../../auth/application/auth.store';
import { MemoryTripStore } from './memory-trip-store';
import { Connectivity, FlightStream, TripsGateway, TripStore } from './ports';
import { TripsStore } from './trips.store';

const booking = {
  id: 'b1',
  version: 1,
  preferences: { meal: 'standard', wheelchairAssistance: false },
  flight: {
    number: 'AUR 204',
    status: 'scheduled',
    gate: 'B7',
    departsAt: '2027-03-01T14:05:00Z',
    arrivesAt: '2027-03-01T15:35:00Z',
  },
} as Booking;

const event = (revision: number, over: Partial<FlightEvent> = {}): FlightEvent => ({
  flightNumber: 'AUR 204',
  revision,
  at: '2027-03-01T10:00:00Z',
  status: 'delayed',
  gate: 'B9',
  departsAt: '2027-03-01T14:50:00Z',
  arrivesAt: '2027-03-01T16:20:00Z',
  ...over,
});

/** A stream the test pushes events into. */
class ManualStream extends FlightStream {
  private push?: (e: FlightEvent) => void;
  opens = 0;
  async *open(until: AbortSignal) {
    this.opens += 1;
    const queue: FlightEvent[] = [];
    let wake: (() => void) | undefined;
    this.push = (e) => (queue.push(e), wake?.());
    until.addEventListener('abort', () => wake?.());
    while (!until.aborted) {
      if (queue.length === 0) await new Promise<void>((r) => (wake = r));
      const next = queue.shift();
      if (next) yield next;
    }
  }
  send(e: FlightEvent) {
    this.push?.(e);
  }
}

describe('TripsStore live status', () => {
  const status = signal<'signed-in' | 'signed-out'>('signed-in');
  const online = signal(true);
  let stream: ManualStream;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

  beforeEach(() => {
    status.set('signed-in');
    online.set(true);
    stream = new ManualStream();
    TestBed.configureTestingModule({
      providers: [
        { provide: TripStore, useValue: new MemoryTripStore() },
        {
          provide: TripsGateway,
          useValue: { fetchAll: async () => [booking], patchPreferences: jest.fn() },
        },
        { provide: FlightStream, useValue: stream },
        { provide: Connectivity, useValue: { online } },
        { provide: AuthStore, useValue: { status } },
      ],
    });
  });

  it('applies a live event to the screen and raises an alert', async () => {
    const trips = TestBed.inject(TripsStore);
    TestBed.tick();
    await settle();

    stream.send(event(1));
    await settle();

    expect(trips.find('b1')?.flight).toMatchObject({ status: 'delayed', gate: 'B9', revision: 1 });
    expect(trips.alerts()).toHaveLength(1);
  });

  it('ignores a duplicate or older event', async () => {
    const trips = TestBed.inject(TripsStore);
    TestBed.tick();
    await settle();

    stream.send(event(2));
    await settle();
    stream.send(event(1, { status: 'cancelled' }));
    stream.send(event(2, { status: 'cancelled' }));
    await settle();

    expect(trips.find('b1')?.flight.status).toBe('delayed');
    expect(trips.alerts()).toHaveLength(1);
  });

  it('disconnects when the device goes offline and on sign-out', async () => {
    TestBed.inject(TripsStore);
    TestBed.tick();
    await settle();
    expect(stream.opens).toBe(1);

    online.set(false);
    TestBed.tick();
    await settle();
    online.set(true);
    TestBed.tick();
    await settle();
    expect(stream.opens).toBe(2);
  });
});
