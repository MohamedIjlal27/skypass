import type { BadgeTone } from '@skypass/design-system';
import type { FlightStatus } from '@skypass/domain';
import { assertNever } from '@skypass/shared-utils';

export interface StatusView {
  tone: BadgeTone;
  label: string;
}

export function presentStatus(status: FlightStatus): StatusView {
  switch (status) {
    case 'scheduled':
      return { tone: 'neutral', label: 'On time' };
    case 'boarding':
      return { tone: 'success', label: 'Boarding' };
    case 'departed':
      return { tone: 'neutral', label: 'Departed' };
    case 'arrived':
      return { tone: 'success', label: 'Arrived' };
    case 'delayed':
      return { tone: 'warning', label: 'Delayed' };
    case 'cancelled':
      return { tone: 'danger', label: 'Cancelled' };
    default:
      return assertNever(status);
  }
}
