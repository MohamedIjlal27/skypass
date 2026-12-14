import type { Booking, FlightEvent, MealPreference, Preferences } from '@skypass/domain';
import { presentStatus } from './flight-status.presenter';
import type { SyncNotice } from '../application/sync-engine';

const timeOnly = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const dayAndTime = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatDeparture = (iso: string): string => dayAndTime.format(new Date(iso));
export const formatTime = (iso: string): string => timeOnly.format(new Date(iso));

export const MEAL_LABELS: Record<MealPreference, string> = {
  standard: 'Standard',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  halal: 'Halal',
};

export const flightLabel = ({ flight }: Booking): string =>
  `Flight ${flight.number}, ${flight.origin.city} to ${flight.destination.city}`;

const FIELD_NAMES: Record<keyof Preferences, string> = {
  meal: 'meal choice',
  wheelchairAssistance: 'wheelchair assistance',
};

export function describeNotice(notice: SyncNotice): string {
  if (notice.kind === 'rejected') return 'A change could not be saved and was discarded.';
  const fields = notice.fields.map((field) => FIELD_NAMES[field]).join(' and ');
  return `Your ${fields} was changed elsewhere first, so that newer choice was kept.`;
}

export function describeAlert(event: FlightEvent): string {
  const gate = event.gate ? `, gate ${event.gate}` : '';
  return `${event.flightNumber}: ${presentStatus(event.status).label.toLowerCase()}${gate}, departs ${formatTime(event.departsAt)}.`;
}
