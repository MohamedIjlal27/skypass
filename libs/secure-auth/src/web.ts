import { WebPlugin } from '@capacitor/core';
import type { Capabilities, IntegrityReport, SecureAuthPlugin } from './definitions';

/** Browsers have no hardware-backed, biometric-gated storage, so every secret operation refuses. */
export class SecureAuthWeb extends WebPlugin implements SecureAuthPlugin {
  async getCapabilities(): Promise<Capabilities> {
    return { biometry: 'none', enrolled: false, hardwareBacked: false };
  }

  async storeSecret(): Promise<void> {
    throw this.unavailable('Secure storage needs the native app.');
  }

  async retrieveSecret(): Promise<{ value: string }> {
    throw this.unavailable('Secure storage needs the native app.');
  }

  async hasSecret(): Promise<{ exists: boolean }> {
    return { exists: false };
  }

  async deleteSecret(): Promise<void> {
    // Nothing is ever stored on web.
  }

  async checkIntegrity(): Promise<IntegrityReport> {
    return { checked: false, compromised: false, signals: [] };
  }
}
