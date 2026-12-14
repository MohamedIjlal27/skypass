import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.skypass.app',
  appName: 'SkyPass',
  webDir: '../../dist/apps/mobile/browser',
  server: { androidScheme: 'https' },
};

export default config;
