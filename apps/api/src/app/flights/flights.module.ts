import { Module, type Provider } from '@nestjs/common';
import Redis from 'ioredis';
import { BookingsModule } from '../bookings/bookings.module';
import { FlightStatusService } from './application/flight-status.service';
import { FlightEventBus, FlightOpsQueue } from './application/ports';
import { BullFlightOpsQueue } from './infrastructure/bullmq-ops-queue';
import { InlineFlightOpsQueue } from './infrastructure/inline-ops-queue';
import { InMemoryFlightEventBus } from './infrastructure/in-memory-event-bus';
import { RedisFlightEventBus } from './infrastructure/redis-event-bus';
import { FlightsController } from './presentation/flights.controller';

const redisUrl = () => process.env['REDIS_URL'];

/** With REDIS_URL the API scales out (pub/sub fan-out + durable queue); without it everything runs in-process. */
const providers: Provider[] = [
  FlightStatusService,
  {
    provide: FlightEventBus,
    useFactory: () => {
      const url = redisUrl();
      return url
        ? new RedisFlightEventBus(new Redis(url), new Redis(url))
        : new InMemoryFlightEventBus();
    },
  },
  {
    provide: FlightOpsQueue,
    inject: [FlightStatusService],
    useFactory: (service: FlightStatusService) => {
      const url = redisUrl();
      if (!url) return new InlineFlightOpsQueue(service);
      const { hostname, port, password, username } = new URL(url);
      return new BullFlightOpsQueue(
        {
          host: hostname,
          port: Number(port || 6379),
          username: username || undefined,
          password: password || undefined,
        },
        service,
      );
    },
  },
];

@Module({ imports: [BookingsModule], controllers: [FlightsController], providers })
export class FlightsModule {}
