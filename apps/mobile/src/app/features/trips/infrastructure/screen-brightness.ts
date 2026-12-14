import { Injectable } from '@angular/core';
import { ScreenBrightness } from '@capacitor-community/screen-brightness';
import { ScreenBoost } from '../application/ports';

@Injectable()
export class DeviceScreenBoost extends ScreenBoost {
  async boost(): Promise<() => Promise<void>> {
    try {
      const { brightness } = await ScreenBrightness.getBrightness();
      await ScreenBrightness.setBrightness({ brightness: 1 });
      return () => ScreenBrightness.setBrightness({ brightness }).catch(() => undefined);
    } catch {
      // Not available in the browser; a scanner can still read the code, just less reliably.
      return async () => undefined;
    }
  }
}
