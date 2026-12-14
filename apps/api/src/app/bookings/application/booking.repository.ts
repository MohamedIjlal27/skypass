import type { Booking } from '@skypass/domain';

export abstract class BookingRepository {
  abstract listFor(owner: string): Promise<Booking[]>;
  abstract findFor(owner: string, id: string): Promise<Booking | undefined>;
  /** Compare-and-set: stores `next` only if the stored version is still `expectedVersion`. */
  abstract replace(owner: string, next: Booking, expectedVersion: number): Promise<boolean>;
}
