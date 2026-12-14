export interface BcbpInput {
  passenger: { firstName: string; lastName: string };
  /** Booking record locator, up to 7 characters. */
  reference: string;
  origin: string;
  destination: string;
  /** Operating carrier designator, 2 or 3 letters. */
  carrier: string;
  flightNumber: number;
  /** Departure date; only the UTC day of year is encoded. */
  departsOn: Date;
  /** IATA compartment code, e.g. Y economy, W premium economy, C business. */
  compartment: 'Y' | 'W' | 'C';
  /** Row and letter, e.g. "12A". */
  seat: string;
  sequence: number;
}

const pad = (value: string, length: number) => value.padEnd(length, ' ').slice(0, length);
const zero = (value: number, length: number) => String(value).padStart(length, '0');

const dayOfYear = (date: Date): number =>
  Math.floor(
    (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) -
      Date.UTC(date.getUTCFullYear(), 0, 0)) /
      86_400_000,
  );

function seatField(seat: string): string {
  const match = /^(\d{1,3})([A-Z])$/.exec(seat);
  if (!match) throw new Error(`Invalid seat: ${seat}`);
  return `${zero(Number(match[1]), 3)}${match[2]}`;
}

function airport(code: string): string {
  if (!/^[A-Z]{3}$/.test(code)) throw new Error(`Invalid airport code: ${code}`);
  return code;
}

/**
 * Mandatory section of an IATA Resolution 792 boarding pass for a single leg, 60 characters.
 * This is the data a gate scanner reads; it carries no signature, which real issuers add in the
 * security section.
 */
export function buildBcbp(input: BcbpInput): string {
  if (!/^[A-Z0-9]{2,3}$/.test(input.carrier)) throw new Error(`Invalid carrier: ${input.carrier}`);
  if (!/^[A-Z0-9]{1,7}$/.test(input.reference))
    throw new Error(`Invalid reference: ${input.reference}`);

  const name = `${input.passenger.lastName}/${input.passenger.firstName}`
    .toUpperCase()
    .replace(/[^A-Z/]/g, '');

  const fields = [
    'M', // format code
    '1', // number of legs
    pad(name, 20),
    'E', // electronic ticket
    pad(input.reference, 7),
    airport(input.origin),
    airport(input.destination),
    pad(input.carrier, 3),
    `${zero(input.flightNumber, 4)} `,
    zero(dayOfYear(input.departsOn), 3),
    input.compartment,
    seatField(input.seat),
    `${zero(input.sequence, 4)} `,
    '1', // passenger status: checked in
    '00', // length of the conditional section that follows
  ];
  return fields.join('');
}
