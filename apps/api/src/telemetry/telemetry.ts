import { Logger } from '@nestjs/common';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { NestInstrumentation } from '@opentelemetry/instrumentation-nestjs-core';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import * as Sentry from '@sentry/node';

type Env = Record<string, string | undefined>;

const SENSITIVE_HEADERS = ['authorization', 'cookie', 'set-cookie', 'if-match'];

/**
 * Error reports must never carry credentials or traveller data: strip auth headers, bodies, query strings
 * and any user object before an event leaves the process.
 */
export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  const { request, ...withUser } = event;
  const { user, ...rest } = withUser;
  void user; // dropped on purpose
  if (!request) return rest as T;
  const headers = Object.fromEntries(
    Object.entries(request.headers ?? {}).filter(
      ([name]) => !SENSITIVE_HEADERS.includes(name.toLowerCase()),
    ),
  );
  const { url, method } = request;
  return { ...rest, request: { url, method, headers } } as T;
}

/** Starts whatever is configured; with nothing configured it is a no-op, so local runs need no setup. */
export function startTelemetry(env: Env = process.env): () => Promise<void> {
  const log = new Logger('Telemetry');
  const stops: (() => Promise<unknown>)[] = [];

  if (env['SENTRY_DSN']) {
    Sentry.init({
      dsn: env['SENTRY_DSN'],
      environment: env['NODE_ENV'] ?? 'development',
      tracesSampleRate: 0,
      beforeSend: scrubEvent,
    });
    stops.push(() => Sentry.close(2_000));
    log.log('Sentry error reporting enabled');
  }

  if (env['OTEL_EXPORTER_OTLP_ENDPOINT']) {
    const sdk = new NodeSDK({
      resource: resourceFromAttributes({
        [ATTR_SERVICE_NAME]: env['OTEL_SERVICE_NAME'] ?? 'skypass-api',
      }),
      // Endpoint and headers come from the standard OTEL_EXPORTER_OTLP_* variables.
      traceExporter: new OTLPTraceExporter(),
      instrumentations: [
        new HttpInstrumentation(),
        new ExpressInstrumentation(),
        new NestInstrumentation(),
      ],
    });
    sdk.start();
    stops.push(() => sdk.shutdown());
    log.log('OpenTelemetry tracing enabled');
  }

  return async () => void (await Promise.allSettled(stops.map((stop) => stop())));
}
