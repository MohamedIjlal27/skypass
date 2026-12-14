import { IsIn, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import type { components } from '@skypass/data-access';
import { FLIGHT_STATUSES } from '@skypass/domain';

type Change = components['schemas']['FlightChange'];

export class FlightChangeBody implements Change {
  @IsOptional()
  @IsIn(FLIGHT_STATUSES)
  status?: Change['status'];

  @IsOptional()
  @IsString()
  @MaxLength(8)
  terminal?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  gate?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  departsAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  arrivesAt?: string;
}

export const FLIGHT_NUMBER = /^[A-Z0-9]{2,3} [0-9]{1,4}$/;
export const FlightNumberPattern = Matches(FLIGHT_NUMBER);
