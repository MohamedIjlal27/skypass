import type { Booking, Preferences, PreferencesPatch } from '@skypass/domain';
import { type PendingEdit, TripStore } from '../application/ports';

/** The few operations the store needs, so the SQL can be tested against any SQLite. */
export interface SqlDb {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: (string | number)[]): Promise<void>;
  query<T extends Record<string, unknown>>(sql: string, params?: (string | number)[]): Promise<T[]>;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS booking (
    id TEXT PRIMARY KEY,
    departs_at TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pending_edit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id TEXT NOT NULL,
    patch TEXT NOT NULL,
    base TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
  );
`;

export class SqlTripStore extends TripStore {
  private ready: Promise<void> | undefined;

  constructor(private readonly db: SqlDb) {
    super();
  }

  async bookings(): Promise<Booking[]> {
    await this.init();
    const rows = await this.db.query<{ json: string }>(
      'SELECT json FROM booking ORDER BY departs_at',
    );
    return rows.map((row) => JSON.parse(row.json) as Booking);
  }

  async booking(id: string): Promise<Booking | undefined> {
    await this.init();
    const [row] = await this.db.query<{ json: string }>('SELECT json FROM booking WHERE id = ?', [
      id,
    ]);
    return row ? (JSON.parse(row.json) as Booking) : undefined;
  }

  async replaceAll(bookings: Booking[]): Promise<void> {
    await this.init();
    // One statement to drop the vanished, then upserts: a crash between them leaves a superset, never a gap.
    const keep = bookings.map((b) => b.id);
    if (keep.length === 0) await this.db.run('DELETE FROM booking');
    else
      await this.db.run(
        `DELETE FROM booking WHERE id NOT IN (${keep.map(() => '?').join(',')})`,
        keep,
      );
    for (const booking of bookings) await this.put(booking);
  }

  async put(booking: Booking): Promise<void> {
    await this.init();
    await this.db.run(
      `INSERT INTO booking (id, departs_at, json) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET departs_at = excluded.departs_at, json = excluded.json`,
      [booking.id, booking.flight.departsAt, JSON.stringify(booking)],
    );
  }

  async pending(): Promise<PendingEdit[]> {
    await this.init();
    const rows = await this.db.query<{
      id: number;
      booking_id: string;
      patch: string;
      base: string;
      attempts: number;
    }>('SELECT id, booking_id, patch, base, attempts FROM pending_edit ORDER BY id');
    return rows.map((row) => ({
      id: row.id,
      bookingId: row.booking_id,
      patch: JSON.parse(row.patch) as PreferencesPatch,
      base: JSON.parse(row.base) as Preferences,
      attempts: row.attempts,
    }));
  }

  async enqueue(edit: Omit<PendingEdit, 'id' | 'attempts'>): Promise<void> {
    await this.init();
    await this.db.run('INSERT INTO pending_edit (booking_id, patch, base) VALUES (?, ?, ?)', [
      edit.bookingId,
      JSON.stringify(edit.patch),
      JSON.stringify(edit.base),
    ]);
  }

  async updatePending(
    id: number,
    changes: Partial<Pick<PendingEdit, 'patch' | 'base' | 'attempts'>>,
  ): Promise<void> {
    await this.init();
    const [current] = (await this.pending()).filter((edit) => edit.id === id);
    if (!current) return;
    const next = { ...current, ...changes };
    await this.db.run('UPDATE pending_edit SET patch = ?, base = ?, attempts = ? WHERE id = ?', [
      JSON.stringify(next.patch),
      JSON.stringify(next.base),
      next.attempts,
      id,
    ]);
  }

  async removePending(id: number): Promise<void> {
    await this.init();
    await this.db.run('DELETE FROM pending_edit WHERE id = ?', [id]);
  }

  async clear(): Promise<void> {
    await this.init();
    await this.db.exec('DELETE FROM booking; DELETE FROM pending_edit;');
  }

  private init(): Promise<void> {
    this.ready ??= this.db.exec(SCHEMA);
    return this.ready;
  }
}
