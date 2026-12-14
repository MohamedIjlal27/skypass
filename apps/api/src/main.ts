import { startTelemetry } from './telemetry/telemetry';

// Must run before the modules it instruments are loaded.
const stopTelemetry = startTelemetry();

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';
import { configureApp, settingsFromEnv } from './configure-app';

async function bootstrap() {
  // bodyParser is off so configureApp can install the size-limited one.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app, settingsFromEnv(process.env));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  Logger.log(`API listening on :${port}/api`);
  process.once('SIGTERM', () => void stopTelemetry());
}

void bootstrap();
