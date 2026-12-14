import { Injectable } from '@nestjs/common';
import { type Booking, planRecovery, type RecoveryPlan } from '@skypass/domain';
import { BookingRepository } from '../../bookings/application/booking.repository';
import { BookingNotFoundError, VersionConflictError } from '../../bookings/application/errors';
import { issueBoardingPass } from '../../bookings/infrastructure/boarding-pass';
import { type Explanation, type Language, RecoveryAdvisor } from './advisor';

export class OptionNotOfferedError extends Error {}

export interface ExplainedPlan extends RecoveryPlan {
  explanation: Explanation;
}

@Injectable()
export class RecoveryService {
  constructor(
    private readonly repository: BookingRepository,
    private readonly advisor: RecoveryAdvisor,
  ) {}

  async plan(
    owner: string,
    bookingId: string,
    language: Language = 'en',
    now = new Date(),
  ): Promise<ExplainedPlan> {
    const booking = await this.booking(owner, bookingId);
    const plan = planRecovery(booking.flight, await this.repository.flights(), now);
    return { ...plan, explanation: await this.advisor.explain(booking.flight, plan, language) };
  }

  /** Rebooking is allowed only onto a flight the rules offer right now, never onto whatever the client names. */
  async rebook(
    owner: string,
    bookingId: string,
    flightNumber: string,
    expectedVersion: number,
    now = new Date(),
  ): Promise<Booking> {
    const booking = await this.booking(owner, bookingId);
    if (booking.version !== expectedVersion) throw new VersionConflictError(booking);

    const plan = planRecovery(booking.flight, await this.repository.flights(), now);
    const offered = plan.options.find(
      (o) => o.kind === 'rebook' && o.flight.number === flightNumber,
    );
    if (offered?.kind !== 'rebook') throw new OptionNotOfferedError(flightNumber);

    const next: Booking = {
      ...booking,
      version: booking.version + 1,
      flight: offered.flight,
      boardingPass: issueBoardingPass({
        passenger: booking.passenger,
        reference: booking.reference,
        flight: offered.flight,
        cabin: booking.cabin,
        seat: booking.seat,
        sequence: Number(booking.boardingPass.sequence),
      }),
    };
    if (!(await this.repository.replace(owner, next, expectedVersion))) {
      throw new VersionConflictError(await this.booking(owner, bookingId));
    }
    return next;
  }

  private async booking(owner: string, id: string): Promise<Booking> {
    const booking = await this.repository.findFor(owner, id);
    if (!booking) throw new BookingNotFoundError(id);
    return booking;
  }
}
