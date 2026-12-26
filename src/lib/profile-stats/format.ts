export function formatFreshnessLabel(
  updatedAt: string | null,
  isStale: boolean,
  nowMs: number
): string {
  if (!updatedAt) return 'Snapshot unavailable';

  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return 'Snapshot unavailable';

  if (isStale) {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
    return `as of ${formatted}`;
  }

  const diffMin = Math.max(0, Math.floor((nowMs - date.getTime()) / 60000));
  if (diffMin < 1) return 'Updated just now';
  if (diffMin < 60) return `Updated ${diffMin} min ago`;
  const diffHours = Math.floor(diffMin / 60);
  return `Updated ${diffHours}h ago`;
}
