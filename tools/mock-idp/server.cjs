// Stand-in for Keycloak in e2e runs: real RS256 signatures, enforced PKCE, same endpoints and claims.
// Not a security component: it signs anything it is asked to and must never run outside tests.
const http = require('http');
const crypto = require('crypto');
const { SignJWT, generateKeyPair, exportJWK } = require('jose');
const ISS = 'http://localhost:8080/realms/skypass';
const codes = new Map();
const refresh = new Set();
(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const sign = (claims, ttl) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(ISS)
      .setSubject('user-1')
      .setIssuedAt()
      .setExpirationTime(ttl)
      .sign(privateKey);
  const send = (res, code, body, headers = {}) => {
    res.writeHead(code, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Content-Type': 'application/json',
      ...headers,
    });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  http
    .createServer(async (req, res) => {
      const u = new URL(req.url, ISS);
      const p = u.pathname.replace('/realms/skypass', '');
      if (req.method === 'OPTIONS') return send(res, 204);
      if (p === '/.well-known/openid-configuration')
        return send(res, 200, {
          authorization_endpoint: ISS + '/protocol/openid-connect/auth',
          token_endpoint: ISS + '/protocol/openid-connect/token',
          revocation_endpoint: ISS + '/protocol/openid-connect/revoke',
          end_session_endpoint: ISS + '/protocol/openid-connect/logout',
        });
      if (p === '/protocol/openid-connect/certs') return send(res, 200, { keys: [jwk] });
      if (p === '/protocol/openid-connect/auth') {
        const q = u.searchParams;
        if (q.get('code_challenge_method') !== 'S256')
          return send(res, 400, { error: 'pkce required' });
        const code = crypto.randomUUID();
        codes.set(code, {
          challenge: q.get('code_challenge'),
          nonce: q.get('nonce'),
          redirect: q.get('redirect_uri'),
        });
        return send(res, 302, undefined, {
          Location: `${q.get('redirect_uri')}?code=${code}&state=${q.get('state')}`,
        });
      }
      if (p === '/protocol/openid-connect/token') {
        let raw = '';
        for await (const c of req) raw += c;
        const f = new URLSearchParams(raw);
        const mint = async (nonce) => {
          const rt = crypto.randomUUID();
          refresh.add(rt);
          return {
            access_token: await sign(
              {
                aud: 'skypass-api',
                scope: 'openid trips:read trips:write offline_access',
                preferred_username: 'amira',
              },
              '5m',
            ),
            id_token: nonce
              ? await sign({ aud: 'skypass-mobile', nonce, preferred_username: 'amira' }, '5m')
              : undefined,
            refresh_token: rt,
            expires_in: 300,
          };
        };
        if (f.get('grant_type') === 'authorization_code') {
          const c = codes.get(f.get('code'));
          codes.delete(f.get('code'));
          const ok =
            c &&
            crypto
              .createHash('sha256')
              .update(f.get('code_verifier') || '')
              .digest('base64url') === c.challenge;
          return ok
            ? send(res, 200, await mint(c.nonce))
            : send(res, 400, { error: 'invalid_grant' });
        }
        if (f.get('grant_type') === 'client_credentials')
          return send(res, 200, {
            access_token: await sign({ aud: 'skypass-api', scope: 'ops:write' }, '5m'),
            expires_in: 300,
          });
        if (f.get('grant_type') === 'refresh_token')
          return refresh.has(f.get('refresh_token'))
            ? send(res, 200, await mint())
            : send(res, 400, { error: 'invalid_grant' });
      }
      if (p === '/protocol/openid-connect/revoke') {
        let raw = '';
        for await (const c of req) raw += c;
        refresh.delete(new URLSearchParams(raw).get('token'));
        return send(res, 200);
      }
      if (p === '/protocol/openid-connect/logout')
        return send(res, 302, undefined, {
          Location: u.searchParams.get('post_logout_redirect_uri'),
        });
      send(res, 404, {});
    })
    .listen(8080, () => console.log('mock idp on 8080'));
})();
