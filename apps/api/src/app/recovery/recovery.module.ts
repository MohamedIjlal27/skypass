import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { RecoveryAdvisor } from './application/advisor';
import { RecoveryService } from './application/recovery.service';
import { RulesAdvisor } from './application/rules-advisor';
import { AnthropicAdvisor } from './infrastructure/anthropic-advisor';
import { RecoveryController } from './presentation/recovery.controller';

/** AI wording is strictly opt-in: with no ANTHROPIC_API_KEY nothing leaves the server and no cost is incurred. */
@Module({
  imports: [BookingsModule],
  controllers: [RecoveryController],
  providers: [
    RecoveryService,
    RulesAdvisor,
    {
      provide: RecoveryAdvisor,
      inject: [RulesAdvisor],
      useFactory: (rules: RulesAdvisor) => {
        const apiKey = process.env['ANTHROPIC_API_KEY'];
        if (!apiKey) return rules;
        return new AnthropicAdvisor(
          { apiKey, model: process.env['ASSISTANT_MODEL'] ?? 'claude-haiku-5-5' },
          rules,
        );
      },
    },
  ],
})
export class RecoveryModule {}
