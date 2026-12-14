import type { Flight } from './booking';
import type { FlightStatus } from './flight-status';

/**
 * A full snapshot of the live fields of a flight, not a delta: applying it twice, or after a later one,
 * is harmless because the revision decides which snapshot is newer.
 */
export interface FlightEvent {
  flightNumber: string;
  revision: number;
  /** ISO 8601 instant the operations system recorded the change. */
  at: string;
  status: FlightStatus;
  terminal?: string;
  gate?: string;
  departsAt: string;
  arrivesAt: string;
}

/** What operations may change; everything else about a flight is fixed once sold. */
export type FlightChange = Partial<
  Pick<FlightEvent, 'status' | 'terminal' | 'gate' | 'departsAt' | 'arrivesAt'>
>;

export const isNewer = (flight: Flight, event: FlightEvent): boolean =>
  event.revision > (flight.revision ?? 0);

export function applyFlightEvent(flight: Flight, event: FlightEvent): Flight {
  if (event.flightNumber !== flight.number || !isNewer(flight, event)) return flight;
  return {
    ...flight,
    revision: event.revision,
    status: event.status,
    terminal: event.terminal,
    gate: event.gate,
    departsAt: event.departsAt,
    arrivesAt: event.arrivesAt,
  };
}

/** Wire data is untrusted: check shape before it reaches the store. */
export function isFlightEvent(value: unknown): value is FlightEvent {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const optionalText = (x: unknown) => x === undefined || typeof x === 'string';
  return (
    typeof v['flightNumber'] === 'string' &&
    Number.isInteger(v['revision']) &&
    typeof v['at'] === 'string' &&
    ['scheduled', 'boarding', 'departed', 'arrived', 'delayed', 'cancelled'].includes(
      String(v['status']),
    ) &&
    typeof v['departsAt'] === 'string' &&
    typeof v['arrivesAt'] === 'string' &&
    optionalText(v['terminal']) &&
    optionalText(v['gate'])
  );
}
