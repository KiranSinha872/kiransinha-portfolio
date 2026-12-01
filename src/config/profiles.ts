import type { Profile } from '@/types';

export interface AccountConfig {
  handle: string;
  url: string;
}

export const PROFILE_ACCOUNTS = {
  leetcode: {
    handle: 'KiranSinha',
    url: 'https://leetcode.com/u/KiranSinha/',
  },
  codeforces: {
    handle: 'sinhakiran8723',
    url: 'https://codeforces.com/profile/sinhakiran8723',
  },
  codechef: {
    handle: 'bamun_sowgo',
    url: 'https://www.codechef.com/users/bamun_sowgo',
  },
  github: {
    handle: 'KiranSinha872',
    url: 'https://github.com/KiranSinha872',
  },
} as const;

export const PROFILE_REFRESH_CONFIG = {
  staleAfterMs: 30 * 60 * 1000, // 30 minutes server SWR threshold
  pollIntervalMs: 10 * 60 * 1000, // 10 minutes client polling while visible
  focusThrottleMs: 60 * 1000, // avoid redundant focus fetches within 1 minute
  requestTimeoutMs: 8000, // 8s per-platform fetch timeout
  userAgent: 'PortfolioKiran/1.0 (+https://kiransinha.dev)',
} as const;

function extractHandleFromUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1].replace(/^@/, '');
    }
  } catch {
    // keep fallback
  }
  return fallback;
}

/**
 * Resolves profile URLs and handles from Supabase/Admin Portal first,
 * falling back to PROFILE_ACCOUNTS defaults.
 */
export function resolveProfileAccounts(profile?: Profile | null) {
  const fromSocial = (key: string) =>
    profile?.socials?.find((s) => s.platform.toLowerCase().includes(key))?.url;

  const leetcodeUrl = profile?.leetcodeUrl || fromSocial('leetcode') || PROFILE_ACCOUNTS.leetcode.url;
  const codeforcesUrl =
    profile?.codeforcesUrl || fromSocial('codeforces') || PROFILE_ACCOUNTS.codeforces.url;
  const codechefUrl = profile?.codechefUrl || fromSocial('codechef') || PROFILE_ACCOUNTS.codechef.url;
  const githubUrl = profile?.githubUrl || fromSocial('github') || PROFILE_ACCOUNTS.github.url;

  return {
    leetcode: {
      handle: extractHandleFromUrl(leetcodeUrl, PROFILE_ACCOUNTS.leetcode.handle),
      url: leetcodeUrl,
    },
    codeforces: {
      handle: extractHandleFromUrl(codeforcesUrl, PROFILE_ACCOUNTS.codeforces.handle),
      url: codeforcesUrl,
    },
    codechef: {
      handle: extractHandleFromUrl(codechefUrl, PROFILE_ACCOUNTS.codechef.handle),
      url: codechefUrl,
    },
    github: {
      handle: extractHandleFromUrl(githubUrl, PROFILE_ACCOUNTS.github.handle),
      url: githubUrl,
    },
  };
}
