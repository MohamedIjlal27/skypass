import { mergePreferences, type Preferences } from '@skypass/domain';
import { type PendingEdit, type TripsGateway, type TripStore, Unreachable } from './ports';

export interface SyncNotice {
  bookingId: string;
  kind: 'overridden' | 'rejected';
  /** Only for 'overridden': the fields where someone else's value was kept. */
  fields: (keyof Preferences)[];
}

export interface SyncOutcome {
  /** False when the server was unreachable and edits are still waiting. */
  complete: boolean;
  notices: SyncNotice[];
  /** Failed rounds of the oldest waiting edit; drives backoff. */
  attempts: number;
}

/** A merge that keeps losing races is stopped rather than looped forever. */
const MAX_MERGE_ROUNDS = 3;

/**
 * Pushes queued edits in the order they were made, then pulls the server's view. Edits are applied
 * strictly one at a time: a later edit to the same booking is built on the earlier one.
 */
export class SyncEngine {
  constructor(
    private readonly store: TripStore,
    private readonly gateway: TripsGateway,
  ) {}

  async run(): Promise<SyncOutcome> {
    const notices: SyncNotice[] = [];
    const queue = await this.store.pending();
    try {
      for (const edit of queue) await this.push(edit, notices);
      await this.store.replaceAll(await this.gateway.fetchAll());
      return { complete: true, notices, attempts: 0 };
    } catch (error) {
      if (!(error instanceof Unreachable)) throw error;
      const [next] = await this.store.pending();
      if (next) await this.store.updatePending(next.id, { attempts: next.attempts + 1 });
      return { complete: false, notices, attempts: (next?.attempts ?? 0) + 1 };
    }
  }

  private async push(first: PendingEdit, notices: SyncNotice[]): Promise<void> {
    let edit = first;
    for (let round = 0; round < MAX_MERGE_ROUNDS; round += 1) {
      const booking = await this.store.booking(edit.bookingId);
      if (!booking) return this.store.removePending(edit.id);

      const result = await this.gateway.patchPreferences(
        edit.bookingId,
        booking.version,
        edit.patch,
      );
      if (result.kind === 'ok') {
        await this.store.put(result.booking);
        return this.store.removePending(edit.id);
      }
      if (result.kind === 'rejected') {
        notices.push({ bookingId: edit.bookingId, kind: 'rejected', fields: [] });
        return this.store.removePending(edit.id);
      }

      await this.store.put(result.current);
      const { merged, overridden } = mergePreferences(
        edit.base,
        edit.patch,
        result.current.preferences,
      );
      if (overridden.length > 0) {
        notices.push({ bookingId: edit.bookingId, kind: 'overridden', fields: overridden });
      }
      if (Object.keys(merged).length === 0) return this.store.removePending(edit.id);

      edit = { ...edit, patch: merged, base: result.current.preferences };
      await this.store.updatePending(edit.id, { patch: merged, base: edit.base });
    }
    throw new Unreachable('Merge kept conflicting');
  }
}
