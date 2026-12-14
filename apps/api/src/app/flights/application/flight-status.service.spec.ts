import { firstValueFrom, take, toArray } from 'rxjs';
import { InMemoryBookingRepository } from '../../bookings/infrastructure/in-memory-booking.repository';
import { InMemoryFlightEventBus } from '../infrastructure/in-memory-event-bus';
import { FlightStatusService, UnknownFlightError } from './flight-status.service';

function setup() {
  const repository = new InMemoryBookingRepository();
  const bus = new InMemoryFlightEventBus();
  return { repository, bus, service: new FlightStatusService(repository, bus) };
}

describe('FlightStatusService', () => {
  it('applies a change, bumps the revision and publishes the snapshot', async () => {
    const { service, bus, repository } = setup();
    const published = firstValueFrom(bus.events());

    const event = await service.apply('AUR 204', { status: 'cancelled', gate: 'C2' });

    expect(event).toMatchObject({
      flightNumber: 'AUR 204',
      revision: 1,
      status: 'cancelled',
      gate: 'C2',
    });
    expect(await published).toEqual(event);
    expect(await repository.findFlight('AUR 204')).toMatchObject({
      status: 'cancelled',
      revision: 1,
    });
  });

  it('numbers successive changes in order and keeps untouched fields', async () => {
    const { service, bus } = setup();
    const seen = firstValueFrom(bus.events().pipe(take(2), toArray()));

    await service.apply('AUR 204', { status: 'boarding' });
    await service.apply('AUR 204', { gate: 'B9' });

    const [first, second] = await seen;
    expect([first.revision, second.revision]).toEqual([1, 2]);
    expect(second).toMatchObject({ status: 'boarding', gate: 'B9' });
  });

  it('shows the change on every traveller’s booking', async () => {
    const { service, repository } = setup();
    await service.apply('AUR 204', { status: 'delayed', departsAt: '2030-01-01T10:00:00.000Z' });
    for (const owner of ['alice', 'bob']) {
      const trip = (await repository.listFor(owner)).find((b) => b.flight.number === 'AUR 204');
      expect(trip?.flight).toMatchObject({ departsAt: '2030-01-01T10:00:00.000Z', revision: 1 });
    }
  });

  it('rejects an unknown flight', async () => {
    await expect(setup().service.apply('AUR 999', { status: 'delayed' })).rejects.toBeInstanceOf(
      UnknownFlightError,
    );
  });
});
