import type { FlightStatus } from './flight-status';

export const MEAL_PREFERENCES = ['standard', 'vegetarian', 'vegan', 'halal'] as const;
export type MealPreference = (typeof MEAL_PREFERENCES)[number];

export interface Preferences {
  meal: MealPreference;
  wheelchairAssistance: boolean;
}

export type PreferencesPatch = Partial<Preferences>;

export interface Airport {
  code: string;
  city: string;
}

export interface Flight {
  number: string;
  origin: Airport;
  destination: Airport;
  /** ISO 8601 instants; display formatting belongs to the presentation layer. */
  departsAt: string;
  arrivesAt: string;
  status: FlightStatus;
  terminal?: string;
  gate?: string;
  /** The timetable departure; `departsAt` moves when the flight is delayed, this never does. */
  scheduledDepartsAt?: string;
  /** Increases with every live update; lets duplicates and late arrivals be ignored. */
  revision?: number;
}

export interface BoardingPass {
  /** IATA BCBP string, rendered as the QR code. */
  barcode: string;
  sequence: string;
  boardingAt: string;
}

export interface Booking {
  id: string;
  /** Six-character record locator shown to the traveller. */
  reference: string;
  /** Server-side revision; sent back as If-Match so concurrent edits are detected. */
  version: number;
  passenger: { firstName: string; lastName: string };
  flight: Flight;
  cabin: 'economy' | 'premium' | 'business';
  seat: string;
  preferences: Preferences;
  boardingPass: BoardingPass;
}
