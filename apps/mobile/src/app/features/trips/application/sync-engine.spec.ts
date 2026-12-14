import type { Booking, Preferences, PreferencesPatch } from '@skypass/domain';
import { MemoryTripStore } from './memory-trip-store';
import { type PatchResult, TripsGateway, Unreachable } from './ports';
import { SyncEngine } from './sync-engine';

const prefs: Preferences = { meal: 'standard', wheelchairAssistance: false };

const booking = (over: Partial<Booking> = {}): Booking =>
  ({ id: 'b1', version: 1, preferences: prefs, ...over }) as Booking;

class FakeServer extends TripsGateway {
  current = booking();
  down = false;
  calls: { version: number; patch: PreferencesPatch }[] = [];
  reject = false;

  recovery = jest.fn();
  rebook = jest.fn();

  async fetchAll() {
    if (this.down) throw new Unreachable();
    return [this.current];
  }

  async patchPreferences(
    _id: string,
    version: number,
    patch: PreferencesPatch,
  ): Promise<PatchResult> {
    if (this.down) throw new Unreachable();
    this.calls.push({ version, patch });
    if (this.reject) return { kind: 'rejected' };
    if (version !== this.current.version) return { kind: 'conflict', current: this.current };
    this.current = {
      ...this.current,
      version: version + 1,
      preferences: { ...this.current.preferences, ...patch },
    };
    return { kind: 'ok', booking: this.current };
  }
}

async function setup() {
  const store = new MemoryTripStore();
  const server = new FakeServer();
  await store.put(server.current);
  return { store, server, engine: new SyncEngine(store, server) };
}

describe('SyncEngine', () => {
  it('sends a queued edit with the known version and clears it', async () => {
    const { store, server, engine } = await setup();
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'halal' }, base: prefs });

    const outcome = await engine.run();

    expect(outcome).toEqual({ complete: true, notices: [], attempts: 0 });
    expect(server.calls).toEqual([{ version: 1, patch: { meal: 'halal' } }]);
    expect(await store.pending()).toEqual([]);
    expect((await store.booking('b1'))?.preferences.meal).toBe('halal');
  });

  it('keeps the edit and counts the attempt when the server is unreachable', async () => {
    const { store, server, engine } = await setup();
    server.down = true;
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'halal' }, base: prefs });

    expect(await engine.run()).toMatchObject({ complete: false, attempts: 1 });
    expect(await engine.run()).toMatchObject({ complete: false, attempts: 2 });
    expect(await store.pending()).toHaveLength(1);

    server.down = false;
    expect(await engine.run()).toMatchObject({ complete: true });
    expect(await store.pending()).toEqual([]);
  });

  it('applies edits made one after another, in order', async () => {
    const { store, server, engine } = await setup();
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'vegan' }, base: prefs });
    await store.enqueue({
      bookingId: 'b1',
      patch: { wheelchairAssistance: true },
      base: { ...prefs, meal: 'vegan' },
    });

    await engine.run();

    expect(server.current.preferences).toEqual({ meal: 'vegan', wheelchairAssistance: true });
    expect(server.current.version).toBe(3);
  });

  it('merges around a change made elsewhere and retries on the new version', async () => {
    const { store, server, engine } = await setup();
    // Another device changed assistance while this one was offline.
    server.current = booking({ version: 2, preferences: { ...prefs, wheelchairAssistance: true } });
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'halal' }, base: prefs });

    const outcome = await engine.run();

    expect(outcome.notices).toEqual([]);
    expect(server.current.preferences).toEqual({ meal: 'halal', wheelchairAssistance: true });
  });

  it('lets the other device win a same-field conflict and says so', async () => {
    const { store, server, engine } = await setup();
    server.current = booking({ version: 2, preferences: { ...prefs, meal: 'vegetarian' } });
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'halal' }, base: prefs });

    const outcome = await engine.run();

    expect(outcome.notices).toEqual([{ bookingId: 'b1', kind: 'overridden', fields: ['meal'] }]);
    expect(server.current.preferences.meal).toBe('vegetarian');
    expect(await store.pending()).toEqual([]);
  });

  it('drops an edit the server will never accept and reports it', async () => {
    const { store, server, engine } = await setup();
    server.reject = true;
    await store.enqueue({ bookingId: 'b1', patch: { meal: 'halal' }, base: prefs });

    const outcome = await engine.run();

    expect(outcome.notices).toEqual([{ bookingId: 'b1', kind: 'rejected', fields: [] }]);
    expect(await store.pending()).toEqual([]);
  });

  it('pulls the server list after pushing, removing bookings that are gone', async () => {
    const { store, server, engine } = await setup();
    await store.put(booking({ id: 'gone' }));
    await engine.run();
    expect((await store.bookings()).map((b) => b.id)).toEqual([server.current.id]);
  });
});
