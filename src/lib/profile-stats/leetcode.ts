import { PROFILE_REFRESH_CONFIG } from '@/config/profiles';
import type { LeetCodeStats } from './types';

// Isolated GraphQL query for LeetCode public endpoint (easy to update if schema changes)
const LEETCODE_PROFILE_QUERY = `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      badges {
        displayName
        icon
        creationDate
      }
    }
  }
`;

interface LeetCodeApiResponse {
  data?: {
    matchedUser?: {
      submitStatsGlobal?: {
        acSubmissionNum?: Array<{ difficulty?: string; count?: number }>;
      };
      badges?: Array<{ displayName?: string; icon?: string; creationDate?: string }>;
    } | null;
  };
}

export function parseLeetCodeResponse(json: LeetCodeApiResponse): LeetCodeStats {
  const user = json?.data?.matchedUser;
  if (!user) {
    throw new Error('LeetCode user not found in GraphQL response');
  }

  const allEntry = user.submitStatsGlobal?.acSubmissionNum?.find(
    (entry) => entry.difficulty === 'All'
  );
  if (typeof allEntry?.count !== 'number' || !Number.isFinite(allEntry.count)) {
    throw new Error('LeetCode total solved count missing');
  }

  const badges = [...(user.badges ?? [])].filter((b) => b.displayName);
  badges.sort((a, b) => (b.creationDate ?? '').localeCompare(a.creationDate ?? ''));
  const latest = badges[0];

  const rawIcon = latest?.icon ?? '';
  const icon = rawIcon.startsWith('/') ? `https://leetcode.com${rawIcon}` : rawIcon;

  return {
    totalSolved: allEntry.count,
    recentBadge: latest?.displayName ? { name: latest.displayName, icon } : null,
  };
}

export async function fetchLeetCodeStats(
  handle: string,
  signal?: AbortSignal
): Promise<LeetCodeStats> {
  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': PROFILE_REFRESH_CONFIG.userAgent,
      Referer: `https://leetcode.com/u/${encodeURIComponent(handle)}/`,
    },
    body: JSON.stringify({
      query: LEETCODE_PROFILE_QUERY,
      variables: { username: handle },
    }),
    signal,
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`LeetCode GraphQL HTTP ${res.status}`);
  }

  const json = (await res.json()) as LeetCodeApiResponse;
  return parseLeetCodeResponse(json);
}
