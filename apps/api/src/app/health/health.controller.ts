import { Controller, Get } from '@nestjs/common';
import type { components } from '@skypass/data-access';
import { Public } from '../auth/auth.decorators';

type Health = components['schemas']['Health'];

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  get(): Health {
    return { status: 'ok' };
  }
}
