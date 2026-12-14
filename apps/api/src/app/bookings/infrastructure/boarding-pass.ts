import { buildBcbp, type Booking, type BoardingPass, type Flight } from '@skypass/domain';

const HOUR = 3_600_000;
const COMPARTMENT: Record<Booking['cabin'], 'Y' | 'W' | 'C'> = {
  economy: 'Y',
  premium: 'W',
  business: 'C',
};

export interface PassInput {
  passenger: Booking['passenger'];
  reference: string;
  flight: Flight;
  cabin: Booking['cabin'];
  seat: string;
  sequence: number;
}

/** Issues the boarding pass for a booking on a flight; also used again when a booking is moved. */
export function issueBoardingPass({
  passenger,
  reference,
  flight,
  cabin,
  seat,
  sequence,
}: PassInput): BoardingPass {
  const departs = new Date(flight.departsAt);
  return {
    barcode: buildBcbp({
      passenger,
      reference,
      origin: flight.origin.code,
      destination: flight.destination.code,
      carrier: flight.number.split(' ')[0],
      flightNumber: Number(flight.number.split(' ')[1]),
      departsOn: departs,
      compartment: COMPARTMENT[cabin],
      seat,
      sequence,
    }),
    sequence: String(sequence).padStart(4, '0'),
    boardingAt: new Date(departs.getTime() - 0.75 * HOUR).toISOString(),
  };
}
