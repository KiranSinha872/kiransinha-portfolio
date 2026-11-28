/**
 * Tunable motion constants and pure math helpers for ProjectDoors.
 * Values match docs/DOORS_MOTION_SPEC.md.
 */

export const DOORS_MOTION = {
  // Angles (degrees)
  hoverCrackDeg: 7,
  fullOpenDeg: 70,
  leverPressDeg: -32,

  // Spring physics (dt-clamped in rAF for 60Hz/120Hz parity)
  springTension: 120,
  springFriction: 14,

  // Stage timings (ms)
  leverPressMs: 180,
  leverReleaseDelayMs: 380,
  doorSwingDelayMs: 170,
  pushInDelayMs: 760,
  pushInDurationMs: 1500,
  pullOutDurationMs: 1300,
  modalFadeMs: 280,
  reducedMotionFadeMs: 220,
  cursorBadgeFadeMs: 180,

  // Easings
  softEase: 'cubic-bezier(0.16, 1, 0.3, 1)',
  leverEase: 'cubic-bezier(0.3, 0.7, 0.4, 1)',

  // Push-in geometry
  endScaleMultiplier: 1.15,
  maxScale: 60,
  centerLeadFactor: 1.6,

  // Mobile scroll dwell
  mobileDwellEdge: 0.2,
} as const;

/** Cubic in-out easing used during camera push-in. */
export function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Cubic out easing used during camera pull-out on close. */
export function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

/** Smooth dwell curve for mobile horizontal scroll: rests on each door before gliding to the next. */
export function mobileDwell(fraction: number, edge = DOORS_MOTION.mobileDwellEdge): number {
  const idx = Math.floor(fraction);
  const frac = fraction - idx;
  const span = Math.max(0.01, 1 - edge * 2);
  const u = Math.min(1, Math.max(0, (frac - edge) / span));
  return idx + u * u * (3 - 2 * u);
}

/** Single spring integration step with clamped dt so 60Hz and 120Hz screens match. */
export function stepDoorSpring(
  x: number,
  v: number,
  target: number,
  dtSec: number,
  tension = DOORS_MOTION.springTension,
  friction = DOORS_MOTION.springFriction
): { x: number; v: number; settled: boolean } {
  const dt = Math.min(0.032, Math.max(0.001, dtSec));
  const a = tension * (target - x) - friction * v;
  const nextV = v + a * dt;
  const nextX = x + nextV * dt;
  const settled = Math.abs(target - nextX) < 0.001 && Math.abs(nextV) < 0.001;
  return settled ? { x: target, v: 0, settled: true } : { x: nextX, v: nextV, settled: false };
}

/** Compute GPU transform values for a normalized push-in progress p in [0, 1]. */
export function computePushInFrame(
  p: number,
  tx: number,
  ty: number,
  sEnd: number
): { translateX: number; translateY: number; scale: number; eased: number } {
  const eased = easeInOutCubic(p);
  const scale = Math.exp(Math.log(Math.max(1, sEnd)) * eased);
  const f = Math.min(1, eased * DOORS_MOTION.centerLeadFactor);
  return {
    translateX: tx * f,
    translateY: ty * f,
    scale,
    eased,
  };
}
