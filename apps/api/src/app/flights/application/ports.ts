import type { FlightChange, FlightEvent } from '@skypass/domain';
import type { Observable } from 'rxjs';

/** Fan-out of flight events to every API instance, so any instance can serve any traveller's stream. */
export abstract class FlightEventBus {
  abstract publish(event: FlightEvent): Promise<void>;
  abstract events(): Observable<FlightEvent>;
}

/** Operations changes wait here to be applied one at a time, in order, with retries. */
export abstract class FlightOpsQueue {
  abstract enqueue(flightNumber: string, change: FlightChange): Promise<void>;
}
