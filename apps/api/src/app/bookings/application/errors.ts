import type { Booking } from '@skypass/domain';

export class BookingNotFoundError extends Error {}

export class VersionConflictError extends Error {
  constructor(readonly current: Booking) {
    super('Booking changed since the supplied version');
  }
}
