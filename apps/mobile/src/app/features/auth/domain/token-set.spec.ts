import { isFresh, REFRESH_SKEW_MS, type TokenSet } from './token-set';

describe('isFresh', () => {
  const tokens = (expiresAt: number): TokenSet => ({ accessToken: 'a', expiresAt });

  it('accepts a token with comfortable lifetime left', () => {
    expect(isFresh(tokens(1_000_000), 0)).toBe(true);
  });

  it('treats a token inside the refresh skew as stale', () => {
    expect(isFresh(tokens(REFRESH_SKEW_MS), 0)).toBe(false);
    expect(isFresh(tokens(REFRESH_SKEW_MS + 1), 0)).toBe(true);
  });

  it('rejects an expired token', () => {
    expect(isFresh(tokens(500), 1_000)).toBe(false);
  });
});
