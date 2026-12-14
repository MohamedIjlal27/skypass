import { computed, inject, Injectable, signal } from '@angular/core';
import { isFresh, type TokenSet } from '../domain/token-set';
import { InactivityMonitor, SESSION_POLICY } from './inactivity-monitor';
import { AuthError, DeviceIntegrity, OidcClient, RefreshTokenVault, VaultFailure } from './ports';

export type AuthStatus = 'starting' | 'signed-out' | 'locked' | 'signed-in';

export type AuthNotice =
  | 'session-expired'
  | 'timed-out'
  | 'biometrics-changed'
  | 'biometric-lockout'
  | 'sign-in-failed'
  | 'sign-in-cancelled';

interface AuthState {
  status: AuthStatus;
  username?: string;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
  /** Rooted, jailbroken or instrumented host: biometric storage is switched off. */
  compromised: boolean;
  notice?: AuthNotice;
}

const UNLOCK_REASON = 'Unlock SkyPass';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly oidc = inject(OidcClient);
  private readonly vault = inject(RefreshTokenVault);
  private readonly integrity = inject(DeviceIntegrity);

  private readonly state = signal<AuthState>({
    status: 'starting',
    biometricAvailable: false,
    biometricEnabled: false,
    compromised: false,
  });
  private tokens?: TokenSet;
  private refreshing?: Promise<string | null>;
  private readonly monitor = new InactivityMonitor(
    SESSION_POLICY,
    () => void this.onSessionTimeout(),
  );

  readonly status = computed(() => this.state().status);
  readonly username = computed(() => this.state().username);
  readonly biometricAvailable = computed(() => this.state().biometricAvailable);
  readonly biometricEnabled = computed(() => this.state().biometricEnabled);
  readonly compromised = computed(() => this.state().compromised);
  readonly notice = computed(() => this.state().notice);

  async init(): Promise<void> {
    const compromised = await this.integrity.isCompromised();
    let hasToken = await this.vault.hasToken();
    if (compromised && hasToken) {
      // The device was modified after biometrics were enabled; do not leave a usable token behind.
      await this.vault.clear();
      hasToken = false;
    }
    const available = !compromised && (await this.vault.isAvailable());
    this.patch({
      status: available && hasToken ? 'locked' : 'signed-out',
      compromised,
      biometricAvailable: available,
      biometricEnabled: available && hasToken,
    });
  }

  async signIn(): Promise<void> {
    this.patch({ notice: undefined });
    try {
      await this.oidc.beginSignIn();
    } catch {
      this.patch({ notice: 'sign-in-failed' });
    }
  }

  async handleRedirect(url: string): Promise<void> {
    try {
      await this.establish(await this.oidc.completeSignIn(url));
    } catch (error) {
      const cancelled = error instanceof AuthError && error.code === 'cancelled';
      this.patch({
        status: 'signed-out',
        notice: cancelled ? 'sign-in-cancelled' : 'sign-in-failed',
      });
    }
  }

  async unlock(): Promise<void> {
    this.patch({ notice: undefined });
    let stored: string;
    try {
      stored = await this.vault.load(UNLOCK_REASON);
    } catch (error) {
      return this.onUnlockFailure(error);
    }
    try {
      await this.establish(await this.oidc.refresh(stored), stored);
    } catch (error) {
      if (error instanceof AuthError && error.code === 'session-expired') {
        await this.vault.clear();
        this.patch({ status: 'signed-out', biometricEnabled: false, notice: 'session-expired' });
      } else {
        // Offline or provider outage: keep the stored token and let the user try again.
        this.patch({ notice: 'sign-in-failed' });
      }
    }
  }

  async getAccessToken(): Promise<string | null> {
    const current = this.tokens;
    if (!current) return null;
    if (isFresh(current, Date.now())) return current.accessToken;
    this.refreshing ??= this.refreshAccessToken(current).finally(
      () => (this.refreshing = undefined),
    );
    return this.refreshing;
  }

  async enableBiometric(): Promise<void> {
    const refreshToken = this.tokens?.refreshToken;
    const { biometricAvailable, compromised } = this.state();
    if (!refreshToken || !biometricAvailable || compromised) return;
    try {
      await this.vault.save(refreshToken);
      this.patch({ biometricEnabled: true });
    } catch (error) {
      if (error instanceof VaultFailure && error.code === 'BIOMETRY_LOCKOUT') {
        this.patch({ notice: 'biometric-lockout' });
      }
    }
  }

  async disableBiometric(): Promise<void> {
    await this.vault.clear();
    this.patch({ biometricEnabled: false });
  }

  async signOut(): Promise<void> {
    const snapshot = this.tokens;
    this.endSession({ status: 'signed-out', biometricEnabled: false });
    await this.vault.clear();
    if (snapshot) await this.oidc.signOut(snapshot).catch(() => undefined);
  }

  recordActivity(): void {
    this.monitor.touch();
  }

  setForeground(foreground: boolean): void {
    if (foreground) this.monitor.foreground();
    else this.monitor.background();
  }

  private async establish(tokens: TokenSet, storedRefreshToken?: string): Promise<void> {
    const refreshToken = tokens.refreshToken ?? storedRefreshToken;
    this.tokens = { ...tokens, refreshToken };
    const { biometricEnabled, compromised } = this.state();
    if (biometricEnabled && !compromised && refreshToken && refreshToken !== storedRefreshToken) {
      // Keep the vault in step if the provider issued a different refresh token.
      await this.vault.save(refreshToken).catch(() => undefined);
    }
    this.patch({ status: 'signed-in', username: tokens.user?.username, notice: undefined });
    this.monitor.start();
  }

  private async refreshAccessToken(previous: TokenSet): Promise<string | null> {
    if (!previous.refreshToken) return null;
    try {
      const next = await this.oidc.refresh(previous.refreshToken);
      this.tokens = {
        ...next,
        user: next.user ?? previous.user,
        refreshToken: next.refreshToken ?? previous.refreshToken,
      };
      return this.tokens.accessToken;
    } catch (error) {
      if (error instanceof AuthError && error.code === 'session-expired') {
        await this.vault.clear();
        this.endSession({
          status: 'signed-out',
          biometricEnabled: false,
          notice: 'session-expired',
        });
      }
      return null;
    }
  }

  private async onUnlockFailure(error: unknown): Promise<void> {
    const code = error instanceof VaultFailure ? error.code : 'FAILED';
    if (code === 'KEY_INVALIDATED' || code === 'NOT_FOUND') {
      await this.vault.clear();
      this.patch({ status: 'signed-out', biometricEnabled: false, notice: 'biometrics-changed' });
    } else if (code === 'BIOMETRY_LOCKOUT') {
      this.patch({ notice: 'biometric-lockout' });
    }
    // USER_CANCELED and transient failures leave the lock screen as it was.
  }

  private async onSessionTimeout(): Promise<void> {
    if (this.state().biometricEnabled) {
      this.endSession({ status: 'locked' });
    } else {
      this.endSession({ status: 'signed-out', notice: 'timed-out' });
    }
  }

  private endSession(next: Partial<AuthState>): void {
    this.monitor.stop();
    this.tokens = undefined;
    this.refreshing = undefined;
    this.patch({ ...next, username: undefined });
  }

  private patch(change: Partial<AuthState>): void {
    this.state.update((current) => ({ ...current, ...change }));
  }
}
