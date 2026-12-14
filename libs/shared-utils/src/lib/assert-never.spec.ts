import { assertNever } from './assert-never';

describe('assertNever', () => {
  it('throws with the offending value so the failing branch is identifiable', () => {
    expect(() => assertNever('refunded' as never)).toThrow('Unhandled variant: "refunded"');
  });
});
