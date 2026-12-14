import { createHash } from 'node:crypto';
import { buildBcbp, type Booking, type Flight } from '@skypass/domain';

const HOUR = 3_600_000;
const COMPARTMENT: Record<Booking['cabin'], 'Y' | 'W' | 'C'> = {
  economy: 'Y',
  premium: 'W',
  business: 'C',
};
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
}

const TEMPLATES: Template[] = [
  {
    inHours: 3,
    durationHours: 1.5,
    number: 204,
    origin: ['SHJ', 'Sharjah'],
    destination: ['MCT', 'Muscat'],
    status: 'delayed',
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
];

/** The airline's schedule, dated relative to `now`. Shared by every traveller, so live updates reach all of them. */
export function seedFlights(now = Date.now()): Flight[] {
  return TEMPLATES.map((t) => {
    const departs = new Date(now + t.inHours * HOUR);
    return {
      number: `AUR ${t.number}`,
      origin: { code: t.origin[0], city: t.origin[1] },
      destination: { code: t.destination[0], city: t.destination[1] },
      departsAt: departs.toISOString(),
      arrivesAt: new Date(departs.getTime() + t.durationHours * HOUR).toISOString(),
      status: t.status,
      terminal: '1',
      gate: t.gate,
    };
  });
}

/** Demo inventory: every traveller holds one booking on each scheduled flight. */
export function seedBookings(owner: string, flights: Flight[]): Booking[] {
  return TEMPLATES.map((t, index) => {
    const flight = flights[index];
    const departs = new Date(flight.departsAt);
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
      boardingPass: {
        barcode: buildBcbp({
          passenger,
          reference,
          origin: t.origin[0],
          destination: t.destination[0],
          carrier: 'AUR',
          flightNumber: t.number,
          departsOn: departs,
          compartment: COMPARTMENT[t.cabin],
          seat: t.seat,
          sequence: 7 + index,
        }),
        sequence: String(7 + index).padStart(4, '0'),
        boardingAt: new Date(departs.getTime() - 0.75 * HOUR).toISOString(),
      },
    };
  });
}
