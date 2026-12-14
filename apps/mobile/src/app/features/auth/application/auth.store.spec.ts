import { TestBed } from '@angular/core/testing';
import type { TokenSet } from '../domain/token-set';
import { AuthStore } from './auth.store';
import { AuthError, DeviceIntegrity, OidcClient, RefreshTokenVault, VaultFailure } from './ports';

const tokens = (overrides: Partial<TokenSet> = {}): TokenSet => ({
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresAt: Date.now() + 300_000,
  user: { subject: 'u1', username: 'amira' },
  ...overrides,
});

class FakeOidc extends OidcClient {
  beginSignIn = jest.fn(async () => undefined);
  completeSignIn = jest.fn(async (_url: string) => tokens());
  refresh = jest.fn(async (_token: string) => tokens({ accessToken: 'access-2' }));
  signOut = jest.fn(async (_tokens: TokenSet) => undefined);
}

class FakeVault extends RefreshTokenVault {
  available = true;
  stored?: string;
  isAvailable = jest.fn(async () => this.available);
  hasToken = jest.fn(async () => this.stored !== undefined);
  save = jest.fn(async (token: string) => void (this.stored = token));
  load = jest.fn(async (_reason: string) => {
    if (this.stored === undefined) throw new VaultFailure('NOT_FOUND');
    return this.stored;
  });
  clear = jest.fn(async () => void (this.stored = undefined));
}

class FakeIntegrity extends DeviceIntegrity {
  compromised = false;
  isCompromised = jest.fn(async () => this.compromised);
}

