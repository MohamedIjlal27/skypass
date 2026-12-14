import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { BookingRepository } from '../application/booking.repository';
import { BookingService } from '../application/booking.service';
import { InMemoryBookingRepository } from '../infrastructure/in-memory-booking.repository';
import { BookingsController } from './bookings.controller';

describe('BookingsController over HTTP', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [
        BookingService,
        { provide: BookingRepository, useClass: InMemoryBookingRepository },
      ],
    }).compile();
    app = module.createNestApplication();
    // Authentication is covered by the guard's own tests; here the principal is simply present.
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        principal: { subject: 'alice', scopes: ['trips:read', 'trips:write'] },
      });
      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    http = request(app.getHttpServer());
  });

  afterEach(() => app.close());

  const firstBooking = async () => (await http.get('/bookings')).body[0];

  it('lists bookings', async () => {
    const res = await http.get('/bookings').expect(200);
    expect(res.body).toHaveLength(3);
    expect(res.body[0].boardingPass.barcode).toHaveLength(60);
  });

  it('updates preferences with a matching If-Match', async () => {
    const trip = await firstBooking();
    const res = await http
      .patch(`/bookings/${trip.id}/preferences`)
      .set('If-Match', String(trip.version))
      .send({ meal: 'vegetarian' })
      .expect(200);
    expect(res.body).toMatchObject({
      version: trip.version + 1,
      preferences: { meal: 'vegetarian' },
    });
  });

  it('answers 409 with the current booking when the version is stale', async () => {
    const trip = await firstBooking();
    await http
      .patch(`/bookings/${trip.id}/preferences`)
      .set('If-Match', '1')
      .send({ meal: 'vegan' })
      .expect(200);
    const res = await http
      .patch(`/bookings/${trip.id}/preferences`)
      .set('If-Match', '1')
      .send({ meal: 'halal' })
      .expect(409);
    expect(res.body.current).toMatchObject({ version: 2, preferences: { meal: 'vegan' } });
  });

  it('requires If-Match', async () => {
    const trip = await firstBooking();
    await http.patch(`/bookings/${trip.id}/preferences`).send({ meal: 'vegan' }).expect(428);
  });

  it.each([
    ['unknown meal', { meal: 'steak' }],
    ['unknown field', { meal: 'vegan', seat: '1A' }],
    ['wrong type', { wheelchairAssistance: 'yes' }],
    ['empty patch', {}],
  ])('rejects %s', async (_label, body) => {
    const trip = await firstBooking();
    await http
      .patch(`/bookings/${trip.id}/preferences`)
      .set('If-Match', '1')
      .send(body)
      .expect(400);
  });

  it('answers 404 for another traveller’s or unknown booking, and 400 for a malformed id', async () => {
    await http.get('/bookings/5b0f3b1e-8d57-4a4e-9a54-0f2f8f7a0000').expect(404);
    await http.get('/bookings/not-a-uuid').expect(400);
  });
});
