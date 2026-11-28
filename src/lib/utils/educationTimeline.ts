import type { Education } from '@/types';

/** Extract 4-digit year from a date string, or null if missing/invalid. */
export function yearFrom(date?: string): number | null {
  if (!date) return null;
  const trimmed = date.trim();
  if (!trimmed) return null;
  const y = new Date(trimmed).getFullYear();
  return Number.isFinite(y) ? y : null;
}

/** Format start–end range, omitting missing parts instead of rendering dashes. */
export function dateRange(edu: Pick<Education, 'startDate' | 'endDate' | 'isCurrent'>): string {
  const start = yearFrom(edu.startDate);
  const end = edu.isCurrent ? 'Present' : yearFrom(edu.endDate);
  if (start && end) return `${start} – ${end}`;
  if (start) return `${start}`;
  if (end) return `${end}`;
  return '';
}

/** Primary year for sorting and rolling display; null if no valid dates exist. */
export function activeYear(
  edu: Pick<Education, 'startDate' | 'endDate' | 'isCurrent'>,
  currentYear = new Date().getFullYear()
): number | null {
  if (edu.isCurrent) return currentYear;
  return yearFrom(edu.endDate) ?? yearFrom(edu.startDate);
}

/** Sort education entries newest-first, preserving relative order when years match or are missing. */
export function sortEducationNewestFirst(education: Education[]): Education[] {
  return [...education].sort((a, b) => {
    const ya = activeYear(a);
    const yb = activeYear(b);
    if (ya !== null && yb !== null && yb !== ya) return yb - ya;
    if (ya === null && yb !== null) return 1;
    if (ya !== null && yb === null) return -1;
    return (a.order ?? 0) - (b.order ?? 0);
  });
}
