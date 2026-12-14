import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  type MessageEvent,
  NotFoundException,
  Param,
  Post,
  Req,
  Sse,
} from '@nestjs/common';
import { definedOnly } from '@skypass/domain';
import { interval, map, merge, type Observable, switchMap, filter, from } from 'rxjs';
import { RequireScopes } from '../../auth/auth.decorators';
import type { AuthenticatedRequest } from '../../auth/jwt-auth.guard';
import { BookingRepository } from '../../bookings/application/booking.repository';
import { FlightStatusService } from '../application/flight-status.service';
import { FlightEventBus, FlightOpsQueue } from '../application/ports';
import { FLIGHT_NUMBER, FlightChangeBody } from './flights.dto';

/** Keeps idle connections open through proxies and lets clients notice a dead one. */
const HEARTBEAT_MS = 25_000;

@Controller()
export class FlightsController {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly bus: FlightEventBus,
    private readonly queue: FlightOpsQueue,
    private readonly status: FlightStatusService,
  ) {}

  @Sse('flights/events')
  @RequireScopes('trips:read')
  stream(@Req() { principal }: AuthenticatedRequest): Observable<MessageEvent> {
    // The set of flights is read once per connection; a new booking appears on the next reconnect.
    const mine = from(this.bookings.listFor(principal.subject)).pipe(
      map((bookings) => new Set(bookings.map((booking) => booking.flight.number))),
    );
    const events = mine.pipe(
      switchMap((numbers) =>
        this.bus.events().pipe(filter((event) => numbers.has(event.flightNumber))),
      ),
      map((event): MessageEvent => ({
        type: 'flight-status',
        id: `${event.flightNumber}:${event.revision}`,
        data: event,
      })),
    );
    const heartbeat = interval(HEARTBEAT_MS).pipe(
      map((): MessageEvent => ({ type: 'ping', data: {} })),
    );
    return merge(events, heartbeat);
  }

  @Post('ops/flights/:flightNumber/status')
  @HttpCode(202)
  @RequireScopes('ops:write')
  async report(
    @Param('flightNumber') flightNumber: string,
    @Body() body: FlightChangeBody,
  ): Promise<void> {
    if (!FLIGHT_NUMBER.test(flightNumber)) throw new BadRequestException('Invalid flight number');
    const change = definedOnly(body);
    if (Object.keys(change).length === 0) throw new BadRequestException('No change supplied');
    if (!(await this.status.exists(flightNumber))) throw new NotFoundException();
    await this.queue.enqueue(flightNumber, change);
  }
}
