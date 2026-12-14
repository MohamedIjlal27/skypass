import { DatabaseSync } from 'node:sqlite';
import type { Booking } from '@skypass/domain';
import { type SqlDb, SqlTripStore } from './sql-trip-store';

/** Runs the production SQL against a real SQLite engine. */
function nodeDb(): SqlDb {
  const db = new DatabaseSync(':memory:');
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params = []) => void db.prepare(sql).run(...params),
    query: async <T extends Record<string, unknown>>(
      sql: string,
      params: (string | number)[] = [],
    ) => db.prepare(sql).all(...params) as T[],
  };
}

const booking = (id: string, departsAt: string, version = 1): Booking =>
  ({
    id,
    version,
    flight: { departsAt },
    preferences: { meal: 'standard', wheelchairAssistance: false },
  }) as Booking;

describe('SqlTripStore', () => {
  let store: SqlTripStore;
  beforeEach(() => {
    store = new SqlTripStore(nodeDb());
  });

  it('returns bookings soonest first and upserts by id', async () => {
    await store.put(booking('later', '2027-05-01T00:00:00Z'));
    await store.put(booking('sooner', '2027-04-01T00:00:00Z'));
    await store.put(booking('later', '2027-05-01T00:00:00Z', 2));

    const all = await store.bookings();
    expect(all.map((b) => [b.id, b.version])).toEqual([
      ['sooner', 1],
      ['later', 2],
    ]);
  });

  it('replaceAll removes bookings the server no longer lists', async () => {
    await store.put(booking('a', '2027-04-01T00:00:00Z'));
    await store.put(booking('b', '2027-05-01T00:00:00Z'));
    await store.replaceAll([booking('b', '2027-05-01T00:00:00Z', 4)]);
    expect((await store.bookings()).map((b) => b.id)).toEqual(['b']);
    await store.replaceAll([]);
    expect(await store.bookings()).toEqual([]);
  });

  it('keeps queued edits in order and round-trips their JSON', async () => {
    const base = { meal: 'standard', wheelchairAssistance: false } as const;
    await store.enqueue({ bookingId: 'a', patch: { meal: 'halal' }, base });
    await store.enqueue({ bookingId: 'a', patch: { wheelchairAssistance: true }, base });
    await store.updatePending(1, { attempts: 2 });

    const queue = await store.pending();
    expect(queue.map((e) => [e.id, e.patch, e.attempts])).toEqual([
      [1, { meal: 'halal' }, 2],
      [2, { wheelchairAssistance: true }, 0],
    ]);
    await store.removePending(1);
    expect((await store.pending()).map((e) => e.id)).toEqual([2]);
  });

  it('clear erases bookings and the queue', async () => {
    await store.put(booking('a', '2027-04-01T00:00:00Z'));
    await store.enqueue({
      bookingId: 'a',
      patch: { meal: 'vegan' },
      base: { meal: 'standard', wheelchairAssistance: false },
    });
    await store.clear();
    expect(await store.bookings()).toEqual([]);
    expect(await store.pending()).toEqual([]);
  });
});
