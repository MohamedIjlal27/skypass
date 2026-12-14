import type { AuthNotice } from '../application/auth.store';

export const NOTICE_TEXT: Record<AuthNotice, string> = {
  'session-expired': 'Your session has expired. Please sign in again.',
  'timed-out': 'You were signed out after a period of inactivity.',
  'biometrics-changed':
    'Your biometric settings changed, so biometric unlock was turned off. Please sign in again.',
  'biometric-lockout':
    'Biometrics are temporarily locked. Use your device passcode, then try again.',
  'sign-in-failed': 'We could not sign you in. Check your connection and try again.',
  'sign-in-cancelled': 'Sign-in was cancelled.',
};
