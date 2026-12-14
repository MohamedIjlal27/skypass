import type { AuthConfig } from '../app/features/auth/application/ports';

export const environment: AuthConfig = {
  issuer: 'https://auth.aurora-air.example/realms/skypass',
  clientId: 'skypass-mobile',
  apiBaseUrl: 'https://api.aurora-air.example/api',
  nativeRedirectUri: 'dev.skypass.app:/callback',
  nativeSignedOutUri: 'dev.skypass.app:/signed-out',
  scope: 'openid offline_access trips:read trips:write',
};
