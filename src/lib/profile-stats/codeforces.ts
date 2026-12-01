import { PROFILE_REFRESH_CONFIG } from '@/config/profiles';
import type { CodeforcesStats } from './types';

const CF_RATE_DELAY_MS = 2050; // Codeforces official API limit: 1 req per 2 seconds

interface CfInfoResponse {
  status: string;
  result?: Array<{ rating?: number; maxRating?: number; rank?: string }>;
}

interface CfRatingResponse {
  status: string;
  result?: Array<{ contestId: number }>;
}

interface CfStatusResponse {
  status: string;
  result?: Array<{
    verdict?: string;
    problem?: { contestId?: number; problemsetName?: string; index?: string; name?: string };
  }>;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Aborted'));
      },
      { once: true }
    );
  });
}

async function fetchCfJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': PROFILE_REFRESH_CONFIG.userAgent },
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Codeforces HTTP ${res.status}`);
  }
  const data = (await res.json()) as T & { status?: string; comment?: string };
  if (data.status !== 'OK') {
    throw new Error(data.comment || 'Codeforces API returned non-OK status');
  }
  return data;
}

export function parseCodeforcesData(
  info: CfInfoResponse,
  ratingResp: CfRatingResponse,
  statusResp: CfStatusResponse
): CodeforcesStats {
  const user = info.result?.[0];
  if (!user) {
    throw new Error('Codeforces user not found');
  }

  const solved = new Set<string>();
  for (const sub of statusResp.result ?? []) {
    if (sub.verdict === 'OK' && sub.problem) {
      const key = `${sub.problem.contestId ?? sub.problem.problemsetName ?? 'p'}-${sub.problem.index ?? sub.problem.name ?? ''}`;
      solved.add(key);
    }
  }

  return {
    rating: user.rating ?? 0,
    maxRating: user.maxRating ?? user.rating ?? 0,
    rank: user.rank ?? 'unrated',
    problemsSolved: solved.size,
    contestsGiven: ratingResp.result?.length ?? 0,
  };
}

/** Standard Codeforces rank colours (light & dark readable hex values). */
export function getCodeforcesRankColor(rank: string): string {
  const r = rank.toLowerCase();
  if (r.includes('grandmaster')) return '#EF4444'; // red
  if (r.includes('international master') || r === 'master') return '#F59E0B'; // orange
  if (r.includes('candidate master')) return '#A855F7'; // violet
  if (r.includes('expert')) return '#3B82F6'; // blue
  if (r.includes('specialist')) return '#06B6D4'; // cyan
  if (r.includes('pupil')) return '#16A34A'; // green
  return '#6B7280'; // newbie / gray
}

export async function fetchCodeforcesStats(
  handle: string,
  signal?: AbortSignal
): Promise<CodeforcesStats> {
  const encoded = encodeURIComponent(handle);
  const info = await fetchCfJson<CfInfoResponse>(
    `https://codeforces.com/api/user.info?handles=${encoded}`,
    signal
  );

  await delay(CF_RATE_DELAY_MS, signal);
  const ratingResp = await fetchCfJson<CfRatingResponse>(
    `https://codeforces.com/api/user.rating?handle=${encoded}`,
    signal
  );

  await delay(CF_RATE_DELAY_MS, signal);
  const statusResp = await fetchCfJson<CfStatusResponse>(
    `https://codeforces.com/api/user.status?handle=${encoded}`,
    signal
  );

  return parseCodeforcesData(info, ratingResp, statusResp);
}
