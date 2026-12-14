import { InjectionToken } from '@angular/core';
import type { ApiClient } from '@skypass/data-access';
import type { TokenSet } from '../domain/token-set';

export interface AuthConfig {
  issuer: string;
  clientId: string;
  apiBaseUrl: string;
  /** Private-use scheme registered with the OS and the identity provider (RFC 8252). */
  nativeRedirectUri: string;
  nativeSignedOutUri: string;
  scope: string;
}

export const AUTH_CONFIG = new InjectionToken<AuthConfig>('AUTH_CONFIG');

/** Typed API client that attaches the current access token to every request. */
export const API_CLIENT = new InjectionToken<ApiClient>('API_CLIENT');

export type AuthErrorCode =
  | 'cancelled'
  | 'state-mismatch'
  | 'invalid-response'
  | 'session-expired'
  | 'network'
  | 'provider-error';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export abstract class OidcClient {
  /** Opens the system browser at the authorisation endpoint; resolves once it is on screen. */
  abstract beginSignIn(): Promise<void>;
  /** Finishes the code flow from the redirect URL the browser handed back. */
  abstract completeSignIn(callbackUrl: string): Promise<TokenSet>;
  abstract refresh(refreshToken: string): Promise<TokenSet>;
  /** Revokes the refresh token and ends the identity provider's browser session. Best effort. */
  abstract signOut(tokens: TokenSet): Promise<void>;
}

export type VaultFailureCode =
  | 'USER_CANCELED'
  | 'BIOMETRY_LOCKOUT'
  | 'BIOMETRY_UNAVAILABLE'
  | 'KEY_INVALIDATED'
  | 'NOT_FOUND'
  | 'FAILED';

export class VaultFailure extends Error {
  constructor(
    readonly code: VaultFailureCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

/** Biometric-gated storage for the refresh token. Implementations must never persist it unprotected. */
export abstract class RefreshTokenVault {
  abstract isAvailable(): Promise<boolean>;
  abstract hasToken(): Promise<boolean>;
  abstract save(token: string): Promise<void>;
  abstract load(reason: string): Promise<string>;
  abstract clear(): Promise<void>;
}

export abstract class DeviceIntegrity {
  abstract isCompromised(): Promise<boolean>;
}
