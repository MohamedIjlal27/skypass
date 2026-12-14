import type { Flight } from './booking';
import { applyFlightEvent, type FlightEvent, isFlightEvent } from './flight-event';

const flight: Flight = {
  number: 'AUR 204',
  origin: { code: 'SHJ', city: 'Sharjah' },
  destination: { code: 'MCT', city: 'Muscat' },
  departsAt: '2027-03-01T14:05:00Z',
  arrivesAt: '2027-03-01T15:35:00Z',
  status: 'scheduled',
  gate: 'B7',
};

const event = (over: Partial<FlightEvent> = {}): FlightEvent => ({
  flightNumber: 'AUR 204',
  revision: 1,
  at: '2027-03-01T10:00:00Z',
  status: 'delayed',
  gate: 'B9',
  departsAt: '2027-03-01T14:50:00Z',
  arrivesAt: '2027-03-01T16:20:00Z',
  ...over,
});

describe('applyFlightEvent', () => {
  it('replaces the live fields and records the revision', () => {
    expect(applyFlightEvent(flight, event())).toMatchObject({
      status: 'delayed',
      gate: 'B9',
      departsAt: '2027-03-01T14:50:00Z',
      revision: 1,
    });
  });

  it('keeps the fixed fields', () => {
    expect(applyFlightEvent(flight, event()).origin).toEqual(flight.origin);
  });

  it('ignores a duplicate or older revision', () => {
    const once = applyFlightEvent(flight, event({ revision: 3 }));
    expect(applyFlightEvent(once, event({ revision: 3, status: 'cancelled' }))).toBe(once);
    expect(applyFlightEvent(once, event({ revision: 2, status: 'cancelled' }))).toBe(once);
  });

  it('is order independent: late old events never overwrite newer state', () => {
    const inOrder = [1, 2, 3].reduce(
      (f, r) => applyFlightEvent(f, event({ revision: r, gate: `G${r}` })),
      flight,
    );
    const shuffled = [3, 1, 2].reduce(
      (f, r) => applyFlightEvent(f, event({ revision: r, gate: `G${r}` })),
      flight,
    );
    expect(shuffled).toEqual(inOrder);
  });

  it('ignores events for another flight', () => {
    expect(applyFlightEvent(flight, event({ flightNumber: 'AUR 118' }))).toBe(flight);
  });

  it('clears a gate that was withdrawn', () => {
    expect(applyFlightEvent(flight, event({ gate: undefined })).gate).toBeUndefined();
  });
});

describe('isFlightEvent', () => {
  it('accepts a well-formed event and rejects malformed ones', () => {
    expect(isFlightEvent(event())).toBe(true);
    expect(isFlightEvent({ ...event(), status: 'exploded' })).toBe(false);
    expect(isFlightEvent({ ...event(), revision: '1' })).toBe(false);
    expect(isFlightEvent(null)).toBe(false);
    expect(isFlightEvent({ ...event(), gate: 7 })).toBe(false);
  });
});
