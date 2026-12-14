import { inject, Injectable } from '@angular/core';
import { AUTH_CONFIG, AuthError, OidcClient } from '../application/ports';
import type { TokenSet } from '../domain/token-set';
import { BrowserLauncher } from './browser-launcher';
import { decodeClaims } from './jwt-claims';
import { createPkce, randomToken } from './pkce';

interface Discovery {
  authorization_endpoint: string;
  token_endpoint: string;
  revocation_endpoint?: string;
  end_session_endpoint?: string;
}

interface PendingSignIn {
  state: string;
  nonce: string;
  verifier: string;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
}

// sessionStorage, not localStorage: the verifier is single-use and must not outlive the tab/session.
const PENDING_KEY = 'skypass.oidc.pending';

@Injectable()
export class HttpOidcClient extends OidcClient {
  private readonly config = inject(AUTH_CONFIG);
  private readonly launcher = inject(BrowserLauncher);
  private discovery?: Promise<Discovery>;

  private get redirectUri(): string {
    return this.launcher.isNative
      ? this.config.nativeRedirectUri
      : `${window.location.origin}/auth/callback`;
  }

  async beginSignIn(): Promise<void> {
    const { authorization_endpoint } = await this.discover();
    const { verifier, challenge } = await createPkce();
    const pending: PendingSignIn = { state: randomToken(24), nonce: randomToken(24), verifier };
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));

    const url = new URL(authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      redirect_uri: this.redirectUri,
      scope: this.config.scope,
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();
    await this.launcher.open(url.toString());
  }

  async completeSignIn(callbackUrl: string): Promise<TokenSet> {
    const pending = this.takePending();
    if (!pending) throw new AuthError('invalid-response', 'No sign-in in progress');

    const params = new URL(callbackUrl).searchParams;
    await this.launcher.close();
    const error = params.get('error');
    if (error)
      throw new AuthError(error === 'access_denied' ? 'cancelled' : 'provider-error', error);
    // Checked before the code is used: a mismatch means the redirect was not ours.
    if (params.get('state') !== pending.state) throw new AuthError('state-mismatch');
    const code = params.get('code');
    if (!code) throw new AuthError('invalid-response', 'No authorisation code');

    const response = await this.requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri,
      client_id: this.config.clientId,
      code_verifier: pending.verifier,
    });
    return this.toTokenSet(response, pending.nonce);
  }

  async refresh(refreshToken: string): Promise<TokenSet> {
    const response = await this.requestTokens({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: this.config.clientId,
    });
    return this.toTokenSet(response);
  }

  async signOut(tokens: TokenSet): Promise<void> {
    const { revocation_endpoint, end_session_endpoint } = await this.discover();
    if (revocation_endpoint && tokens.refreshToken) {
      await fetch(revocation_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          token: tokens.refreshToken,
          token_type_hint: 'refresh_token',
          client_id: this.config.clientId,
        }),
      }).catch(() => undefined);
    }
    if (end_session_endpoint) {
      const url = new URL(end_session_endpoint);
      url.search = new URLSearchParams({
        client_id: this.config.clientId,
        post_logout_redirect_uri: this.launcher.isNative
          ? this.config.nativeSignedOutUri
          : `${window.location.origin}/sign-in`,
        ...(tokens.idToken ? { id_token_hint: tokens.idToken } : {}),
      }).toString();
      await this.launcher.open(url.toString());
    }
  }

  private discover(): Promise<Discovery> {
    this.discovery ??= fetch(`${this.config.issuer}/.well-known/openid-configuration`)
      .then((response) => {
        if (!response.ok)
          throw new AuthError('provider-error', `Discovery failed (${response.status})`);
        return response.json() as Promise<Discovery>;
      })
      .catch((error: unknown) => {
        this.discovery = undefined;
        throw error instanceof AuthError ? error : new AuthError('network');
      });
    return this.discovery;
  }

  private async requestTokens(form: Record<string, string>): Promise<TokenResponse> {
    const { token_endpoint } = await this.discover();
    let response: Response;
    try {
      response = await fetch(token_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(form),
      });
    } catch {
      throw new AuthError('network');
    }
    const body = (await response.json().catch(() => ({}))) as TokenResponse;
    if (!response.ok) {
      throw new AuthError(
        body.error === 'invalid_grant' ? 'session-expired' : 'provider-error',
        body.error,
      );
    }
    return body;
  }

  private toTokenSet(response: TokenResponse, expectedNonce?: string): TokenSet {
    if (!response.access_token || typeof response.expires_in !== 'number') {
      throw new AuthError('invalid-response', 'Token response is incomplete');
    }
    const tokens: TokenSet = {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      idToken: response.id_token,
      expiresAt: Date.now() + response.expires_in * 1000,
    };
    if (expectedNonce !== undefined) {
      if (!response.id_token) throw new AuthError('invalid-response', 'No ID token');
      tokens.user = this.validateIdToken(response.id_token, expectedNonce);
    }
    return tokens;
  }

  private validateIdToken(idToken: string, nonce: string): NonNullable<TokenSet['user']> {
    const claims = decodeClaims(idToken);
    const audience = ([] as unknown[]).concat(claims['aud']);
    const valid =
      claims['iss'] === this.config.issuer &&
      audience.includes(this.config.clientId) &&
      claims['nonce'] === nonce &&
      typeof claims['exp'] === 'number' &&
      claims['exp'] * 1000 > Date.now() &&
      typeof claims['sub'] === 'string';
    if (!valid) throw new AuthError('invalid-response', 'ID token failed validation');
    return {
      subject: claims['sub'] as string,
      username:
        typeof claims['preferred_username'] === 'string' ? claims['preferred_username'] : undefined,
    };
  }

  private takePending(): PendingSignIn | undefined {
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingSignIn) : undefined;
  }
}
