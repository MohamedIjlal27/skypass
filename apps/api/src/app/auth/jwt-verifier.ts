import { jwtVerify, type JWTVerifyGetKey, type KeyLike } from 'jose';
import type { Principal } from './principal';

export class InvalidTokenError extends Error {}

export class JwtVerifier {
  constructor(
    private readonly key: KeyLike | Uint8Array | JWTVerifyGetKey,
    private readonly issuer: string,
    private readonly audience: string,
  ) {}

  async verify(token: string): Promise<Principal> {
    try {
      const { payload } = await jwtVerify(token, this.key as JWTVerifyGetKey, {
        issuer: this.issuer,
        audience: this.audience,
        // Pinning the algorithm stops alg=none and HS256-with-public-key confusion attacks.
        algorithms: ['RS256'],
        clockTolerance: 5,
      });
      if (!payload.sub) throw new InvalidTokenError('Token has no subject');
      return {
        subject: payload.sub,
        username:
          typeof payload['preferred_username'] === 'string'
            ? payload['preferred_username']
            : undefined,
        scopes:
          typeof payload['scope'] === 'string' ? payload['scope'].split(' ').filter(Boolean) : [],
      };
    } catch (error) {
      if (error instanceof InvalidTokenError) throw error;
      throw new InvalidTokenError(error instanceof Error ? error.message : 'Invalid token');
    }
  }
}
