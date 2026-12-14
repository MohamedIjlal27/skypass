import { Injectable } from '@nestjs/common';
import { type FlightEvent } from '@skypass/domain';
import { type Observable, Subject } from 'rxjs';
import { FlightEventBus } from '../application/ports';

/** Single-instance bus for local development and tests. */
@Injectable()
export class InMemoryFlightEventBus extends FlightEventBus {
  private readonly subject = new Subject<FlightEvent>();

  async publish(event: FlightEvent): Promise<void> {
    this.subject.next(event);
  }

  events(): Observable<FlightEvent> {
    return this.subject.asObservable();
  }
}
