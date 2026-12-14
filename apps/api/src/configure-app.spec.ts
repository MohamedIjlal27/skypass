import { Controller, Get, type INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from './configure-app';

@Controller('echo')
class EchoController {
  @Get()
  get() {
    return { ok: true };
  }

  @Post()
  post() {
    return { ok: true };
  }
}

describe('configureApp', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({ controllers: [EchoController] }).compile();
    app = module.createNestApplication({ bodyParser: false });
    configureApp(app, { corsOrigins: ['https://app.example'], trustProxy: 0 });
    await app.init();
  });

  afterEach(() => app.close());

  it('sends restrictive security headers and hides the framework', async () => {
    const res = await request(app.getHttpServer()).get('/api/echo').expect(200);
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rejects an oversized body before any handler sees it', async () => {
    await request(app.getHttpServer())
      .post('/api/echo')
      .send({ filler: 'x'.repeat(20_000) })
      .expect(413);
  });

  it('allows only listed origins', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/echo')
      .set('Origin', 'https://app.example');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example');
    const denied = await request(app.getHttpServer())
      .get('/api/echo')
      .set('Origin', 'https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers preflight only for the methods and headers the app uses', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/echo')
      .set('Origin', 'https://app.example')
      .set('Access-Control-Request-Method', 'DELETE');
    expect(res.headers['access-control-allow-methods']).toBe('GET,PATCH,POST');
    expect(res.headers['access-control-allow-headers']).toBe('Authorization,Content-Type,If-Match');
  });
});
