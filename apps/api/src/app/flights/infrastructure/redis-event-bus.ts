import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { type FlightEvent, isFlightEvent } from '@skypass/domain';
import type Redis from 'ioredis';
import { type Observable, Subject } from 'rxjs';
import { FlightEventBus } from '../application/ports';

export const FLIGHT_EVENTS_CHANNEL = 'skypass:flight-events';

/**
 * Redis pub/sub bus. A subscribed Redis connection cannot publish, so two connections are used.
 * Pub/sub is fire-and-forget: an instance that is down misses events, which clients cover by re-fetching on reconnect.
 */
export class RedisFlightEventBus extends FlightEventBus implements OnModuleDestroy {
  private readonly log = new Logger(RedisFlightEventBus.name);
  private readonly subject = new Subject<FlightEvent>();

  constructor(
    private readonly publisher: Redis,
    private readonly subscriber: Redis,
  ) {
    super();
    this.subscriber.on('message', (_channel, message) => this.receive(message));
    void this.subscriber.subscribe(FLIGHT_EVENTS_CHANNEL);
  }

  async publish(event: FlightEvent): Promise<void> {
    await this.publisher.publish(FLIGHT_EVENTS_CHANNEL, JSON.stringify(event));
  }

  events(): Observable<FlightEvent> {
    return this.subject.asObservable();
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }

  private receive(message: string): void {
    try {
      const parsed: unknown = JSON.parse(message);
      if (isFlightEvent(parsed)) this.subject.next(parsed);
      else this.log.warn('Dropped a malformed flight event');
    } catch {
      this.log.warn('Dropped an unparseable flight event');
    }
  }
}
