import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepare, scrub } from './review.mjs';

test('scrubs credentials before the diff leaves the runner', () => {
  const out = scrub('const apiKey = "abcdEFGH1234567890xyz"\nghp_' + 'a'.repeat(36));
  assert.ok(!out.includes('abcdEFGH1234567890xyz'));
  assert.ok(!out.includes('ghp_'));
});

test('truncates large diffs and says so', () => {
  const out = prepare('+x\n'.repeat(40_000));
  assert.ok(out.length < 61_000);
  assert.match(out, /diff truncated/);
});
