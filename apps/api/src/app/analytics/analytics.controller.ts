import { Body, Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AnalyticsBatchDto } from './analytics.dto';

/**
 * Self-hosted sink: events are counted in the server log pipeline, never forwarded to a third party.
 * It is unauthenticated on purpose, since consented analytics must work before sign-in; the strict schema
 * and a tight rate limit are the abuse controls.
 */
@Controller('analytics')
export class AnalyticsController {
  private readonly log = new Logger('Analytics');

  @Post('events')
  @HttpCode(204)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  ingest(@Body() { events }: AnalyticsBatchDto): void {
    for (const event of events) this.log.log(JSON.stringify(event));
  }
}
