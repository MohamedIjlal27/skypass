import type { CapacitorConfig } from '@capacitor/cli';

// SKYPASS_DEV=1 lets the dev build talk to the plain-HTTP Keycloak and API on localhost.
// Release builds never set it, so cleartext and mixed content stay off.
const dev = process.env['SKYPASS_DEV'] === '1';

const config: CapacitorConfig = {
  appId: 'dev.skypass.app',
  appName: 'SkyPass',
  webDir: '../../dist/apps/mobile/browser',
  server: { androidScheme: 'https', cleartext: dev },
  android: { allowMixedContent: dev },
};

export default config;
