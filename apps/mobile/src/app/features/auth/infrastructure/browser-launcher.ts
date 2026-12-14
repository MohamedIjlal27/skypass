import { Injectable } from '@angular/core';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

/** Seam over the system browser so the OIDC client can be tested without Capacitor. */
export abstract class BrowserLauncher {
  abstract readonly isNative: boolean;
  abstract open(url: string): Promise<void>;
  abstract close(): Promise<void>;
}

@Injectable()
export class CapacitorBrowserLauncher extends BrowserLauncher {
  readonly isNative = Capacitor.isNativePlatform();

  async open(url: string): Promise<void> {
    if (this.isNative) await Browser.open({ url });
    else window.location.assign(url);
  }

  async close(): Promise<void> {
    // Android has no programmatic close for Custom Tabs; the redirect already brings the app forward.
    if (this.isNative) await Browser.close().catch(() => undefined);
  }
}
