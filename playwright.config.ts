import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4200', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { executablePath: process.env['CHROMIUM_PATH'] || undefined },
      },
    },
  ],
  // The real API and the real built web app; only the identity provider is the stand-in.
  webServer: [
    {
      command: 'node tools/mock-idp/server.cjs',
      url: 'http://localhost:8080/realms/skypass/.well-known/openid-configuration',
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: 'node dist/apps/api/main.js',
      url: 'http://localhost:3000/api/health',
      env: {
        AUTH_ISSUER: 'http://localhost:8080/realms/skypass',
        CORS_ORIGINS: 'http://localhost:4200',
        PORT: '3000',
      },
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: 'npx nx serve mobile --port=4200',
      url: 'http://localhost:4200',
      timeout: 180_000,
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
