import { Injectable } from '@nestjs/common';
import type { FlightChange } from '@skypass/domain';
import { FlightStatusService } from '../application/flight-status.service';
import { FlightOpsQueue } from '../application/ports';

/** Without Redis, changes are applied immediately, one after another on a promise chain. */
@Injectable()
export class InlineFlightOpsQueue extends FlightOpsQueue {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly service: FlightStatusService) {
    super();
  }

  async enqueue(flightNumber: string, change: FlightChange): Promise<void> {
    this.tail = this.tail
      .then(() => this.service.apply(flightNumber, change))
      .catch(() => undefined);
    await this.tail;
  }
}
