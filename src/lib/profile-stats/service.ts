import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { PROFILE_REFRESH_CONFIG, resolveProfileAccounts } from '@/config/profiles';
import type { Profile } from '@/types';
import { fetchLeetCodeStats } from './leetcode';
import { fetchCodeforcesStats } from './codeforces';
import { fetchCodeChefStats } from './codechef';
import { fetchGitHubStats, fetchOpenSourceStats } from './github';
import type {
  CodeChefStats,
  CodeforcesStats,
  GitHubStats,
  LeetCodeStats,
  OpenSourceStats,
  PlatformKey,
  PlatformResult,
  ProfileStatsPayload,
} from './types';

interface CacheRecord {
  platform: PlatformKey;
  payload: unknown;
  updatedAt: string;
}

const ALL_PLATFORMS: PlatformKey[] = [
  'leetcode',
  'codeforces',
  'codechef',
  'github',
  'opensource',
];

const globalForStats = globalThis as unknown as {
  __profileStatsMemory?: Partial<Record<PlatformKey, CacheRecord>>;
  __profileStatsRefreshPromise?: Promise<void> | null;
};

function getMemoryStore(): Partial<Record<PlatformKey, CacheRecord>> {
  if (!globalForStats.__profileStatsMemory) {
    globalForStats.__profileStatsMemory = {};
  }
  return globalForStats.__profileStatsMemory;
}

function getSupabaseReadClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false } });
}

function getSupabaseWriteClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseClient(url, serviceKey, { auth: { persistSession: false } });
}

async function readSnapshots(): Promise<Partial<Record<PlatformKey, CacheRecord>>> {
  const memory = getMemoryStore();
  const client = getSupabaseReadClient();
  if (!client) return { ...memory };

  try {
    const { data, error } = await client
      .from('profile_stats_cache')
      .select('platform, payload, updated_at');

    if (error || !data) {
      return { ...memory };
    }

    const merged: Partial<Record<PlatformKey, CacheRecord>> = { ...memory };
    for (const row of data as Array<{ platform: PlatformKey; payload: unknown; updated_at: string }>) {
      const mem = merged[row.platform];
      if (!mem || new Date(row.updated_at).getTime() > new Date(mem.updatedAt).getTime()) {
        merged[row.platform] = {
          platform: row.platform,
          payload: row.payload,
          updatedAt: row.updated_at,
        };
      }
    }
    return merged;
  } catch {
    return { ...memory };
  }
}

async function writeSnapshot(platform: PlatformKey, payload: unknown, updatedAt: string) {
  getMemoryStore()[platform] = { platform, payload, updatedAt };

  const client = getSupabaseWriteClient();
  if (!client) return;

  try {
    await client.from('profile_stats_cache').upsert({
      platform,
      payload,
      updated_at: updatedAt,
    });
  } catch {
    // Table may not be migrated yet; memory cache still holds the snapshot
  }
}

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Request timed out')), timeoutMs);
  try {
    return await fn(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : 'Fetch failed';
  // Never leak tokens or internal secrets in error strings
  return msg.replace(/gh[ps]_[A-Za-z0-9_]+/g, '[redacted]').slice(0, 120);
}

async function refreshAllPlatforms(
  profile?: Profile | null,
  existingSnapshots?: Partial<Record<PlatformKey, CacheRecord>>
): Promise<ProfileStatsPayload> {
  const accounts = resolveProfileAccounts(profile);
  const snapshots = existingSnapshots ?? (await readSnapshots());
  const timeout = PROFILE_REFRESH_CONFIG.requestTimeoutMs;

  const settled = await Promise.allSettled([
    withTimeout((s) => fetchLeetCodeStats(accounts.leetcode.handle, s), timeout),
    withTimeout((s) => fetchCodeforcesStats(accounts.codeforces.handle, s), timeout),
    withTimeout((s) => fetchCodeChefStats(accounts.codechef.handle, s), timeout),
    withTimeout((s) => fetchGitHubStats(accounts.github.handle, s), timeout),
    withTimeout((s) => fetchOpenSourceStats(accounts.github.handle, s), timeout),
  ]);

  const nowIso = new Date().toISOString();

  const resolvePlatform = async <T>(
    idx: number,
    key: PlatformKey
  ): Promise<PlatformResult<T>> => {
    const outcome = settled[idx];
    if (outcome.status === 'fulfilled') {
      await writeSnapshot(key, outcome.value, nowIso);
      return {
        data: outcome.value as T,
        updatedAt: nowIso,
        isStale: false,
      };
    }

    const fallback = snapshots[key];
    return {
      data: (fallback?.payload as T) ?? null,
      updatedAt: fallback?.updatedAt ?? null,
      isStale: Boolean(fallback),
      error: sanitizeError(outcome.reason),
    };
  };

  const [leetcode, codeforces, codechef, github, opensource] = await Promise.all([
    resolvePlatform<LeetCodeStats>(0, 'leetcode'),
    resolvePlatform<CodeforcesStats>(1, 'codeforces'),
    resolvePlatform<CodeChefStats>(2, 'codechef'),
    resolvePlatform<GitHubStats>(3, 'github'),
    resolvePlatform<OpenSourceStats>(4, 'opensource'),
  ]);

  return {
    leetcode,
    codeforces,
    codechef,
    github,
    opensource,
    generatedAt: nowIso,
  };
}

function buildFromSnapshots(snapshots: Partial<Record<PlatformKey, CacheRecord>>): ProfileStatsPayload {
  const pick = <T>(key: PlatformKey): PlatformResult<T> => {
    const rec = snapshots[key];
    return {
      data: (rec?.payload as T) ?? null,
      updatedAt: rec?.updatedAt ?? null,
      isStale: false,
    };
  };

  return {
    leetcode: pick('leetcode'),
    codeforces: pick('codeforces'),
    codechef: pick('codechef'),
    github: pick('github'),
    opensource: pick('opensource'),
    generatedAt: new Date().toISOString(),
  };
}

function triggerBackgroundRefresh(
  profile?: Profile | null,
  snapshots?: Partial<Record<PlatformKey, CacheRecord>>,
  schedule?: (task: () => Promise<void>) => void
) {
  if (globalForStats.__profileStatsRefreshPromise) return;

  const run = async () => {
    try {
      await refreshAllPlatforms(profile, snapshots);
    } finally {
      globalForStats.__profileStatsRefreshPromise = null;
    }
  };

  if (schedule) {
    schedule(run);
  } else {
    globalForStats.__profileStatsRefreshPromise = run();
  }
}

export async function getProfileStats(
  profile?: Profile | null,
  options?: { forceRefresh?: boolean; schedule?: (task: () => Promise<void>) => void }
): Promise<ProfileStatsPayload> {
  const snapshots = await readSnapshots();
  const now = Date.now();

  const hasAnyCache = ALL_PLATFORMS.some((k) => Boolean(snapshots[k]));
  const needsRefresh =
    options?.forceRefresh ||
    ALL_PLATFORMS.some((k) => {
      const rec = snapshots[k];
      if (!rec) return true;
      return now - new Date(rec.updatedAt).getTime() >= PROFILE_REFRESH_CONFIG.staleAfterMs;
    });

  if (!hasAnyCache || options?.forceRefresh) {
    return refreshAllPlatforms(profile, snapshots);
  }

  if (needsRefresh) {
    triggerBackgroundRefresh(profile, snapshots, options?.schedule);
  }

  return buildFromSnapshots(snapshots);
}
