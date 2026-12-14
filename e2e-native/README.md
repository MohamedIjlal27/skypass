# Native end-to-end (Appium + WebdriverIO)

Drives the real Android build for what a browser cannot reach: biometric prompt, secure storage, airplane mode.

```bash
npm i -D webdriverio @wdio/cli appium appium-uiautomator2-driver
npx nx build mobile && npx cap sync android && (cd apps/mobile/android && ./gradlew assembleDebug)
npx appium &            # needs a running emulator
npx wdio run e2e-native/wdio.conf.ts
```

**Never run by the author or in CI**: it needs an emulator and Appium drivers, which were not available. Treat the
specs as a starting point, not as evidence.
