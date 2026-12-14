import type { Preferences } from './booking';
import { applyPatch, mergePreferences } from './preferences-merge';

const base: Preferences = { meal: 'standard', wheelchairAssistance: false };

describe('mergePreferences', () => {
  it('applies an edit when the server has not moved', () => {
    expect(mergePreferences(base, { meal: 'halal' }, base)).toEqual({
      merged: { meal: 'halal' },
      overridden: [],
    });
  });

  it('keeps edits to fields the other side did not touch', () => {
    const server = { ...base, wheelchairAssistance: true };
    expect(mergePreferences(base, { meal: 'vegan' }, server)).toEqual({
      merged: { meal: 'vegan' },
      overridden: [],
    });
  });

  it('lets the server win when both sides changed the same field differently', () => {
    const server = { ...base, meal: 'vegetarian' as const };
    expect(mergePreferences(base, { meal: 'halal' }, server)).toEqual({
      merged: {},
      overridden: ['meal'],
    });
  });

  it('does not flag a conflict when both sides chose the same value', () => {
    const server = { ...base, meal: 'halal' as const };
    expect(mergePreferences(base, { meal: 'halal' }, server)).toEqual({
      merged: {},
      overridden: [],
    });
  });

  it('resolves each field on its own', () => {
    const server: Preferences = { meal: 'vegetarian', wheelchairAssistance: false };
    const result = mergePreferences(base, { meal: 'halal', wheelchairAssistance: true }, server);
    expect(result).toEqual({ merged: { wheelchairAssistance: true }, overridden: ['meal'] });
  });
});

describe('applyPatch', () => {
  it('ignores keys that are present but undefined', () => {
    expect(applyPatch(base, { meal: undefined, wheelchairAssistance: true })).toEqual({
      meal: 'standard',
      wheelchairAssistance: true,
    });
  });

  it('overlays the patch without mutating the original', () => {
    const next = applyPatch(base, { meal: 'vegan' });
    expect(next).toEqual({ meal: 'vegan', wheelchairAssistance: false });
    expect(base.meal).toBe('standard');
  });
});
