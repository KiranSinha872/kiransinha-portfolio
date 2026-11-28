import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOORS_MOTION,
  easeInOutCubic,
  easeOutCubic,
  mobileDwell,
  stepDoorSpring,
  computePushInFrame,
} from '../src/lib/config/doorsMotion';

test('DOORS_MOTION exports expected measured constants', () => {
  assert.equal(DOORS_MOTION.hoverCrackDeg, 7);
  assert.equal(DOORS_MOTION.fullOpenDeg, 70);
  assert.equal(DOORS_MOTION.leverPressDeg, -32);
  assert.equal(DOORS_MOTION.pushInDurationMs, 1500);
  assert.equal(DOORS_MOTION.pullOutDurationMs, 1300);
});

test('easeInOutCubic and easeOutCubic map [0, 1] monotonically', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);
});

test('mobileDwell rests at integer steps within edge margins', () => {
  assert.equal(mobileDwell(0.1), 0);
  assert.equal(mobileDwell(0.9), 1);
  assert.equal(mobileDwell(1.15), 1);
  assert.ok(mobileDwell(0.5) > 0.4 && mobileDwell(0.5) < 0.6);
});

test('stepDoorSpring converges toward target and settles', () => {
  let x = 0;
  let v = 0;
  let settled = false;
  for (let i = 0; i < 300; i++) {
    const res = stepDoorSpring(x, v, 1, 1 / 60);
    x = res.x;
    v = res.v;
    if (res.settled) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true);
  assert.equal(x, 1);
  assert.equal(v, 0);
});

test('computePushInFrame scales exponentially and centers early', () => {
  const start = computePushInFrame(0, 200, -100, 16);
  const mid = computePushInFrame(0.5, 200, -100, 16);
  const end = computePushInFrame(1, 200, -100, 16);

  assert.equal(start.scale, 1);
  assert.equal(start.translateX, 0);
  assert.ok(Math.abs(mid.scale - 4) < 0.01);
  assert.ok(Math.abs(end.scale - 16) < 0.01);
  assert.equal(end.translateX, 200);
  assert.equal(end.translateY, -100);
});
