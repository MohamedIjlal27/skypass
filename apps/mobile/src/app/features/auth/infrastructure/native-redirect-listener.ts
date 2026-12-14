import { inject, Injectable } from '@angular/core';
import { App } from '@capacitor/app';
import { AuthStore } from '../application/auth.store';
import { AUTH_CONFIG } from '../application/ports';
import { BrowserLauncher } from './browser-launcher';

/** Routes the custom-scheme redirects the OS hands to the app after the system browser finishes. */
@Injectable()
export class NativeRedirectListener {
  private readonly auth = inject(AuthStore);
  private readonly config = inject(AUTH_CONFIG);
  private readonly launcher = inject(BrowserLauncher);

  start(): void {
    if (!this.launcher.isNative) return;
    void App.addListener('appUrlOpen', ({ url }) => {
      if (url.startsWith(this.config.nativeSignedOutUri)) void this.launcher.close();
      else if (url.startsWith(this.config.nativeRedirectUri)) void this.auth.handleRedirect(url);
    });
  }
}
