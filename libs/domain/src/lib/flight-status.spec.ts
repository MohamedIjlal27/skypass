import { FLIGHT_STATUSES, isDisrupted } from './flight-status';

describe('isDisrupted', () => {
  it.each(['delayed', 'cancelled'] as const)('flags %s', (status) => {
    expect(isDisrupted(status)).toBe(true);
  });

  it('leaves every other status alone', () => {
    const others = FLIGHT_STATUSES.filter((s) => s !== 'delayed' && s !== 'cancelled');
    expect(others.map(isDisrupted)).toEqual(others.map(() => false));
  });
});
