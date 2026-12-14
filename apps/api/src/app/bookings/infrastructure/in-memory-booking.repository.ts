import { Injectable } from '@nestjs/common';
import type { Booking } from '@skypass/domain';
import { BookingRepository } from '../application/booking.repository';
import { seedBookings } from './seed';

/** Stand-in for the Postgres repository: same contract, state lives for the life of the process. */
@Injectable()
export class InMemoryBookingRepository extends BookingRepository {
  private readonly byOwner = new Map<string, Map<string, Booking>>();

  async listFor(owner: string): Promise<Booking[]> {
    return [...this.ownerBookings(owner).values()];
  }

  async findFor(owner: string, id: string): Promise<Booking | undefined> {
    return this.ownerBookings(owner).get(id);
  }

  async replace(owner: string, next: Booking, expectedVersion: number): Promise<boolean> {
    const bookings = this.ownerBookings(owner);
    if (bookings.get(next.id)?.version !== expectedVersion) return false;
    bookings.set(next.id, next);
    return true;
  }

  private ownerBookings(owner: string): Map<string, Booking> {
    let bookings = this.byOwner.get(owner);
    if (!bookings) {
      bookings = new Map(seedBookings(owner).map((booking) => [booking.id, booking]));
      this.byOwner.set(owner, bookings);
    }
    return bookings;
  }
}
