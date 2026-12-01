import { PROFILE_REFRESH_CONFIG } from '@/config/profiles';
import type { ExternalPullRequest, GitHubStats, OpenSourceStats } from './types';

const GITHUB_CALENDAR_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

export interface ContributionDay {
  date: string;
  contributionCount: number;
}

export interface ContributionWeek {
  contributionDays: ContributionDay[];
}

export function computeLongestStreak(weeks: ContributionWeek[]): {
  longestStreak: number;
  periodStart: string;
  periodEnd: string;
} {
  const days = weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));

  let longestStreak = 0;
  let currentStreak = 0;

  for (const day of days) {
    if (day.contributionCount > 0) {
      currentStreak += 1;
      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
  }

  return {
    longestStreak,
    periodStart: days[0]?.date ?? '',
    periodEnd: days[days.length - 1]?.date ?? '',
  };
}

function getGitHubHeaders(includeAuth: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': PROFILE_REFRESH_CONFIG.userAgent,
    Accept: 'application/vnd.github+json',
  };
  const token = process.env.GITHUB_TOKEN;
  if (includeAuth && token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchGitHubStats(
  handle: string,
  signal?: AbortSignal
): Promise<GitHubStats> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('GitHub auth token is not configured');
  }

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      ...getGitHubHeaders(true),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: GITHUB_CALENDAR_QUERY,
      variables: { login: handle },
    }),
    signal,
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    errors?: Array<{ message?: string }>;
    data?: {
      user?: {
        contributionsCollection?: {
          contributionCalendar?: {
            totalContributions: number;
            weeks: ContributionWeek[];
          };
        };
      } | null;
    };
  };

  if (json.errors?.length) {
    throw new Error(json.errors[0]?.message || 'GitHub GraphQL error');
  }

  const calendar = json.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) {
    throw new Error('GitHub contribution calendar missing');
  }

  const streak = computeLongestStreak(calendar.weeks);
  return {
    totalContributions: calendar.totalContributions,
    longestStreak: streak.longestStreak,
    periodStart: streak.periodStart,
    periodEnd: streak.periodEnd,
  };
}

export interface GitHubSearchIssueItem {
  number: number;
  title: string;
  state: string;
  created_at: string;
  html_url: string;
  repository_url: string;
  pull_request?: {
    merged_at?: string | null;
  };
}

export function parseGitHubPrSearch(
  raisedResp: { total_count?: number; items?: GitHubSearchIssueItem[] },
  mergedResp: { total_count?: number }
): OpenSourceStats {
  const prsRaised = raisedResp.total_count ?? 0;
  const prsMerged = mergedResp.total_count ?? 0;

  const recentPrs: ExternalPullRequest[] = (raisedResp.items ?? []).slice(0, 6).map((item) => {
    const repoParts = item.repository_url.split('/');
    const repo = repoParts.slice(-2).join('/');
    const status: ExternalPullRequest['status'] = item.pull_request?.merged_at
      ? 'merged'
      : item.state === 'open'
        ? 'open'
        : 'closed';

    return {
      repo,
      title: item.title,
      number: item.number,
      status,
      date: item.created_at,
      url: item.html_url,
    };
  });

  return { prsRaised, prsMerged, recentPrs };
}

export async function fetchOpenSourceStats(
  handle: string,
  signal?: AbortSignal
): Promise<OpenSourceStats> {
  const baseQuery = `is:pr+author:${encodeURIComponent(handle)}+-user:${encodeURIComponent(handle)}`;
  const headers = getGitHubHeaders(true);

  const [raisedRes, mergedRes] = await Promise.all([
    fetch(
      `https://api.github.com/search/issues?q=${baseQuery}&sort=created&order=desc&per_page=6`,
      { headers, signal, cache: 'no-store' }
    ),
    fetch(`https://api.github.com/search/issues?q=${baseQuery}+is:merged&per_page=1`, {
      headers,
      signal,
      cache: 'no-store',
    }),
  ]);

  if (!raisedRes.ok) {
    throw new Error(`GitHub Search HTTP ${raisedRes.status}`);
  }
  if (!mergedRes.ok) {
    throw new Error(`GitHub Merged Search HTTP ${mergedRes.status}`);
  }

  const [raisedJson, mergedJson] = await Promise.all([
    raisedRes.json() as Promise<{ total_count?: number; items?: GitHubSearchIssueItem[] }>,
    mergedRes.json() as Promise<{ total_count?: number }>,
  ]);

  return parseGitHubPrSearch(raisedJson, mergedJson);
}
