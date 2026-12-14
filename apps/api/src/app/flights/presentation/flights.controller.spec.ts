import type { AddressInfo } from 'node:net';
import { get } from 'node:http';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { BookingRepository } from '../../bookings/application/booking.repository';
import { InMemoryBookingRepository } from '../../bookings/infrastructure/in-memory-booking.repository';
import { FlightStatusService } from '../application/flight-status.service';
import { FlightEventBus, FlightOpsQueue } from '../application/ports';
import { InMemoryFlightEventBus } from '../infrastructure/in-memory-event-bus';
import { InlineFlightOpsQueue } from '../infrastructure/inline-ops-queue';
import { FlightsController } from './flights.controller';

describe('FlightsController', () => {
  let app: INestApplication;
  let repository: InMemoryBookingRepository;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [FlightsController],
      providers: [
        FlightStatusService,
        { provide: BookingRepository, useClass: InMemoryBookingRepository },
        { provide: FlightEventBus, useClass: InMemoryFlightEventBus },
        { provide: FlightOpsQueue, useClass: InlineFlightOpsQueue },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, { principal: { subject: 'alice', scopes: ['trips:read', 'ops:write'] } });
      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    await app.listen(0);
    repository = module.get(BookingRepository);
  });

  afterEach(() => app.close());

  it('accepts an operations change and applies it', async () => {
    await request(app.getHttpServer())
      .post('/ops/flights/AUR%20204/status')
      .send({ status: 'delayed', gate: 'D4' })
      .expect(202);
    expect(await repository.findFlight('AUR 204')).toMatchObject({
      status: 'delayed',
      gate: 'D4',
      revision: 1,
    });
  });

  it.each([
    ['unknown flight', 'AUR%20999', { status: 'delayed' }, 404],
    ['malformed flight number', 'nope', { status: 'delayed' }, 400],
    ['empty change', 'AUR%20204', {}, 400],
    ['bad status', 'AUR%20204', { status: 'exploded' }, 400],
    ['unknown field', 'AUR%20204', { status: 'delayed', seats: 0 }, 400],
    ['bad date', 'AUR%20204', { departsAt: 'tomorrow' }, 400],
  ])('rejects %s', async (_label, number, body, code) => {
    await request(app.getHttpServer())
      .post(`/ops/flights/${number}/status`)
      .send(body)
      .expect(code);
  });

  it('streams a change to a connected traveller as a server-sent event', async () => {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const chunk = await new Promise<string>((resolve, reject) => {
      const req = get(
        { port, path: '/flights/events', headers: { accept: 'text/event-stream' } },
        (res) => {
          expect(res.headers['content-type']).toContain('text/event-stream');
          res.setEncoding('utf8');
          res.on('data', (data: string) => {
            if (data.includes('flight-status')) {
              req.destroy();
              resolve(data);
            }
          });
        },
      );
      req.on('error', (error) => (req.destroyed ? undefined : reject(error)));
      // Give the stream a moment to subscribe before the change is announced.
      setTimeout(() => {
        void request(app.getHttpServer())
          .post('/ops/flights/AUR%20118/status')
          .send({ status: 'boarding' })
          .end(() => undefined);
      }, 150);
    });

    expect(chunk).toContain('event: flight-status');
    expect(chunk).toContain('id: AUR 118:1');
    expect(chunk).toContain('"status":"boarding"');
  });
});
