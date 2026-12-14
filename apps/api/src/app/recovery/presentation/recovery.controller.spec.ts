import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { BookingRepository } from '../../bookings/application/booking.repository';
import { InMemoryBookingRepository } from '../../bookings/infrastructure/in-memory-booking.repository';
import { RecoveryAdvisor } from '../application/advisor';
import { RecoveryService } from '../application/recovery.service';
import { RulesAdvisor } from '../application/rules-advisor';
import { RecoveryController } from './recovery.controller';

describe('RecoveryController over HTTP', () => {
  let app: INestApplication;
  let repository: InMemoryBookingRepository;
  let http: ReturnType<typeof request>;
  let bookingId: string;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [RecoveryController],
      providers: [
        RecoveryService,
        { provide: BookingRepository, useClass: InMemoryBookingRepository },
        { provide: RecoveryAdvisor, useClass: RulesAdvisor },
      ],
    }).compile();
    app = module.createNestApplication();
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
    repository = module.get(BookingRepository);
    http = request(app.getHttpServer());
    const trips = await repository.listFor('alice');
    bookingId = trips.find((b) => b.flight.number === 'AUR 204')!.id;
  });

  afterEach(() => app.close());

  const cancel = async () => {
    const flight = (await repository.findFlight('AUR 204'))!;
    await repository.saveFlight({ ...flight, status: 'cancelled', revision: 1 });
  };

  it('explains a delay that needs no action', async () => {
    const res = await http.get(`/bookings/${bookingId}/recovery`).expect(200);
    expect(res.body.options).toEqual([]);
    expect(res.body.explanation.source).toBe('rules');
    expect(res.body.explanation.text).toContain('45 minutes');
  });

  it('offers rebooking, a voucher and a refund after a cancellation', async () => {
    await cancel();
    const res = await http.get(`/bookings/${bookingId}/recovery`).expect(200);
    expect(res.body.options.map((o: { kind: string }) => o.kind)).toEqual(
      expect.arrayContaining(['rebook', 'meal-voucher', 'refund']),
    );
    expect(res.body.explanation.text).toContain('move to AUR 206');
  });

  it('explains in Arabic when asked, and rejects unknown languages', async () => {
    await cancel();
    const res = await http.get(`/bookings/${bookingId}/recovery?lang=ar`).expect(200);
    expect(res.body.explanation.text).toContain('ملغاة');
    expect(res.body.explanation.text).toContain('AUR 206');
    await http.get(`/bookings/${bookingId}/recovery?lang=fr`).expect(400);
  });

  it('rebooks onto an offered flight, issuing a new boarding pass', async () => {
    await cancel();
    const before = (await repository.findFor('alice', bookingId))!;
    const res = await http
      .post(`/bookings/${bookingId}/rebook`)
      .set('If-Match', String(before.version))
      .send({ flightNumber: 'AUR 206' })
      .expect(200);
    expect(res.body).toMatchObject({ version: before.version + 1, flight: { number: 'AUR 206' } });
    expect(res.body.boardingPass.barcode).not.toBe(before.boardingPass.barcode);
    expect(res.body.boardingPass.barcode).toContain('0206');
  });

  it('refuses a flight the rules did not offer', async () => {
    await cancel();
    await http
      .post(`/bookings/${bookingId}/rebook`)
      .set('If-Match', '1')
      .send({ flightNumber: 'AUR 118' })
      .expect(422);
  });

  it('refuses to rebook a flight that is only slightly delayed', async () => {
    await http
      .post(`/bookings/${bookingId}/rebook`)
      .set('If-Match', '1')
      .send({ flightNumber: 'AUR 206' })
      .expect(422);
  });

  it('answers 409 when the booking changed, and 428 without If-Match', async () => {
    await cancel();
    const res = await http
      .post(`/bookings/${bookingId}/rebook`)
      .set('If-Match', '7')
      .send({ flightNumber: 'AUR 206' })
      .expect(409);
    expect(res.body.current.id).toBe(bookingId);
    await http.post(`/bookings/${bookingId}/rebook`).send({ flightNumber: 'AUR 206' }).expect(428);
  });

  it('answers 404 for someone else’s booking', async () => {
    await http.get('/bookings/5b0f3b1e-8d57-4a4e-9a54-0f2f8f7a0000/recovery').expect(404);
  });
});
