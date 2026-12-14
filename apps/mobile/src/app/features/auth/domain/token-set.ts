export interface UserProfile {
  subject: string;
  username?: string;
}

export interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  /** Epoch milliseconds. */
  expiresAt: number;
  user?: UserProfile;
}

/** Refresh slightly early so a request never leaves with a token that expires in flight. */
export const REFRESH_SKEW_MS = 30_000;

export const isFresh = (tokens: TokenSet, now: number): boolean =>
  tokens.expiresAt - REFRESH_SKEW_MS > now;
