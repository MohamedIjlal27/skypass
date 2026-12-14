import { Injectable } from '@nestjs/common';
import type { Booking, Flight } from '@skypass/domain';
import { BookingRepository } from '../application/booking.repository';
import { seedBookings, seedFlights } from './seed';

/** Stand-in for the Postgres repository: same contract, state lives for the life of the process. */
@Injectable()
export class InMemoryBookingRepository extends BookingRepository {
  private readonly schedule = new Map(seedFlights().map((flight) => [flight.number, flight]));
  private readonly byOwner = new Map<string, Map<string, Booking>>();

  async listFor(owner: string): Promise<Booking[]> {
    return [...this.ownerBookings(owner).values()].map((b) => this.withLiveFlight(b));
  }

  async findFor(owner: string, id: string): Promise<Booking | undefined> {
    const booking = this.ownerBookings(owner).get(id);
    return booking && this.withLiveFlight(booking);
  }

  async replace(owner: string, next: Booking, expectedVersion: number): Promise<boolean> {
    const bookings = this.ownerBookings(owner);
    if (bookings.get(next.id)?.version !== expectedVersion) return false;
    bookings.set(next.id, next);
    return true;
  }

  async flights(): Promise<Flight[]> {
    return [...this.schedule.values()];
  }

  async findFlight(number: string): Promise<Flight | undefined> {
    return this.schedule.get(number);
  }

  async saveFlight(flight: Flight): Promise<void> {
    this.schedule.set(flight.number, flight);
  }

  private withLiveFlight(booking: Booking): Booking {
    return { ...booking, flight: this.schedule.get(booking.flight.number) ?? booking.flight };
  }

  private ownerBookings(owner: string): Map<string, Booking> {
    let bookings = this.byOwner.get(owner);
    if (!bookings) {
      bookings = new Map(
        seedBookings(owner, [...this.schedule.values()]).map((booking) => [booking.id, booking]),
      );
      this.byOwner.set(owner, bookings);
    }
    return bookings;
  }
}
