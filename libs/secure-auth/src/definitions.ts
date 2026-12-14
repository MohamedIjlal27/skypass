export type BiometryType =
  'none' | 'touchId' | 'faceId' | 'fingerprint' | 'face' | 'iris' | 'unknown';

export interface Capabilities {
  biometry: BiometryType;
  /** Biometrics are enrolled and strong enough to gate a key. */
  enrolled: boolean;
  /** Key material lives in the Secure Enclave / TEE / StrongBox. On Android this is only known once a secret has been stored. */
  hardwareBacked: boolean;
}

export type IntegritySignal =
  | 'root-binary'
  | 'test-keys'
  | 'jailbreak-path'
  | 'sandbox-escape'
  | 'instrumentation'
  | 'debugger'
  | 'emulator';

export interface IntegrityReport {
  /** False on web, where the host cannot be inspected. */
  checked: boolean;
  /** True when a signal indicates a rooted/jailbroken or instrumented device. Emulators alone do not set this. */
  compromised: boolean;
  signals: IntegritySignal[];
}

export type SecureAuthErrorCode =
  | 'UNSUPPORTED'
  | 'BIOMETRY_UNAVAILABLE'
  | 'USER_CANCELED'
  | 'BIOMETRY_LOCKOUT'
  | 'KEY_INVALIDATED'
  | 'NOT_FOUND'
  | 'FAILED';

export interface SecureAuthPlugin {
  getCapabilities(): Promise<Capabilities>;
  /** Encrypts `value` under a key that needs a biometric match to use. Replaces any stored secret. */
  storeSecret(options: { value: string; reason: string }): Promise<void>;
  /** Prompts for biometrics, then returns the secret. Rejects with `KEY_INVALIDATED` after a biometric enrolment change. */
  retrieveSecret(options: { reason: string }): Promise<{ value: string }>;
  hasSecret(): Promise<{ exists: boolean }>;
  deleteSecret(): Promise<void>;
  checkIntegrity(): Promise<IntegrityReport>;
  /**
   * A random 256-bit key (base64) for encrypting local databases. Created on first use and stable
   * afterwards. Held by the OS (Keychain after-first-unlock / Keystore-wrapped) but not biometric-gated,
   * so the offline cache can open at cold start; it never leaves the device.
   */
  getDatabaseKey(): Promise<{ key: string }>;
}
