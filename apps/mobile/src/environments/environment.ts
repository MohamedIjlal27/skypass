import type { AuthConfig } from '../app/features/auth/application/ports';

// Local development: Keycloak from docker-compose and the Nest API on the host.
// On an Android emulator run `adb reverse tcp:8080 tcp:8080 tcp:3000` so localhost resolves to the host.
export const environment: AuthConfig = {
  issuer: 'http://localhost:8080/realms/skypass',
  clientId: 'skypass-mobile',
  apiBaseUrl: 'http://localhost:3000/api',
  nativeRedirectUri: 'dev.skypass.app:/callback',
  nativeSignedOutUri: 'dev.skypass.app:/signed-out',
  scope: 'openid offline_access trips:read trips:write',
};
