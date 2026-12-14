import type { components } from '@skypass/data-access';
import type { Booking } from '@skypass/domain';

export type BookingDto = components['schemas']['Booking'];

/** The domain model is a strict subset of the wire shape today; the annotation keeps it that way. */
export const toBookingDto = (booking: Booking): BookingDto => booking;
