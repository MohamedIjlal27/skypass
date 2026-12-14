import { challengeFor, createPkce, randomToken } from './pkce';

describe('pkce', () => {
  it('matches the RFC 7636 appendix B test vector', async () => {
    await expect(challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).resolves.toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('creates a verifier of legal length and alphabet, paired with its challenge', async () => {
    const { verifier, challenge } = await createPkce();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    await expect(challengeFor(verifier)).resolves.toBe(challenge);
  });

  it('never repeats', () => {
    expect(randomToken(16)).not.toBe(randomToken(16));
  });
});
