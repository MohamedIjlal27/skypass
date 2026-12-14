import { Injectable } from '@nestjs/common';
import { type FlightChange, type FlightEvent, definedOnly } from '@skypass/domain';
import { BookingRepository } from '../../bookings/application/booking.repository';
import { FlightEventBus } from './ports';

export class UnknownFlightError extends Error {}

@Injectable()
export class FlightStatusService {
  constructor(
    private readonly repository: BookingRepository,
    private readonly bus: FlightEventBus,
  ) {}

  async exists(flightNumber: string): Promise<boolean> {
    return (await this.repository.findFlight(flightNumber)) !== undefined;
  }

  /**
   * Applies a change and announces the resulting snapshot. Callers must run this serially per flight
   * (the queue does) because the revision is read, incremented and written without a lock.
   */
  async apply(flightNumber: string, change: FlightChange, now = new Date()): Promise<FlightEvent> {
    const flight = await this.repository.findFlight(flightNumber);
    if (!flight) throw new UnknownFlightError(flightNumber);

    const next = { ...flight, ...definedOnly(change), revision: (flight.revision ?? 0) + 1 };
    await this.repository.saveFlight(next);

    const event: FlightEvent = {
      flightNumber,
      revision: next.revision,
      at: now.toISOString(),
      status: next.status,
      terminal: next.terminal,
      gate: next.gate,
      departsAt: next.departsAt,
      arrivesAt: next.arrivesAt,
    };
    await this.bus.publish(event);
    return event;
  }
}
