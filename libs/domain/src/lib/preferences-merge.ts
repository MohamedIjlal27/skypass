import type { Preferences, PreferencesPatch } from './booking';

export interface MergeResult {
  /** What still needs to be sent: local edits the server has not already overruled. */
  merged: PreferencesPatch;
  /** Fields where someone else changed the value first; the server's value stands. */
  overridden: (keyof Preferences)[];
}

/** Keys explicitly set to `undefined` (as validated DTO instances carry) must not erase a value. */
export const definedOnly = <T extends object>(patch: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...definedOnly(patch),
});

/**
 * Three-way merge of an offline edit against what the server holds now.
 *
 * - The server still has the value the edit started from: the edit applies.
 * - The server already holds the value we want: nothing to send, not a conflict.
 * - The server holds a different value than both: another device got there first and wins.
 */
export function mergePreferences(
  base: Preferences,
  patch: PreferencesPatch,
  server: Preferences,
): MergeResult {
  const merged: PreferencesPatch = {};
  const overridden: (keyof Preferences)[] = [];
  for (const key of Object.keys(patch) as (keyof Preferences)[]) {
    const wanted = patch[key];
    if (server[key] === wanted) continue;
    if (server[key] === base[key]) Object.assign(merged, { [key]: wanted });
    else overridden.push(key);
  }
  return { merged, overridden };
}
