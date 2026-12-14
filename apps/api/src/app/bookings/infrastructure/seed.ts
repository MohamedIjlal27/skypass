import { createHash } from 'node:crypto';
import type { Booking, Flight } from '@skypass/domain';
import { issueBoardingPass } from './boarding-pass';

const HOUR = 3_600_000;
const LOCATOR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Stable per traveller and flight, so a restarted demo server hands back the same ids and locators. */
const digest = (owner: string, flight: number): Buffer =>
  createHash('sha256').update(`${owner}:${flight}`).digest();

const toUuid = (bytes: Buffer): string => {
  const hex = bytes.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const locator = (bytes: Buffer): string =>
  Array.from(
    bytes.subarray(16, 22),
    (byte) => LOCATOR_ALPHABET[byte % LOCATOR_ALPHABET.length],
  ).join('');

interface Template {
  inHours: number;
  durationHours: number;
  number: number;
  origin: [string, string];
  destination: [string, string];
  status: Booking['flight']['status'];
  seat: string;
  cabin: Booking['cabin'];
  gate?: string;
  delayMinutes?: number;
  /** Flights on sale that nobody holds yet; they are what rebooking moves travellers onto. */
  unbooked?: boolean;
}

const TEMPLATES: Template[] = [
  {
    inHours: 3,
    durationHours: 1.5,
    number: 204,
    origin: ['SHJ', 'Sharjah'],
    destination: ['MCT', 'Muscat'],
    status: 'delayed',
    delayMinutes: 45,
    seat: '12A',
    cabin: 'economy',
    gate: 'B7',
  },
  {
    inHours: 72,
    durationHours: 4,
    number: 118,
    origin: ['MCT', 'Muscat'],
    destination: ['IST', 'Istanbul'],
    status: 'scheduled',
    seat: '4C',
    cabin: 'business',
  },
  {
    inHours: 336,
    durationHours: 7,
    number: 77,
    origin: ['IST', 'Istanbul'],
    destination: ['LHR', 'London'],
    status: 'scheduled',
    seat: '23F',
    cabin: 'premium',
  },
  {
    inHours: 5,
    durationHours: 1.5,
    number: 206,
    origin: ['SHJ', 'Sharjah'],
    destination: ['MCT', 'Muscat'],
    status: 'scheduled',
    seat: '14C',
    cabin: 'economy',
    gate: 'B3',
    unbooked: true,
  },
  {
    inHours: 26,
    durationHours: 1.5,
    number: 208,
    origin: ['SHJ', 'Sharjah'],
    destination: ['MCT', 'Muscat'],
    status: 'scheduled',
    seat: '14C',
    cabin: 'economy',
    unbooked: true,
  },
];

/** The airline's schedule, dated relative to `now`. Shared by every traveller, so live updates reach all of them. */
export function seedFlights(now = Date.now()): Flight[] {
  return TEMPLATES.map((t) => {
    const scheduled = new Date(now + t.inHours * HOUR);
    const departs = new Date(scheduled.getTime() + (t.delayMinutes ?? 0) * 60_000);
    return {
      number: `AUR ${t.number}`,
      origin: { code: t.origin[0], city: t.origin[1] },
      destination: { code: t.destination[0], city: t.destination[1] },
      scheduledDepartsAt: scheduled.toISOString(),
      departsAt: departs.toISOString(),
      arrivesAt: new Date(departs.getTime() + t.durationHours * HOUR).toISOString(),
      status: t.status,
      terminal: '1',
      gate: t.gate,
    };
  });
}

/** Demo inventory: every traveller holds one booking on each flight that is not left open for sale. */
export function seedBookings(owner: string, flights: Flight[]): Booking[] {
  return TEMPLATES.flatMap((t, templateIndex) =>
    t.unbooked ? [] : [{ t, flight: flights[templateIndex] }],
  ).map(({ t, flight }, index) => {
    const hash = digest(owner, t.number);
    const reference = locator(hash);
    const passenger = { firstName: 'Amira', lastName: 'Haddad' };
    return {
      id: toUuid(hash),
      reference,
      version: 1,
      passenger,
      cabin: t.cabin,
      seat: t.seat,
      flight,
      preferences: { meal: 'standard', wheelchairAssistance: false },
      boardingPass: issueBoardingPass({
        passenger,
        reference,
        flight,
        cabin: t.cabin,
        seat: t.seat,
        sequence: 7 + index,
      }),
    };
  });
}
