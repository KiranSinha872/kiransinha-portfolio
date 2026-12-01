'use client';

import React, { useSyncExternalStore } from 'react';
import type { Profile } from '@/types';
import { ExternalLink, Info } from 'lucide-react';
import Container from '@/components/ui/Container';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { useTheme } from '@/components/theme/ThemeProvider';
import { resolveProfileAccounts } from '@/config/profiles';
import { getCodeforcesRankColor } from '@/lib/profile-stats/codeforces';
import { formatFreshnessLabel } from '@/lib/profile-stats/format';
import type { ProfileStatsPayload } from '@/lib/profile-stats/types';

const emptySubscribe = () => () => {};

interface CodingProfilesSectionProps {
  profile?: Profile | null;
  stats: ProfileStatsPayload;
}

function CardUnavailable({ message }: { message?: string }) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-xs text-[var(--muted)]">
      {message || 'Stats temporarily unavailable'}
    </div>
  );
}

const CARD_CLASS =
  'group flex flex-col justify-between p-5 sm:p-6 rounded-2xl border border-[var(--line)] bg-[var(--background)] hover:border-[#0B7658]/50 hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.985] transition-all duration-200 min-h-[250px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]';

export default function CodingProfilesSection({ profile, stats }: CodingProfilesSectionProps) {
  const accounts = resolveProfileAccounts(profile);
  const { mode } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = mounted && mode === 'dark';

  const lc = stats.leetcode;
  const cf = stats.codeforces;
  const cc = stats.codechef;
  const gh = stats.github;

  return (
    <section
      id="profiles"
      className="scroll-mt-24 py-20 sm:py-28 bg-[var(--surface)] text-[var(--foreground)] border-b border-[var(--line)] transition-colors duration-250 relative overflow-hidden"
    >
      <Container>
        <div className="pb-10 border-b border-[var(--line)]">
          <div className="flex items-center gap-2 mb-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0B7658] font-bold">
              [ 03 / PROFILES ]
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#0B7658] animate-pulse" />
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[var(--foreground)]">
            Coding Profiles
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[var(--muted)] max-w-xl">
            Live competitive programming ratings, problem counts, and contribution activity synced from each platform.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* LeetCode Card */}
          <a
            href={accounts.leetcode.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open LeetCode profile (opens in a new tab)"
            className={CARD_CLASS}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 p-1.5 group-hover:scale-105 transition-transform">
                    {/* Soft circular backing in dark mode so the black bracket stays legible */}
                    <span
                      className={`w-7 h-7 flex items-center justify-center rounded-full ${
                        isDark ? 'bg-white/95 p-1' : ''
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={accounts.leetcode.icon}
                        alt=""
                        width={24}
                        height={24}
                        className="w-full h-full object-contain"
                      />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--foreground)] tracking-tight">
                      LeetCode
                    </h3>
                    <span className="text-xs font-mono text-[#0B7658] font-semibold block truncate">
                      @{accounts.leetcode.handle}
                    </span>
                  </div>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[var(--muted)] group-hover:text-[#0B7658] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>

              {lc.data ? (
                <div className="mt-5">
                  <div className="text-3xl sm:text-4xl font-black tracking-tight text-[var(--foreground)] tnum">
                    <AnimatedNumber value={lc.data.totalSolved} />
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)] mt-1">
                    Problems Solved
                  </p>
                  {lc.data.recentBadge && (
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)]/80 px-3 py-2">
                      {lc.data.recentBadge.icon && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={lc.data.recentBadge.icon}
                          alt=""
                          width={24}
                          height={24}
                          loading="lazy"
                          className="w-6 h-6 rounded object-contain shrink-0"
                        />
                      )}
                      <span className="text-xs font-medium text-[var(--foreground)] truncate">
                        {lc.data.recentBadge.name}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <CardUnavailable />
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[var(--line)]/60 flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]">
              <span className="truncate">{formatFreshnessLabel(lc.updatedAt, lc.isStale)}</span>
              <span className="shrink-0 inline-flex items-center gap-1 group-hover:text-[#0B7658] transition-colors">
                <span>View Profile</span>
                <span className="group-hover:translate-x-0.5 transition-transform text-[#0B7658]">
                  ↗
                </span>
              </span>
            </div>
          </a>

          {/* Codeforces Card */}
          <a
            href={accounts.codeforces.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Codeforces profile (opens in a new tab)"
            className={CARD_CLASS}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 p-2 group-hover:scale-105 transition-transform">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={accounts.codeforces.icon}
                      alt=""
                      width={24}
                      height={24}
                      className="w-6 h-6 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--foreground)] tracking-tight">
                      Codeforces
                    </h3>
                    <span className="text-xs font-mono text-[#0B7658] font-semibold block truncate">
                      @{accounts.codeforces.handle}
                    </span>
                  </div>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[var(--muted)] group-hover:text-[#0B7658] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>

              {cf.data ? (
                <div className="mt-5">
                  <div
                    className="text-3xl sm:text-4xl font-black tracking-tight tnum"
                    style={{ color: getCodeforcesRankColor(cf.data.rank) }}
                  >
                    <AnimatedNumber value={cf.data.rating} />
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)] mt-1">
                    Current Rating · {cf.data.rank}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-[var(--muted)]">
                        Max
                      </span>
                      <span className="font-bold text-[var(--foreground)] tnum">
                        {cf.data.maxRating}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-[var(--muted)]">
                        Solved
                      </span>
                      <span className="font-bold text-[var(--foreground)] tnum">
                        {cf.data.problemsSolved}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-[var(--muted)]">
                        Contests
                      </span>
                      <span className="font-bold text-[var(--foreground)] tnum">
                        {cf.data.contestsGiven}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <CardUnavailable />
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[var(--line)]/60 flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]">
              <span className="truncate">{formatFreshnessLabel(cf.updatedAt, cf.isStale)}</span>
              <span className="shrink-0 inline-flex items-center gap-1 group-hover:text-[#0B7658] transition-colors">
                <span>View Profile</span>
                <span className="group-hover:translate-x-0.5 transition-transform text-[#0B7658]">
                  ↗
                </span>
              </span>
            </div>
          </a>

          {/* CodeChef Card */}
          <a
            href={accounts.codechef.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open CodeChef profile (opens in a new tab)"
            className={CARD_CLASS}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 p-1.5 group-hover:scale-105 transition-transform">
                    <span
                      className={`w-7 h-7 flex items-center justify-center rounded-full ${
                        isDark ? 'bg-white/90 p-0.5' : ''
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={accounts.codechef.icon}
                        alt=""
                        width={26}
                        height={26}
                        className="w-full h-full object-contain"
                      />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--foreground)] tracking-tight">
                      CodeChef
                    </h3>
                    <span className="text-xs font-mono text-[#0B7658] font-semibold block truncate">
                      @{accounts.codechef.handle}
                    </span>
                  </div>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[var(--muted)] group-hover:text-[#0B7658] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>

              {cc.data ? (
                <div className="mt-5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl sm:text-4xl font-black tracking-tight text-[var(--foreground)] tnum">
                      <AnimatedNumber value={cc.data.rating} />
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--foreground)]">
                      {cc.data.division}
                    </span>
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)] mt-1">
                    Current Rating
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-[var(--muted)]">
                        Highest
                      </span>
                      <span className="font-bold text-[var(--foreground)] tnum">
                        {cc.data.highestRating}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-[var(--muted)]">
                        Contests
                      </span>
                      <span className="font-bold text-[var(--foreground)] tnum">
                        {cc.data.contestsParticipated}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <CardUnavailable />
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[var(--line)]/60 flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]">
              <span className="truncate">{formatFreshnessLabel(cc.updatedAt, cc.isStale)}</span>
              <span className="shrink-0 inline-flex items-center gap-1 group-hover:text-[#0B7658] transition-colors">
                <span>View Profile</span>
                <span className="group-hover:translate-x-0.5 transition-transform text-[#0B7658]">
                  ↗
                </span>
              </span>
            </div>
          </a>

          {/* GitHub Card */}
          <a
            href={accounts.github.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open GitHub profile (opens in a new tab)"
            className={CARD_CLASS}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 p-2 group-hover:scale-105 transition-transform">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={accounts.github.icon}
                      alt=""
                      width={24}
                      height={24}
                      style={{ filter: isDark ? 'invert(1)' : undefined }}
                      className="w-6 h-6 object-contain transition-[filter] duration-200"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--foreground)] tracking-tight">
                      GitHub
                    </h3>
                    <span className="text-xs font-mono text-[#0B7658] font-semibold block truncate">
                      @{accounts.github.handle}
                    </span>
                  </div>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[var(--muted)] group-hover:text-[#0B7658] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>

              {gh.data ? (
                <div className="mt-5">
                  <div className="text-3xl sm:text-4xl font-black tracking-tight text-[var(--foreground)] tnum">
                    <AnimatedNumber value={gh.data.totalContributions} />
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)] mt-1">
                    Contributions (Last Year)
                  </p>
                  <div
                    className="mt-4 flex items-center justify-between rounded-xl bg-[var(--surface)] border border-[var(--line)]/80 px-3 py-2 text-xs"
                    title={`Longest streak computed over ${gh.data.periodStart} to ${gh.data.periodEnd}`}
                  >
                    <span className="text-[var(--muted)] font-mono uppercase text-[10px] flex items-center gap-1">
                      Longest Streak
                      <Info className="w-3 h-3" aria-hidden="true" />
                    </span>
                    <span className="font-bold text-[var(--foreground)] tnum">
                      {gh.data.longestStreak} days
                    </span>
                  </div>
                </div>
              ) : (
                <CardUnavailable />
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[var(--line)]/60 flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]">
              <span className="truncate">{formatFreshnessLabel(gh.updatedAt, gh.isStale)}</span>
              <span className="shrink-0 inline-flex items-center gap-1 group-hover:text-[#0B7658] transition-colors">
                <span>View Profile</span>
                <span className="group-hover:translate-x-0.5 transition-transform text-[#0B7658]">
                  ↗
                </span>
              </span>
            </div>
          </a>
        </div>
      </Container>
    </section>
  );
}
