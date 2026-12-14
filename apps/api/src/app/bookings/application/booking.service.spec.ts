import { InMemoryBookingRepository } from '../infrastructure/in-memory-booking.repository';
import { BookingService } from './booking.service';
import { BookingNotFoundError, VersionConflictError } from './errors';

describe('BookingService', () => {
  let service: BookingService;

  beforeEach(() => {
    service = new BookingService(new InMemoryBookingRepository());
  });

  it('lists a traveller’s trips soonest first', async () => {
    const trips = await service.list('alice');
    expect(trips).toHaveLength(3);
    const times = trips.map((t) => t.flight.departsAt);
    expect(times).toEqual([...times].sort());
  });

  it('keeps travellers’ bookings apart', async () => {
    const [mine] = await service.list('alice');
    await expect(service.get('bob', mine.id)).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it('applies a patch and bumps the version', async () => {
    const [trip] = await service.list('alice');
    const updated = await service.updatePreferences('alice', trip.id, trip.version, {
      meal: 'halal',
    });
    expect(updated.version).toBe(trip.version + 1);
    expect(updated.preferences).toEqual({ meal: 'halal', wheelchairAssistance: false });
    expect((await service.get('alice', trip.id)).preferences.meal).toBe('halal');
  });

  it('rejects a stale version and hands back the current booking', async () => {
    const [trip] = await service.list('alice');
    await service.updatePreferences('alice', trip.id, trip.version, { meal: 'vegan' });
    const attempt = service.updatePreferences('alice', trip.id, trip.version, { meal: 'halal' });
    await expect(attempt).rejects.toBeInstanceOf(VersionConflictError);
    await expect(attempt).rejects.toMatchObject({
      current: { version: 2, preferences: { meal: 'vegan' } },
    });
  });

  it('serialises two writers holding the same version: one wins, one conflicts', async () => {
    const [trip] = await service.list('alice');
    const results = await Promise.allSettled([
      service.updatePreferences('alice', trip.id, trip.version, { meal: 'vegan' }),
      service.updatePreferences('alice', trip.id, trip.version, { meal: 'halal' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
});
