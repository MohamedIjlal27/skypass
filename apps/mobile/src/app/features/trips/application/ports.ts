import type { Signal } from '@angular/core';
import type {
  Booking,
  FlightEvent,
  Preferences,
  PreferencesPatch,
  RecoveryPlan,
} from '@skypass/domain';

/** A preference edit made on this device that the server has not acknowledged yet. */
export interface PendingEdit {
  id: number;
  bookingId: string;
  patch: PreferencesPatch;
  /** The preferences the user was looking at when they edited; the common ancestor for merging. */
  base: Preferences;
  attempts: number;
}

export abstract class TripStore {
  abstract bookings(): Promise<Booking[]>;
  abstract booking(id: string): Promise<Booking | undefined>;
  /** Replaces what is known about each given booking, and removes bookings the server no longer returns. */
  abstract replaceAll(bookings: Booking[]): Promise<void>;
  abstract put(booking: Booking): Promise<void>;
  abstract pending(): Promise<PendingEdit[]>;
  abstract enqueue(edit: Omit<PendingEdit, 'id' | 'attempts'>): Promise<void>;
  abstract updatePending(
    id: number,
    changes: Partial<Pick<PendingEdit, 'patch' | 'base' | 'attempts'>>,
  ): Promise<void>;
  abstract removePending(id: number): Promise<void>;
  abstract clear(): Promise<void>;
}

export type PatchResult =
  | { kind: 'ok'; booking: Booking }
  | { kind: 'conflict'; current: Booking }
  /** The server will never accept this edit (booking gone, value invalid). */
  | { kind: 'rejected' };

/** The server could not be reached or is unwell; the work should be retried later. */
export class Unreachable extends Error {}

export interface RecoveryAdvice extends RecoveryPlan {
  explanation: { text: string; source: 'rules' | 'ai' };
}

export abstract class TripsGateway {
  abstract fetchAll(): Promise<Booking[]>;
  abstract recovery(id: string, language: 'en' | 'ar'): Promise<RecoveryAdvice>;
  abstract rebook(id: string, version: number, flightNumber: string): Promise<PatchResult>;
  abstract patchPreferences(
    id: string,
    version: number,
    patch: PreferencesPatch,
  ): Promise<PatchResult>;
}

export abstract class Connectivity {
  abstract readonly online: Signal<boolean>;
}

/** Makes the screen as bright as it goes while a boarding pass is shown; returns how to undo it. */
export abstract class ScreenBoost {
  abstract boost(): Promise<() => Promise<void>>;
}

/** Live flight updates from the server. Ends (or throws) when the connection drops. */
export abstract class FlightStream {
  abstract open(signal: AbortSignal): AsyncIterable<FlightEvent>;
}
