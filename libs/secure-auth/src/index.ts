import { registerPlugin } from '@capacitor/core';
import type { SecureAuthPlugin } from './definitions';

export * from './definitions';

export const SecureAuth = registerPlugin<SecureAuthPlugin>('SecureAuth', {
  web: () => import('./web').then((m) => new m.SecureAuthWeb()),
});
