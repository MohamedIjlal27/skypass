import {
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IsString, Matches } from 'class-validator';
import { RequireScopes } from '../../auth/auth.decorators';
import type { AuthenticatedRequest } from '../../auth/jwt-auth.guard';
import { BookingNotFoundError, VersionConflictError } from '../../bookings/application/errors';
import { toBookingDto } from '../../bookings/presentation/booking.mapper';
import { parseVersion } from '../../http/if-match';
import { LANGUAGES, type Language } from '../application/advisor';
import { OptionNotOfferedError, RecoveryService } from '../application/recovery.service';

export class RebookBody {
  @IsString()
  @Matches(/^[A-Z0-9]{2,3} [0-9]{1,4}$/)
  flightNumber!: string;
}

@Controller('bookings/:id')
export class RecoveryController {
  constructor(private readonly recovery: RecoveryService) {}

  @Get('recovery')
  @RequireScopes('trips:read')
  async plan(
    @Req() { principal }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('lang', new ParseEnumPipe(LANGUAGES, { optional: true })) language?: Language,
  ) {
    return this.mapErrors(() => this.recovery.plan(principal.subject, id, language));
  }

  @Post('rebook')
  @HttpCode(200)
  @RequireScopes('trips:write')
  async rebook(
    @Req() { principal }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() { flightNumber }: RebookBody,
  ) {
    const version = parseVersion(ifMatch);
    const booking = await this.mapErrors(() =>
      this.recovery.rebook(principal.subject, id, flightNumber, version),
    );
    return toBookingDto(booking);
  }

  private async mapErrors<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof BookingNotFoundError) throw new NotFoundException();
      if (error instanceof VersionConflictError)
        throw new ConflictException({ current: toBookingDto(error.current) });
      if (error instanceof OptionNotOfferedError) {
        throw new UnprocessableEntityException('That flight is not one of the offered options');
      }
      throw error;
    }
  }
}
