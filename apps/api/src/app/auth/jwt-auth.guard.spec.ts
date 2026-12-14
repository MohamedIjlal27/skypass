import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { type Reflector } from '@nestjs/core';
import { REQUIRED_SCOPES, IS_PUBLIC } from './auth.decorators';
import { JwtAuthGuard } from './jwt-auth.guard';
import { InvalidTokenError, type JwtVerifier } from './jwt-verifier';

describe('JwtAuthGuard', () => {
  const verify = jest.fn();
  const metadata = new Map<string, unknown>();
  const reflector = {
    getAllAndOverride: (key: string) => metadata.get(key),
  } as unknown as Reflector;
  const guard = new JwtAuthGuard({ verify } as unknown as JwtVerifier, reflector);

  const contextFor = (authorization?: string) => {
    const request: Record<string, unknown> = { headers: { authorization } };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  };

  beforeEach(() => {
    verify.mockReset();
    metadata.clear();
  });

  it('lets @Public routes through without a token', async () => {
    metadata.set(IS_PUBLIC, true);
    await expect(guard.canActivate(contextFor().context)).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects requests without a bearer token', async () => {
    await expect(guard.canActivate(contextFor().context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(guard.canActivate(contextFor('Basic abc').context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('turns verifier failures into 401 without leaking the reason', async () => {
    verify.mockRejectedValue(new InvalidTokenError('"exp" claim timestamp check failed'));
    await expect(guard.canActivate(contextFor('Bearer t').context)).rejects.toThrow(
      'Invalid token',
    );
  });

  it('attaches the principal on success', async () => {
    verify.mockResolvedValue({ subject: 'u1', scopes: ['trips:read'] });
    const { context, request } = contextFor('Bearer t');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request['principal']).toEqual({ subject: 'u1', scopes: ['trips:read'] });
  });

  it('answers 403 when a required scope is missing', async () => {
    verify.mockResolvedValue({ subject: 'u1', scopes: ['openid'] });
    metadata.set(REQUIRED_SCOPES, ['trips:read']);
    await expect(guard.canActivate(contextFor('Bearer t').context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
