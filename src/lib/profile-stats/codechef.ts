import { PROFILE_REFRESH_CONFIG } from '@/config/profiles';
import type { CodeChefStats } from './types';

/**
 * Isolated CodeChef public profile HTML parser.
 * Tested against a saved HTML fixture in tests/profile-stats.test.ts.
 */
export function parseCodeChefHtml(html: string): CodeChefStats {
  const ratingMatch = html.match(/<div\s+class=["']rating-number["'][^>]*>\s*(\d+)/i);
  if (!ratingMatch) {
    throw new Error('CodeChef rating not found in profile HTML');
  }

  const divisionMatch = html.match(/\(?(Div\s*\d+)\)?/i);
  const highestMatch = html.match(/Highest\s+Rating\s+(\d+)/i);
  const contestsMatch = html.match(/No\.\s*of\s*Contests\s*Participated:\s*<b>(\d+)<\/b>/i);

  const rating = Number.parseInt(ratingMatch[1], 10);
  const highestRating = highestMatch ? Number.parseInt(highestMatch[1], 10) : rating;
  const contestsParticipated = contestsMatch ? Number.parseInt(contestsMatch[1], 10) : 0;

  if (!Number.isFinite(rating)) {
    throw new Error('CodeChef rating invalid');
  }

  return {
    rating,
    division: divisionMatch ? divisionMatch[1].replace(/\s+/g, ' ').trim() : 'Unrated',
    highestRating: Number.isFinite(highestRating) ? highestRating : rating,
    contestsParticipated: Number.isFinite(contestsParticipated) ? contestsParticipated : 0,
  };
}

export async function fetchCodeChefStats(
  handle: string,
  signal?: AbortSignal
): Promise<CodeChefStats> {
  const res = await fetch(`https://www.codechef.com/users/${encodeURIComponent(handle)}`, {
    headers: {
      'User-Agent': PROFILE_REFRESH_CONFIG.userAgent,
      Accept: 'text/html,application/xhtml+xml',
    },
    signal,
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`CodeChef HTTP ${res.status}`);
  }

  const html = await res.text();
  return parseCodeChefHtml(html);
}
