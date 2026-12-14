import type { Flight } from './booking';
import { isDisrupted } from './flight-status';

export type RecoveryOption =
  | { kind: 'rebook'; flight: Flight }
  | { kind: 'refund' }
  | { kind: 'meal-voucher' }
  | { kind: 'hotel' };

export interface RecoveryPlan {
  delayMinutes: number;
  /** Plain statements of what happened, in the order a person would want them. */
  facts: string[];
  options: RecoveryOption[];
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Aurora Air's (fictional) care policy. Thresholds in minutes of delay. */
export const POLICY = {
  meal: 120,
  rebook: 180,
  refund: 300,
  hotelGap: 8 * HOUR,
  maxAlternatives: 3,
} as const;

export const delayMinutes = (flight: Flight): number =>
  flight.scheduledDepartsAt
    ? Math.max(
        0,
        Math.round((Date.parse(flight.departsAt) - Date.parse(flight.scheduledDepartsAt)) / MINUTE),
      )
    : 0;

/**
 * Deterministic recovery rules. Everything a traveller is offered comes from here; a language model, if
 * one is configured, may only rephrase the result, never add to it.
 */
export function planRecovery(flight: Flight, schedule: Flight[], now: Date): RecoveryPlan {
  const delay = delayMinutes(flight);
  if (!isDisrupted(flight.status)) return { delayMinutes: delay, facts: [], options: [] };

  const cancelled = flight.status === 'cancelled';
  const facts = [
    cancelled
      ? `${flight.number} from ${flight.origin.city} to ${flight.destination.city} is cancelled.`
      : `${flight.number} from ${flight.origin.city} to ${flight.destination.city} is delayed by ${delay} minutes.`,
  ];

  const sameRoute = schedule
    .filter(
      (other) =>
        other.number !== flight.number &&
        other.origin.code === flight.origin.code &&
        other.destination.code === flight.destination.code &&
        !isDisrupted(other.status) &&
        Date.parse(other.departsAt) > now.getTime() + HOUR,
    )
    .sort((a, b) => Date.parse(a.departsAt) - Date.parse(b.departsAt));
  // A delayed flight is only worth leaving if the alternative actually gets there sooner.
  const alternatives = (
    cancelled
      ? sameRoute
      : sameRoute.filter((o) => Date.parse(o.arrivesAt) < Date.parse(flight.arrivesAt))
  ).slice(0, POLICY.maxAlternatives);

  const options: RecoveryOption[] = [];
  if (cancelled || delay >= POLICY.rebook) {
    options.push(
      ...alternatives.map((alternative): RecoveryOption => ({
        kind: 'rebook',
        flight: alternative,
      })),
    );
  }
  if (cancelled || delay >= POLICY.meal) options.push({ kind: 'meal-voucher' });
  if (cancelled || delay >= POLICY.refund) options.push({ kind: 'refund' });

  const wait = alternatives[0]
    ? Date.parse(alternatives[0].departsAt) - Date.parse(flight.departsAt)
    : Infinity;
  if (cancelled && wait >= POLICY.hotelGap) options.push({ kind: 'hotel' });

  if (delay > 0 && delay < POLICY.meal && !cancelled)
    facts.push('The delay is short; no action is needed yet.');
  if (cancelled && alternatives.length === 0)
    facts.push('No other flight on this route departs soon.');
  return { delayMinutes: delay, facts, options };
}
