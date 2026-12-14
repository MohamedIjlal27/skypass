import { type KeyLike, SignJWT, exportSPKI, generateKeyPair } from 'jose';
import { InvalidTokenError, JwtVerifier } from './jwt-verifier';

const ISSUER = 'http://idp.test/realms/skypass';
const AUDIENCE = 'skypass-api';

describe('JwtVerifier', () => {
  let privateKey: KeyLike;
  let verifier: JwtVerifier;

  const sign = (
    claims: Record<string, unknown> = {},
    opts: { iss?: string; aud?: string; exp?: string } = {},
  ) =>
    new SignJWT({ scope: 'openid trips:read', preferred_username: 'amira', ...claims })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject('user-1')
      .setIssuer(opts.iss ?? ISSUER)
      .setAudience(opts.aud ?? AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? '5m')
      .sign(privateKey);

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    privateKey = pair.privateKey;
    verifier = new JwtVerifier(pair.publicKey, ISSUER, AUDIENCE);
  });

  it('maps a valid token to a principal', async () => {
    await expect(verifier.verify(await sign())).resolves.toEqual({
      subject: 'user-1',
      username: 'amira',
      scopes: ['openid', 'trips:read'],
    });
  });

  it.each([
    ['wrong issuer', () => sign({}, { iss: 'http://evil.test' })],
    ['wrong audience', () => sign({}, { aud: 'another-api' })],
    ['expired', () => sign({}, { exp: '-1m' })],
  ])('rejects a token with %s', async (_label, make) => {
    await expect(verifier.verify(await make())).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it('rejects an unsigned token', async () => {
    const header = Buffer.from('{"alg":"none"}').toString('base64url');
    const body = Buffer.from(JSON.stringify({ sub: 'x', iss: ISSUER, aud: AUDIENCE })).toString(
      'base64url',
    );
    await expect(verifier.verify(`${header}.${body}.`)).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it('rejects an HS256 token signed with the public key as the secret', async () => {
    const pair = await generateKeyPair('RS256');
    const publicPem = await exportSPKI(pair.publicKey);
    const forged = await new SignJWT({ scope: 'trips:read' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('attacker')
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(publicPem));
    const strict = new JwtVerifier(pair.publicKey, ISSUER, AUDIENCE);
    await expect(strict.verify(forged)).rejects.toBeInstanceOf(InvalidTokenError);
  });
});
