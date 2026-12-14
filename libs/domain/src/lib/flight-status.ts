export const FLIGHT_STATUSES = [
  'scheduled',
  'boarding',
  'departed',
  'arrived',
  'delayed',
  'cancelled',
] as const;

export type FlightStatus = (typeof FLIGHT_STATUSES)[number];

/** Statuses that trigger the disruption flow (notifications, rebooking assistant). */
export const isDisrupted = (status: FlightStatus): boolean =>
  status === 'delayed' || status === 'cancelled';
