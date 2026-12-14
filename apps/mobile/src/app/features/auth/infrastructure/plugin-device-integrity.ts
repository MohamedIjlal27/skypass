import { Injectable } from '@angular/core';
import { SecureAuth } from '@skypass/secure-auth';
import { DeviceIntegrity } from '../application/ports';

@Injectable()
export class PluginDeviceIntegrity extends DeviceIntegrity {
  async isCompromised(): Promise<boolean> {
    try {
      return (await SecureAuth.checkIntegrity()).compromised;
    } catch {
      // An unavailable check must not lock every user out; the native signals are one layer of several.
      return false;
    }
  }
}
