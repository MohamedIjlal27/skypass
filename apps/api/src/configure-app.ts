import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { json } from 'express';
import helmet from 'helmet';

export interface AppSettings {
  corsOrigins: string[];
  /** Number of reverse proxies in front of the API, so rate limits see the real client address. */
  trustProxy: number;
}

export const settingsFromEnv = (env: Record<string, string | undefined>): AppSettings => ({
  corsOrigins: (env['CORS_ORIGINS'] ?? '').split(',').filter(Boolean),
  trustProxy: Number(env['TRUST_PROXY'] ?? 0),
});

/** Everything that hardens the HTTP surface, in one place so the tests exercise exactly what production runs. */
export function configureApp(app: INestApplication, settings: AppSettings): void {
  // JSON only, and small: no endpoint takes more than a few fields.
  app.use(json({ limit: '10kb' }));
  // The API serves data, never documents: forbid framing, scripting and resource loading outright.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.getHttpAdapter().getInstance().set('trust proxy', settings.trustProxy);
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // Deny by default: browsers and WebViews on other origins only get through when explicitly listed.
  app.enableCors({
    origin: settings.corsOrigins,
    methods: ['GET', 'PATCH', 'POST'],
    allowedHeaders: ['Authorization', 'Content-Type', 'If-Match'],
    maxAge: 600,
  });
  app.setGlobalPrefix('api');
}
