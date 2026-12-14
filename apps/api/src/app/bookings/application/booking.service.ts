import { Injectable } from '@nestjs/common';
import { applyPatch, type Booking, type PreferencesPatch } from '@skypass/domain';
import { BookingRepository } from './booking.repository';
import { BookingNotFoundError, VersionConflictError } from './errors';

@Injectable()
export class BookingService {
  constructor(private readonly bookings: BookingRepository) {}

  async list(owner: string): Promise<Booking[]> {
    const all = await this.bookings.listFor(owner);
    return [...all].sort((a, b) => a.flight.departsAt.localeCompare(b.flight.departsAt));
  }

  async get(owner: string, id: string): Promise<Booking> {
    const booking = await this.bookings.findFor(owner, id);
    if (!booking) throw new BookingNotFoundError(id);
    return booking;
  }

  async updatePreferences(
    owner: string,
    id: string,
    expectedVersion: number,
    patch: PreferencesPatch,
  ): Promise<Booking> {
    const current = await this.get(owner, id);
    if (current.version !== expectedVersion) throw new VersionConflictError(current);

    const next: Booking = {
      ...current,
      version: current.version + 1,
      preferences: applyPatch(current.preferences, patch),
    };
    // A concurrent writer between the read and the write loses; report the winner's state.
    if (!(await this.bookings.replace(owner, next, expectedVersion))) {
      throw new VersionConflictError(await this.get(owner, id));
    }
    return next;
  }
}
