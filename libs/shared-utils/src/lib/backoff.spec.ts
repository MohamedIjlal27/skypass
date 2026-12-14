import { backoffDelay } from './backoff';

const policy = { baseMs: 1_000, capMs: 30_000 };

describe('backoffDelay', () => {
  it('doubles the ceiling with each failure', () => {
    const atMax = () => 0.999999;
    expect([1, 2, 3, 4].map((n) => backoffDelay(n, policy, atMax))).toEqual([
      999, 1_999, 3_999, 7_999,
    ]);
  });

  it('never waits less than half the ceiling', () => {
    expect(backoffDelay(3, policy, () => 0)).toBe(2_000);
  });

  it('stops growing at the cap', () => {
    expect(backoffDelay(20, policy, () => 0.999999)).toBeLessThanOrEqual(30_000);
    expect(backoffDelay(20, policy, () => 0)).toBe(15_000);
  });

  it('treats a nonsensical attempt as the first', () => {
    expect(backoffDelay(0, policy, () => 0)).toBe(500);
  });
});
