import { firstValueFrom, timeout } from 'rxjs';
import RedisMock from 'ioredis-mock';
import type { FlightEvent } from '@skypass/domain';
import { FLIGHT_EVENTS_CHANNEL, RedisFlightEventBus } from './redis-event-bus';

const event: FlightEvent = {
  flightNumber: 'AUR 204',
  revision: 4,
  at: '2027-03-01T10:00:00.000Z',
  status: 'delayed',
  departsAt: '2027-03-01T14:50:00.000Z',
  arrivesAt: '2027-03-01T16:20:00.000Z',
};

// Two API instances, each with its own pair of connections, sharing one Redis.
const instance = () => new RedisFlightEventBus(new RedisMock() as never, new RedisMock() as never);

describe('RedisFlightEventBus', () => {
  it('delivers an event published by one instance to subscribers on another', async () => {
    const a = instance();
    const b = instance();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const received = firstValueFrom(b.events().pipe(timeout(1_000)));

    await a.publish(event);

    expect(await received).toEqual(event);
    await Promise.all([a.onModuleDestroy(), b.onModuleDestroy()]);
  });

  it('drops malformed messages instead of passing them on', async () => {
    const bus = instance();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const received: FlightEvent[] = [];
    bus.events().subscribe((e) => received.push(e));
    const rogue = new RedisMock();

    await rogue.publish(FLIGHT_EVENTS_CHANNEL, 'not json');
    await rogue.publish(
      FLIGHT_EVENTS_CHANNEL,
      JSON.stringify({ flightNumber: 'AUR 204', status: 'exploded' }),
    );
    await rogue.publish(FLIGHT_EVENTS_CHANNEL, JSON.stringify(event));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(received).toEqual([event]);
    await bus.onModuleDestroy();
  });
});
