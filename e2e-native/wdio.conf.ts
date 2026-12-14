export const config = {
  runner: 'local',
  specs: ['./specs/**/*.ts'],
  port: 4723,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:app': 'apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk',
    },
  ],
  framework: 'mocha',
  mochaOpts: { timeout: 60_000 },
};
