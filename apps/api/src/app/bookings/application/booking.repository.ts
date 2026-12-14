import type { Booking, Flight } from '@skypass/domain';

export abstract class BookingRepository {
  abstract listFor(owner: string): Promise<Booking[]>;
  abstract findFor(owner: string, id: string): Promise<Booking | undefined>;
  /** Compare-and-set: stores `next` only if the stored version is still `expectedVersion`. */
  abstract replace(owner: string, next: Booking, expectedVersion: number): Promise<boolean>;
  /** Flights are shared by all bookings on them; bookings always read the current one. */
  abstract flights(): Promise<Flight[]>;
  abstract findFlight(number: string): Promise<Flight | undefined>;
  abstract saveFlight(flight: Flight): Promise<void>;
}
