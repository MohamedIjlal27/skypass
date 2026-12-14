import { Injectable } from '@angular/core';
import { SecureAuth, type SecureAuthErrorCode } from '@skypass/secure-auth';
import { RefreshTokenVault, VaultFailure } from '../application/ports';

const KNOWN: ReadonlySet<string> = new Set<SecureAuthErrorCode>([
  'USER_CANCELED',
  'BIOMETRY_LOCKOUT',
  'BIOMETRY_UNAVAILABLE',
  'KEY_INVALIDATED',
  'NOT_FOUND',
]);

function asFailure(error: unknown): VaultFailure {
  const code = (error as { code?: string })?.code;
  return new VaultFailure(code && KNOWN.has(code) ? (code as VaultFailure['code']) : 'FAILED');
}

@Injectable()
export class SecureRefreshTokenVault extends RefreshTokenVault {
  async isAvailable(): Promise<boolean> {
    return (await SecureAuth.getCapabilities()).enrolled;
  }

  async hasToken(): Promise<boolean> {
    return (await SecureAuth.hasSecret()).exists;
  }

  async save(token: string): Promise<void> {
    await SecureAuth.storeSecret({ value: token, reason: 'Enable biometric unlock' }).catch(
      (error) => {
        throw asFailure(error);
      },
    );
  }

  async load(reason: string): Promise<string> {
    try {
      return (await SecureAuth.retrieveSecret({ reason })).value;
    } catch (error) {
      throw asFailure(error);
    }
  }

  async clear(): Promise<void> {
    await SecureAuth.deleteSecret().catch(() => undefined);
  }
}
