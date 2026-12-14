import { Controller, Get, Req } from '@nestjs/common';
import type { components } from '@skypass/data-access';
import type { AuthenticatedRequest } from './jwt-auth.guard';

type Me = components['schemas']['Me'];

@Controller('me')
export class MeController {
  @Get()
  get(@Req() request: AuthenticatedRequest): Me {
    const { subject, username, scopes } = request.principal;
    return { subject, username, scopes };
  }
}
