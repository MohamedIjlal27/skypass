import { BadRequestException, HttpException } from '@nestjs/common';

const PRECONDITION_REQUIRED = 428;

/** Reads the booking version a client says it edited; optimistic concurrency needs it on every write. */
export function parseVersion(header: string | undefined): number {
  if (header === undefined)
    throw new HttpException('If-Match header required', PRECONDITION_REQUIRED);
  const match = /^"?(\d+)"?$/.exec(header.trim());
  if (!match) throw new BadRequestException('If-Match must be a booking version');
  return Number(match[1]);
}
