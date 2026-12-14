import { Controller, Get } from '@nestjs/common';
import type { components } from '@skypass/data-access';

type Health = components['schemas']['Health'];

@Controller('health')
export class HealthController {
  @Get()
  get(): Health {
    return { status: 'ok' };
  }
}
