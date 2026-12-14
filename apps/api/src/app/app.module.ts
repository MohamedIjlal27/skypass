import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { MeController } from './auth/me.controller';
import { HealthController } from './health/health.controller';

@Module({ imports: [AuthModule], controllers: [HealthController, MeController] })
export class AppModule {}
