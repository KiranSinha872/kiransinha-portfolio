-- Proposed migration: cache last successful live stats per coding platform
-- Run manually in Supabase SQL Editor or via `supabase db push` after review.

CREATE TABLE IF NOT EXISTS public.profile_stats_cache (
  platform TEXT PRIMARY KEY CHECK (platform IN ('leetcode', 'codeforces', 'codechef', 'github', 'opensource')),
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profile_stats_cache ENABLE ROW LEVEL SECURITY;

-- Public read access so SSR and API routes can read last good snapshots
DROP POLICY IF EXISTS "Public read profile_stats_cache" ON public.profile_stats_cache;
CREATE POLICY "Public read profile_stats_cache"
  ON public.profile_stats_cache
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Server-side writes use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS) or authenticated admin
DROP POLICY IF EXISTS "Admin write profile_stats_cache" ON public.profile_stats_cache;
CREATE POLICY "Admin write profile_stats_cache"
  ON public.profile_stats_cache
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
