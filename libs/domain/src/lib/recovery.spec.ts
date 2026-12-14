import type { Flight } from './booking';
import { delayMinutes, planRecovery } from './recovery';

const NOW = new Date('2027-03-01T08:00:00Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000).toISOString();

const flight = (over: Partial<Flight> = {}): Flight => ({
  number: 'AUR 204',
  origin: { code: 'SHJ', city: 'Sharjah' },
  destination: { code: 'MCT', city: 'Muscat' },
  scheduledDepartsAt: at(3),
  departsAt: at(3),
  arrivesAt: at(4.5),
  status: 'scheduled',
  ...over,
});

const later = (number: string, hours: number, over: Partial<Flight> = {}) =>
  flight({
    number,
    scheduledDepartsAt: at(hours),
    departsAt: at(hours),
    arrivesAt: at(hours + 1.5),
    ...over,
  });

describe('planRecovery', () => {
  it('offers nothing when the flight is fine', () => {
    expect(planRecovery(flight(), [], NOW)).toEqual({ delayMinutes: 0, facts: [], options: [] });
  });

  it('measures delay against the timetable, not the current estimate', () => {
    expect(delayMinutes(flight({ departsAt: at(4) }))).toBe(60);
    expect(delayMinutes(flight({ scheduledDepartsAt: undefined, departsAt: at(9) }))).toBe(0);
  });

  it('only informs on a short delay', () => {
    const plan = planRecovery(flight({ status: 'delayed', departsAt: at(3.5) }), [], NOW);
    expect(plan.options).toEqual([]);
    expect(plan.facts).toEqual([
      expect.stringContaining('30 minutes'),
      expect.stringContaining('no action'),
    ]);
  });

  it('adds a meal voucher from two hours of delay', () => {
    const plan = planRecovery(flight({ status: 'delayed', departsAt: at(5) }), [], NOW);
    expect(plan.options.map((o) => o.kind)).toEqual(['meal-voucher']);
  });

  it('offers rebooking from three hours, but only on flights that arrive sooner', () => {
    const delayed = flight({ status: 'delayed', departsAt: at(6), arrivesAt: at(7.5) });
    const sooner = later('AUR 206', 4);
    const notSooner = later('AUR 208', 8);
    const plan = planRecovery(delayed, [delayed, sooner, notSooner], NOW);
    expect(plan.options).toEqual([{ kind: 'rebook', flight: sooner }, { kind: 'meal-voucher' }]);
  });

  it('adds a refund at five hours', () => {
    const plan = planRecovery(flight({ status: 'delayed', departsAt: at(8.5) }), [], NOW);
    expect(plan.options.map((o) => o.kind)).toEqual(['meal-voucher', 'refund']);
  });

  it('offers alternatives, a voucher and a refund for a cancellation', () => {
    const cancelled = flight({ status: 'cancelled' });
    const alt = later('AUR 206', 6);
    const plan = planRecovery(cancelled, [cancelled, alt], NOW);
    expect(plan.options).toEqual([
      { kind: 'rebook', flight: alt },
      { kind: 'meal-voucher' },
      { kind: 'refund' },
    ]);
  });

  it('skips alternatives that are disrupted themselves, on another route, or too soon to make', () => {
    const cancelled = flight({ status: 'cancelled' });
    const schedule = [
      later('AUR 206', 6, { status: 'cancelled' }),
      later('AUR 208', 6, { destination: { code: 'DXB', city: 'Dubai' } }),
      later('AUR 210', 0.5),
    ];
    // Nothing usable is left, so the traveller needs somewhere to wait as well.
    expect(planRecovery(cancelled, schedule, NOW).options.map((o) => o.kind)).toEqual([
      'meal-voucher',
      'refund',
      'hotel',
    ]);
  });

  it('adds a hotel when the next flight is a night away, and says when there is none', () => {
    const cancelled = flight({ status: 'cancelled' });
    const nextDay = later('AUR 206', 20);
    expect(planRecovery(cancelled, [nextDay], NOW).options.map((o) => o.kind)).toContain('hotel');
    expect(planRecovery(cancelled, [], NOW).facts).toContain(
      'No other flight on this route departs soon.',
    );
  });

  it('offers at most three alternatives, soonest first', () => {
    const cancelled = flight({ status: 'cancelled' });
    const schedule = [10, 6, 8, 12].map((h) => later(`AUR ${200 + h}`, h));
    const rebooks = planRecovery(cancelled, schedule, NOW).options.filter(
      (o) => o.kind === 'rebook',
    );
    expect(rebooks.map((o) => (o.kind === 'rebook' ? o.flight.number : ''))).toEqual([
      'AUR 206',
      'AUR 208',
      'AUR 210',
    ]);
  });
});
