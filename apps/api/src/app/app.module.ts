import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { MeController } from './auth/me.controller';
import { BookingsModule } from './bookings/bookings.module';
import { FlightsModule } from './flights/flights.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [AuthModule, BookingsModule, FlightsModule],
  controllers: [HealthController, MeController],
})
export class AppModule {}
