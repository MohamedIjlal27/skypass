import type { BadgeTone } from '@skypass/design-system';
import type { FlightStatus } from '@skypass/domain';
import { assertNever } from '@skypass/shared-utils';
import type { MessageKey } from '../../../core/i18n/messages.en';

export interface StatusView {
  tone: BadgeTone;
  label: MessageKey;
}

export function presentStatus(status: FlightStatus): StatusView {
  switch (status) {
    case 'scheduled':
      return { tone: 'neutral', label: 'status.scheduled' };
    case 'boarding':
      return { tone: 'success', label: 'status.boarding' };
    case 'departed':
      return { tone: 'neutral', label: 'status.departed' };
    case 'arrived':
      return { tone: 'success', label: 'status.arrived' };
    case 'delayed':
      return { tone: 'warning', label: 'status.delayed' };
    case 'cancelled':
      return { tone: 'danger', label: 'status.cancelled' };
    default:
      return assertNever(status);
  }
}
