import {
  type EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { AuthStore } from './application/auth.store';
import {
  AUTH_CONFIG,
  type AuthConfig,
  DeviceIntegrity,
  OidcClient,
  RefreshTokenVault,
} from './application/ports';
import { BrowserLauncher, CapacitorBrowserLauncher } from './infrastructure/browser-launcher';
import { provideApiClient } from './infrastructure/api-client.provider';
import { HttpOidcClient } from './infrastructure/http-oidc-client';
import { NativeRedirectListener } from './infrastructure/native-redirect-listener';
import { PluginDeviceIntegrity } from './infrastructure/plugin-device-integrity';
import { SecureRefreshTokenVault } from './infrastructure/secure-refresh-token-vault';

/** Composition root: the only place that binds application ports to their infrastructure adapters. */
export const provideAuth = (config: AuthConfig): EnvironmentProviders =>
  makeEnvironmentProviders([
    { provide: AUTH_CONFIG, useValue: config },
    { provide: BrowserLauncher, useClass: CapacitorBrowserLauncher },
    { provide: OidcClient, useClass: HttpOidcClient },
    { provide: RefreshTokenVault, useClass: SecureRefreshTokenVault },
    { provide: DeviceIntegrity, useClass: PluginDeviceIntegrity },
    NativeRedirectListener,
    provideApiClient(),
    provideAppInitializer(async () => {
      inject(NativeRedirectListener).start();
      await inject(AuthStore).init();
    }),
  ]);
