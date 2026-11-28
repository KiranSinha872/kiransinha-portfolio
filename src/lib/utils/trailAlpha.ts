export const TRAIL_HOLD_MS = 450;
export const TRAIL_TOTAL_MS = 2300;

/** Time-based stamp alpha: holds full colour briefly, then eases out smoothly to 0. */
export function computeStampAlpha(ageMs: number): number {
  if (ageMs <= 0) return 1;
  if (ageMs <= TRAIL_HOLD_MS) return 1;
  if (ageMs >= TRAIL_TOTAL_MS) return 0;
  const p = (ageMs - TRAIL_HOLD_MS) / (TRAIL_TOTAL_MS - TRAIL_HOLD_MS);
  return Math.pow(1 - p, 2.2);
}
