import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../../configure-app';
import { AnalyticsController } from './analytics.controller';

const event = {
  name: 'trip_opened',
  installId: '4f51c5ed-f91a-40d9-a362-6954e99cc4a9',
  at: '2027-03-01T10:00:00Z',
  language: 'ar',
  platform: 'ios',
};

describe('POST /analytics/events', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
      controllers: [AnalyticsController],
    }).compile();
    app = module.createNestApplication({ bodyParser: false });
    configureApp(app, { corsOrigins: [], trustProxy: 0 });
    await app.init();
  });

  afterEach(() => app.close());

  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post('/api/analytics/events')
      .send(body as object);

  it('accepts allow-listed events', async () => {
    await post({ events: [event] }).expect(204);
  });

  it('rejects event names that are not on the list', async () => {
    await post({ events: [{ ...event, name: 'viewed_booking_ABC123' }] }).expect(400);
  });

  it('rejects any extra property, so personal data has nowhere to go', async () => {
    await post({ events: [{ ...event, email: 'a@b.c' }] }).expect(400);
  });

  it('rejects empty and oversized batches', async () => {
    await post({ events: [] }).expect(400);
    await post({ events: Array.from({ length: 51 }, () => event) }).expect(400);
  });
});
