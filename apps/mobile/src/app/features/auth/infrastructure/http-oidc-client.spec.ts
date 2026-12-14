import { TestBed } from '@angular/core/testing';
import { AUTH_CONFIG, AuthError, type AuthConfig } from '../application/ports';
import { BrowserLauncher } from './browser-launcher';
import { HttpOidcClient } from './http-oidc-client';

const config: AuthConfig = {
  issuer: 'https://idp.test/realms/skypass',
  clientId: 'skypass-mobile',
  apiBaseUrl: 'https://api.test',
  nativeRedirectUri: 'dev.skypass.app:/callback',
  nativeSignedOutUri: 'dev.skypass.app:/signed-out',
  scope: 'openid offline_access',
};

const discovery = {
  authorization_endpoint: 'https://idp.test/auth',
  token_endpoint: 'https://idp.test/token',
  revocation_endpoint: 'https://idp.test/revoke',
  end_session_endpoint: 'https://idp.test/logout',
};

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (claims: object) => `${b64url({ alg: 'RS256' })}.${b64url(claims)}.sig`;
// jsdom has no Response class, so the client only gets the parts of it that it reads.
const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);

describe('HttpOidcClient', () => {
  const launcher = {
    isNative: true,
    open: jest.fn(async (_url: string) => undefined),
    close: jest.fn(async () => undefined),
  };
  let fetchMock: jest.Mock;
  let client: HttpOidcClient;

  const begin = async () => {
    await client.beginSignIn();
    return new URL(launcher.open.mock.calls[0][0]).searchParams;
  };

  const callback = (params: URLSearchParams, extra: Record<string, string>) =>
    `dev.skypass.app:/callback?${new URLSearchParams({ state: params.get('state') ?? '', ...extra })}`;

  beforeEach(() => {
    sessionStorage.clear();
    launcher.open.mockClear();
    fetchMock = jest.fn(async (url: string) =>
      url.endsWith('openid-configuration') ? json(discovery) : json({}, 404),
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    TestBed.configureTestingModule({
      providers: [
        HttpOidcClient,
        { provide: AUTH_CONFIG, useValue: config },
        { provide: BrowserLauncher, useValue: launcher },
      ],
    });
    client = TestBed.inject(HttpOidcClient);
  });

  it('starts the code flow with PKCE S256, state and nonce', async () => {
    const params = await begin();
    expect(params.get('response_type')).toBe('code');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(params.get('redirect_uri')).toBe(config.nativeRedirectUri);
    expect(params.get('state')).toBeTruthy();
    expect(params.get('nonce')).toBeTruthy();
    expect(params.get('code_verifier')).toBeNull();
  });

  it('exchanges the code with the matching verifier and validates the ID token', async () => {
    const params = await begin();
    const claims = {
      iss: config.issuer,
      aud: config.clientId,
      sub: 'u1',
      preferred_username: 'amira',
      nonce: params.get('nonce'),
      exp: Math.floor(Date.now() / 1000) + 300,
    };
    fetchMock.mockImplementation(async (url: string) =>
      url === discovery.token_endpoint
        ? json({
            access_token: 'at',
            refresh_token: 'rt',
            id_token: idToken(claims),
            expires_in: 300,
          })
        : json(discovery),
    );

    const result = await client.completeSignIn(callback(params, { code: 'abc' }));

    expect(result).toMatchObject({
      accessToken: 'at',
      refreshToken: 'rt',
      user: { subject: 'u1', username: 'amira' },
    });
    const body = new URLSearchParams(
      fetchMock.mock.calls.find(([url]) => url === discovery.token_endpoint)?.[1].body,
    );
    expect(body.get('code')).toBe('abc');
    expect(body.get('code_verifier')).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    expect(launcher.close).toHaveBeenCalled();
  });

  it('rejects a redirect whose state does not match, before touching the token endpoint', async () => {
    await begin();
    await expect(
      client.completeSignIn('dev.skypass.app:/callback?code=abc&state=forged'),
    ).rejects.toMatchObject({
      code: 'state-mismatch',
    });
    expect(fetchMock.mock.calls.some(([url]) => url === discovery.token_endpoint)).toBe(false);
  });

  it('refuses a redirect when no sign-in was started', async () => {
    await expect(
      client.completeSignIn('dev.skypass.app:/callback?code=abc&state=s'),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it('uses each pending sign-in only once', async () => {
    const params = await begin();
    await client
      .completeSignIn(callback(params, { error: 'access_denied' }))
      .catch(() => undefined);
    await expect(client.completeSignIn(callback(params, { code: 'abc' }))).rejects.toMatchObject({
      code: 'invalid-response',
    });
  });

  it('maps access_denied to a cancellation', async () => {
    const params = await begin();
    await expect(
      client.completeSignIn(callback(params, { error: 'access_denied' })),
    ).rejects.toMatchObject({
      code: 'cancelled',
    });
  });

  it('rejects an ID token with the wrong nonce', async () => {
    const params = await begin();
    const claims = {
      iss: config.issuer,
      aud: config.clientId,
      sub: 'u1',
      nonce: 'replayed',
      exp: Date.now() / 1000 + 300,
    };
    fetchMock.mockImplementation(async (url: string) =>
      url === discovery.token_endpoint
        ? json({ access_token: 'at', id_token: idToken(claims), expires_in: 300 })
        : json(discovery),
    );
    await expect(client.completeSignIn(callback(params, { code: 'abc' }))).rejects.toMatchObject({
      code: 'invalid-response',
    });
  });

  it('reports invalid_grant on refresh as an ended session', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === discovery.token_endpoint ? json({ error: 'invalid_grant' }, 400) : json(discovery),
    );
    await expect(client.refresh('stale')).rejects.toMatchObject({ code: 'session-expired' });
  });

  it('reports an unreachable token endpoint as a network error', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === discovery.token_endpoint) throw new TypeError('offline');
      return json(discovery);
    });
    await expect(client.refresh('rt')).rejects.toMatchObject({ code: 'network' });
  });

  it('revokes the refresh token and ends the browser session on sign out', async () => {
    await client.signOut({ accessToken: 'at', refreshToken: 'rt', idToken: 'idt', expiresAt: 0 });
    const revoke = fetchMock.mock.calls.find(([url]) => url === discovery.revocation_endpoint);
    expect(new URLSearchParams(revoke?.[1].body).get('token')).toBe('rt');
    const logout = new URL(launcher.open.mock.calls[0][0]);
    expect(logout.origin + logout.pathname).toBe(discovery.end_session_endpoint);
    expect(logout.searchParams.get('id_token_hint')).toBe('idt');
  });
});
