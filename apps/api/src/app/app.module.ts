import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { MeController } from './auth/me.controller';
import { BookingsModule } from './bookings/bookings.module';
import { FlightsModule } from './flights/flights.module';
import { HealthController } from './health/health.controller';
import { RecoveryModule } from './recovery/recovery.module';

@Module({
  imports: [
    // Per client address; the analytics intake sets a tighter limit of its own.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthModule,
    BookingsModule,
    FlightsModule,
    RecoveryModule,
    AnalyticsModule,
  ],
  controllers: [HealthController, MeController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
