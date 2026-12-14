import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
} from '@nestjs/common';
import { definedOnly } from '@skypass/domain';
import { RequireScopes } from '../../auth/auth.decorators';
import type { AuthenticatedRequest } from '../../auth/jwt-auth.guard';
import { BookingService } from '../application/booking.service';
import { BookingNotFoundError, VersionConflictError } from '../application/errors';
import { type BookingDto, toBookingDto } from './booking.mapper';
import { PreferencesPatchBody } from './bookings.dto';

const PRECONDITION_REQUIRED = 428;

function parseVersion(header: string | undefined): number {
  if (header === undefined)
    throw new HttpException('If-Match header required', PRECONDITION_REQUIRED);
  const match = /^"?(\d+)"?$/.exec(header.trim());
  if (!match) throw new BadRequestException('If-Match must be a booking version');
  return Number(match[1]);
}

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingService) {}

  @Get()
  @RequireScopes('trips:read')
  async list(@Req() { principal }: AuthenticatedRequest): Promise<BookingDto[]> {
    return (await this.bookings.list(principal.subject)).map(toBookingDto);
  }

  @Get(':id')
  @RequireScopes('trips:read')
  async get(
    @Req() { principal }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    return this.orNotFound(async () =>
      toBookingDto(await this.bookings.get(principal.subject, id)),
    );
  }

  @Patch(':id/preferences')
  @RequireScopes('trips:write')
  async updatePreferences(
    @Req() { principal }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() patch: PreferencesPatchBody,
  ): Promise<BookingDto> {
    const version = parseVersion(ifMatch);
    const changes = definedOnly(patch);
    if (Object.keys(changes).length === 0) throw new BadRequestException('No preferences supplied');
    return this.orNotFound(async () => {
      try {
        return toBookingDto(
          await this.bookings.updatePreferences(principal.subject, id, version, changes),
        );
      } catch (error) {
        if (error instanceof VersionConflictError) {
          throw new ConflictException({ current: toBookingDto(error.current) });
        }
        throw error;
      }
    });
  }

  private async orNotFound<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof BookingNotFoundError) throw new NotFoundException();
      throw error;
    }
  }
}
