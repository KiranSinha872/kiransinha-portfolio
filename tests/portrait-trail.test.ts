import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStampAlpha,
  TRAIL_HOLD_MS,
  TRAIL_TOTAL_MS,
} from '../src/lib/utils/trailAlpha';

test('computeStampAlpha holds full colour during hold window', () => {
  assert.equal(computeStampAlpha(0), 1);
  assert.equal(computeStampAlpha(TRAIL_HOLD_MS), 1);
});

test('computeStampAlpha fades monotonically with ease-out to 0', () => {
  const early = computeStampAlpha(TRAIL_HOLD_MS + 200);
  const mid = computeStampAlpha((TRAIL_HOLD_MS + TRAIL_TOTAL_MS) / 2);
  const late = computeStampAlpha(TRAIL_TOTAL_MS - 200);

  assert.ok(early < 1 && early > mid);
  assert.ok(mid > late && late > 0);
  assert.equal(computeStampAlpha(TRAIL_TOTAL_MS), 0);
  assert.equal(computeStampAlpha(TRAIL_TOTAL_MS + 500), 0);
});
