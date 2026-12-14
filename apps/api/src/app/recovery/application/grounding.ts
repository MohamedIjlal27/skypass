import type { RecoveryPlan } from '@skypass/domain';

const FLIGHT_NUMBER = /\b[A-Z0-9]{2,3} ?\d{1,4}\b/g;
/** Amounts and percentages: the plan has none, so any in the text were made up. */
const MONEY = /(?:[$€£]\s?\d)|(?:\d\s?(?:AED|USD|EUR|GBP|%|dirhams?|dollars?|euros?))/i;
const MAX_LENGTH = 600;

/**
 * A language model may only rephrase the plan. Reject text that names a flight the plan does not contain,
 * quotes money or percentages, or runs long; the caller then falls back to the rules text.
 */
export function isGrounded(text: string, ownFlight: string, plan: RecoveryPlan): boolean {
  if (text.length === 0 || text.length > MAX_LENGTH || MONEY.test(text)) return false;
  const allowed = new Set(
    [ownFlight, ...plan.options.flatMap((o) => (o.kind === 'rebook' ? [o.flight.number] : []))].map(
      (n) => n.replace(' ', ''),
    ),
  );
  return (text.match(FLIGHT_NUMBER) ?? []).every((found) => {
    const normalised = found.replace(' ', '');
    // Words like "in 20 minutes" can look like a code; only letter-led tokens count as flight numbers.
    return !/^[A-Z]/.test(normalised) || allowed.has(normalised);
  });
}
