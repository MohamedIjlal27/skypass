import type { Flight, RecoveryPlan } from '@skypass/domain';
import { isGrounded } from './grounding';

const alt = { number: 'AUR 206' } as Flight;
const plan: RecoveryPlan = {
  delayMinutes: 0,
  facts: [],
  options: [{ kind: 'rebook', flight: alt }, { kind: 'refund' }],
};

describe('isGrounded', () => {
  it('accepts text that only mentions flights from the plan', () => {
    expect(
      isGrounded(
        'AUR 204 is cancelled. You could move to AUR 206 or get a refund.',
        'AUR 204',
        plan,
      ),
    ).toBe(true);
    expect(isGrounded('AUR204 is cancelled; AUR206 leaves soon.', 'AUR 204', plan)).toBe(true);
  });

  it('rejects an invented flight', () => {
    expect(isGrounded('Try AUR 999 instead.', 'AUR 204', plan)).toBe(false);
    expect(isGrounded('Take EK 214 to Muscat.', 'AUR 204', plan)).toBe(false);
  });

  it('rejects money and percentages, which the plan never contains', () => {
    expect(isGrounded('You will get 200 AED back.', 'AUR 204', plan)).toBe(false);
    expect(isGrounded('Expect a $50 voucher.', 'AUR 204', plan)).toBe(false);
    expect(isGrounded('A 100% refund applies.', 'AUR 204', plan)).toBe(false);
  });

  it('does not mistake ordinary numbers for flights', () => {
    expect(
      isGrounded('The delay is 45 minutes, about 2 hours less than feared.', 'AUR 204', plan),
    ).toBe(true);
  });

  it('rejects empty or over-long text', () => {
    expect(isGrounded('', 'AUR 204', plan)).toBe(false);
    expect(isGrounded('x'.repeat(601), 'AUR 204', plan)).toBe(false);
  });
});
