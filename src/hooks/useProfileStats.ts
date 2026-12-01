'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PROFILE_REFRESH_CONFIG } from '@/config/profiles';
import type { PlatformKey, PlatformResult, ProfileStatsPayload } from '@/lib/profile-stats/types';

function mergeWithLastGood(
  prev: ProfileStatsPayload,
  next: ProfileStatsPayload
): ProfileStatsPayload {
  const mergeOne = <T,>(key: PlatformKey): PlatformResult<T> => {
    const incoming = next[key] as PlatformResult<T>;
    const existing = prev[key] as PlatformResult<T>;
    if (incoming.data !== null) return incoming;
    if (existing.data !== null) {
      return {
        ...existing,
        isStale: true,
        error: incoming.error,
      };
    }
    return incoming;
  };

  return {
    leetcode: mergeOne('leetcode'),
    codeforces: mergeOne('codeforces'),
    codechef: mergeOne('codechef'),
    github: mergeOne('github'),
    opensource: mergeOne('opensource'),
    generatedAt: next.generatedAt,
  };
}

function markAllStale(prev: ProfileStatsPayload): ProfileStatsPayload {
  const mark = <T,>(res: PlatformResult<T>): PlatformResult<T> =>
    res.data !== null ? { ...res, isStale: true } : res;

  return {
    leetcode: mark(prev.leetcode),
    codeforces: mark(prev.codeforces),
    codechef: mark(prev.codechef),
    github: mark(prev.github),
    opensource: mark(prev.opensource),
    generatedAt: prev.generatedAt,
  };
}

export function useProfileStats(initialStats: ProfileStatsPayload) {
  const [stats, setStats] = useState<ProfileStatsPayload>(initialStats);
  const lastFetchRef = useRef<number>(0);

  const refresh = useCallback(async () => {
    const now = Date.now();
    if (now - lastFetchRef.current < PROFILE_REFRESH_CONFIG.focusThrottleMs) {
      return;
    }
    lastFetchRef.current = now;

    try {
      const res = await fetch('/api/profile-stats', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as ProfileStatsPayload;
      setStats((prev) => mergeWithLastGood(prev, next));
    } catch {
      setStats((prev) => markAllStale(prev));
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    }, PROFILE_REFRESH_CONFIG.pollIntervalMs);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refresh]);

  return stats;
}
