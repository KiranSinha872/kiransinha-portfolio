'use client';

import React from 'react';
import type { Profile } from '@/types';
import { ExternalLink, GitPullRequest, GitMerge } from 'lucide-react';
import Container from '@/components/ui/Container';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { resolveProfileAccounts } from '@/config/profiles';
import { formatFreshnessLabel } from '@/lib/profile-stats/format';
import type { ExternalPullRequest, ProfileStatsPayload } from '@/lib/profile-stats/types';

interface OpenSourceSectionProps {
  profile?: Profile | null;
  stats: ProfileStatsPayload;
}

const STATUS_STYLES: Record<ExternalPullRequest['status'], string> = {
  merged: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30',
  open: 'bg-emerald-500/10 text-[#0B7658] dark:text-emerald-400 border-emerald-500/30',
  closed: 'bg-stone-500/10 text-[var(--muted)] border-[var(--line)]',
};

function formatPrDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export default function OpenSourceSection({ profile, stats }: OpenSourceSectionProps) {
  const accounts = resolveProfileAccounts(profile);
  const os = stats.opensource;
  const viewAllUrl = `https://github.com/pulls?q=${encodeURIComponent(
    `is:pr author:${accounts.github.handle} -user:${accounts.github.handle}`
  )}`;

  return (
    <section
      id="open-source"
      className="scroll-mt-24 py-20 sm:py-28 bg-[var(--background)] text-[var(--foreground)] border-b border-[var(--line)] transition-colors duration-250"
    >
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[var(--line)]">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0B7658] font-bold">
                [ 04 / OPEN SOURCE ]
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[var(--foreground)]">
              Open Source Contributions
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--muted)] max-w-xl">
              Pull requests opened in external repositories outside my own account.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <a
              href={viewAllUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[#0B7658]/60 text-xs font-mono font-semibold text-[var(--foreground)] transition-colors"
            >
              <span>View all on GitHub</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#0B7658]" />
            </a>
            <span className="text-[11px] font-mono text-[var(--muted)]">
              {formatFreshnessLabel(os.updatedAt, os.isStale)}
            </span>
          </div>
        </div>

        {os.data ? (
          <>
            {/* Two Headline Numbers */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div className="p-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
                    Pull Requests Raised
                  </p>
                  <div className="mt-2 text-4xl sm:text-5xl font-black tracking-tight text-[var(--foreground)] tnum">
                    <AnimatedNumber value={os.data.prsRaised} />
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[var(--background)] border border-[var(--line)] flex items-center justify-center text-[#0B7658]">
                  <GitPullRequest className="w-6 h-6" />
                </div>
              </div>

              <div className="p-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
                    Pull Requests Merged
                  </p>
                  <div className="mt-2 text-4xl sm:text-5xl font-black tracking-tight text-[var(--foreground)] tnum">
                    <AnimatedNumber value={os.data.prsMerged} />
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[var(--background)] border border-[var(--line)] flex items-center justify-center text-purple-500">
                  <GitMerge className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Latest External PRs (max 6) */}
            <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] divide-y divide-[var(--line)] overflow-hidden">
              {os.data.recentPrs.slice(0, 6).map((pr) => (
                <a
                  key={`${pr.repo}#${pr.number}`}
                  href={pr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-[var(--background)]/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-mono text-[var(--muted)]">
                      <span className="font-semibold text-[var(--foreground)]">{pr.repo}</span>
                      <span>#{pr.number}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[var(--foreground)] group-hover:text-[#0B7658] transition-colors truncate">
                      {pr.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold uppercase border ${STATUS_STYLES[pr.status]}`}
                    >
                      {pr.status}
                    </span>
                    <span className="text-xs font-mono text-[var(--muted)] tnum">
                      {formatPrDate(pr.date)}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--muted)] group-hover:text-[#0B7658] transition-colors" />
                  </div>
                </a>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            Open source pull request stats are temporarily unavailable.
          </div>
        )}
      </Container>
    </section>
  );
}
