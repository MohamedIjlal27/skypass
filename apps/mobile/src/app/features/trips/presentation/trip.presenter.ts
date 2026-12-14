import type { Booking, FlightEvent, Preferences } from '@skypass/domain';
import type { I18n } from '../../../core/i18n/i18n.service';
import type { MessageKey } from '../../../core/i18n/messages.en';
import type { SyncNotice } from '../application/sync-engine';
import { presentStatus } from './flight-status.presenter';

export const flightLabel = (i18n: I18n, { flight }: Booking): string =>
  i18n.t('trips.flightLabel', {
    number: flight.number,
    from: flight.origin.city,
    to: flight.destination.city,
  });

const FIELD_KEYS: Record<keyof Preferences, MessageKey> = {
  meal: 'pref.meal',
  wheelchairAssistance: 'pref.wheelchairAssistance',
};

export function describeNotice(i18n: I18n, notice: SyncNotice): string {
  if (notice.kind === 'rejected') return i18n.t('sync.rejected');
  return i18n.t('sync.overridden', {
    fields: notice.fields.map((f) => i18n.t(FIELD_KEYS[f])).join(' · '),
  });
}

export function describeAlert(i18n: I18n, event: FlightEvent): string {
  return i18n.t('alert.line', {
    flight: event.flightNumber,
    status: i18n.t(presentStatus(event.status).label),
    gate: event.gate ? i18n.t('alert.gate', { gate: event.gate }) : '',
    time: i18n.formatTime(event.departsAt),
  });
}
