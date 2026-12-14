export interface AuthConfig {
  issuer: string;
  audience: string;
  jwksUri: string;
}

export function loadAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const issuer = env['AUTH_ISSUER'];
  if (!issuer) {
    throw new Error('AUTH_ISSUER is required (e.g. http://localhost:8080/realms/skypass)');
  }
  return {
    issuer,
    audience: env['AUTH_AUDIENCE'] ?? 'skypass-api',
    jwksUri: env['AUTH_JWKS_URI'] ?? `${issuer}/protocol/openid-connect/certs`,
  };
}