describe('AuthStore', () => {
  let oidc: FakeOidc;
  let vault: FakeVault;
  let integrity: FakeIntegrity;
  let store: AuthStore;

  const create = () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: OidcClient, useValue: oidc },
        { provide: RefreshTokenVault, useValue: vault },
        { provide: DeviceIntegrity, useValue: integrity },
      ],
    });
    store = TestBed.inject(AuthStore);
  };

  beforeEach(() => {
    oidc = new FakeOidc();
    vault = new FakeVault();
    integrity = new FakeIntegrity();
  });

  afterEach(() => {
    jest.useRealTimers();
    store.setForeground(true);
  });

  describe('startup', () => {
    it('starts signed out when nothing is stored', async () => {
      create();
      await store.init();
      expect(store.status()).toBe('signed-out');
      expect(store.biometricAvailable()).toBe(true);
    });

    it('starts locked when biometric unlock was enabled', async () => {
      vault.stored = 'refresh-1';
      create();
      await store.init();
      expect(store.status()).toBe('locked');
      expect(store.biometricEnabled()).toBe(true);
    });

    it('wipes a stored token and disables biometrics on a compromised device', async () => {
      vault.stored = 'refresh-1';
      integrity.compromised = true;
      create();
      await store.init();
      expect(vault.clear).toHaveBeenCalled();
      expect(store.status()).toBe('signed-out');
      expect(store.biometricAvailable()).toBe(false);
      expect(store.compromised()).toBe(true);
    });
  });

  describe('signing in', () => {
    beforeEach(async () => {
      create();
      await store.init();
    });

    it('becomes signed in after the redirect is handled', async () => {
      await store.handleRedirect('dev.skypass.app:/callback?code=c&state=s');
      expect(store.status()).toBe('signed-in');
      expect(store.username()).toBe('amira');
      await expect(store.getAccessToken()).resolves.toBe('access-1');
    });

    it('reports a cancelled sign-in without signing in', async () => {
      oidc.completeSignIn.mockRejectedValue(new AuthError('cancelled'));
      await store.handleRedirect('dev.skypass.app:/callback?error=access_denied');
      expect(store.status()).toBe('signed-out');
      expect(store.notice()).toBe('sign-in-cancelled');
    });

    it('treats a failed exchange as a failed sign-in', async () => {
      oidc.completeSignIn.mockRejectedValue(new AuthError('state-mismatch'));
      await store.handleRedirect('dev.skypass.app:/callback?code=c&state=forged');
      expect(store.notice()).toBe('sign-in-failed');
      await expect(store.getAccessToken()).resolves.toBeNull();
    });
  });

  describe('biometric unlock', () => {
    it('only stores the refresh token when the user opts in', async () => {
      create();
      await store.init();
      await store.handleRedirect('cb');
      expect(vault.save).not.toHaveBeenCalled();
      await store.enableBiometric();
      expect(vault.save).toHaveBeenCalledWith('refresh-1');
      expect(store.biometricEnabled()).toBe(true);
    });

    it('refuses to store anything on a compromised device', async () => {
      integrity.compromised = true;
      create();
      await store.init();
      await store.handleRedirect('cb');
      await store.enableBiometric();
      expect(vault.save).not.toHaveBeenCalled();
    });

    it('unlocks by exchanging the stored token for fresh ones', async () => {
      vault.stored = 'refresh-1';
      create();
      await store.init();
      await store.unlock();
      expect(oidc.refresh).toHaveBeenCalledWith('refresh-1');
      expect(store.status()).toBe('signed-in');
      await expect(store.getAccessToken()).resolves.toBe('access-2');
    });

    it('stays locked, silently, when the user cancels the prompt', async () => {
      vault.stored = 'refresh-1';
      vault.load.mockRejectedValue(new VaultFailure('USER_CANCELED'));
      create();
      await store.init();
      await store.unlock();
      expect(store.status()).toBe('locked');
      expect(store.notice()).toBeUndefined();
    });

    it('falls back to sign-in when biometrics were re-enrolled', async () => {
      vault.stored = 'refresh-1';
      vault.load.mockRejectedValue(new VaultFailure('KEY_INVALIDATED'));
      create();
      await store.init();
      await store.unlock();
      expect(store.status()).toBe('signed-out');
      expect(store.notice()).toBe('biometrics-changed');
      expect(vault.clear).toHaveBeenCalled();
    });

    it('discards the stored token when the provider says the session is over', async () => {
      vault.stored = 'refresh-1';
      oidc.refresh.mockRejectedValue(new AuthError('session-expired'));
      create();
      await store.init();
      await store.unlock();
      expect(store.status()).toBe('signed-out');
      expect(store.notice()).toBe('session-expired');
      expect(vault.stored).toBeUndefined();
    });

    it('keeps the stored token through a network failure', async () => {
      vault.stored = 'refresh-1';
      oidc.refresh.mockRejectedValue(new AuthError('network'));
      create();
      await store.init();
      await store.unlock();
      expect(store.status()).toBe('locked');
      expect(vault.stored).toBe('refresh-1');
    });
  });

  describe('access token', () => {
    beforeEach(async () => {
      create();
      await store.init();
    });

    it('refreshes once when several callers find it stale', async () => {
      oidc.completeSignIn.mockResolvedValue(tokens({ expiresAt: Date.now() + 1_000 }));
      await store.handleRedirect('cb');
      const results = await Promise.all([
        store.getAccessToken(),
        store.getAccessToken(),
        store.getAccessToken(),
      ]);
      expect(oidc.refresh).toHaveBeenCalledTimes(1);
      expect(results).toEqual(['access-2', 'access-2', 'access-2']);
    });

    it('signs the user out when the refresh token is rejected', async () => {
      oidc.completeSignIn.mockResolvedValue(tokens({ expiresAt: Date.now() + 1_000 }));
      oidc.refresh.mockRejectedValue(new AuthError('session-expired'));
      await store.handleRedirect('cb');
      await expect(store.getAccessToken()).resolves.toBeNull();
      expect(store.status()).toBe('signed-out');
      expect(store.notice()).toBe('session-expired');
    });
  });

  describe('session timeout and sign out', () => {
    it('locks when biometrics are enabled and signs out when they are not', async () => {
      jest.useFakeTimers();
      vault.stored = 'refresh-1';
      create();
      await store.init();
      await store.unlock();
      await jest.advanceTimersByTimeAsync(15 * 60_000);
      expect(store.status()).toBe('locked');
      await expect(store.getAccessToken()).resolves.toBeNull();

      await store.disableBiometric();
      await store.handleRedirect('cb');
      await jest.advanceTimersByTimeAsync(15 * 60_000);
      expect(store.status()).toBe('signed-out');
      expect(store.notice()).toBe('timed-out');
    });

    it('clears the vault and tells the provider on sign out', async () => {
      vault.stored = 'refresh-1';
      create();
      await store.init();
      await store.unlock();
      await store.signOut();
      expect(store.status()).toBe('signed-out');
      expect(vault.stored).toBeUndefined();
      expect(oidc.signOut).toHaveBeenCalledWith(
        expect.objectContaining({ refreshToken: 'refresh-1' }),
      );
      await expect(store.getAccessToken()).resolves.toBeNull();
    });
  });
});
