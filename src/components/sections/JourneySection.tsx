'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Image from 'next/image';
import { useReducedMotion } from 'framer-motion';
import type { Education, Profile } from '@/types';
import Container from '@/components/ui/Container';
import { MapPin, Award, History } from 'lucide-react';
import {
  activeYear,
  dateRange,
  sortEducationNewestFirst,
} from '@/lib/utils/educationTimeline';

interface JourneySectionProps {
  education?: Education[];
  // Passed from page.tsx; unused in this section
  profile?: Profile | null;
}

const DIGIT_DELAYS_MS = [0, 40, 80, 120];

// Warm ambient glow positions per entry index (cross-faded via opacity only)
const GLOW_GRADIENTS = [
  'radial-gradient(62% 55% at 18% 28%, rgba(212, 128, 66, 0.14) 0%, transparent 70%), radial-gradient(50% 45% at 85% 78%, rgba(11, 118, 88, 0.10) 0%, transparent 70%)',
  'radial-gradient(60% 55% at 80% 62%, rgba(214, 152, 82, 0.14) 0%, transparent 70%), radial-gradient(48% 44% at 16% 24%, rgba(180, 118, 84, 0.09) 0%, transparent 70%)',
  'radial-gradient(62% 55% at 22% 70%, rgba(206, 162, 78, 0.14) 0%, transparent 70%), radial-gradient(50% 45% at 82% 28%, rgba(11, 118, 88, 0.09) 0%, transparent 70%)',
];

function OdometerDigit({
  digit,
  delayMs,
  reduced,
}: {
  digit: number;
  delayMs: number;
  reduced: boolean;
}) {
  return (
    <span
      className="relative inline-block overflow-hidden"
      style={{ width: '0.62em', height: '1em', verticalAlign: 'bottom' }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 flex flex-col"
        style={{
          transform: `translateY(-${digit * 10}%)`,
          transition: reduced
            ? 'none'
            : `transform 900ms cubic-bezier(0.65, 0, 0.2, 1) ${delayMs}ms`,
        }}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="block text-center leading-none" style={{ height: '1em' }}>
            {i}
          </span>
        ))}
      </span>
    </span>
  );
}

function RollingYear({ year, reduced }: { year: number; reduced: boolean }) {
  const digits = year.toString().padStart(4, '0').split('').map(Number);
  return (
    <span aria-label={`Year ${year}`}>
      {digits.map((d, i) => (
        <OdometerDigit
          key={i}
          digit={d}
          delayMs={DIGIT_DELAYS_MS[i] ?? 0}
          reduced={reduced}
        />
      ))}
    </span>
  );
}

export default function JourneySection({ education = [] }: JourneySectionProps) {
  const reduced = useReducedMotion() ?? false;
  const entries = useMemo(() => sortEducationNewestFirst(education), [education]);
  const total = entries.length;

  const [activeIdx, setActiveIdx] = useState(0);
  const entryRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (total === 0) return;
    const observers: IntersectionObserver[] = [];

    entryRefs.current.forEach((el, idx) => {
      if (!el) return;
      const obs = new IntersectionObserver(
        (observed) => {
          if (observed[0]?.isIntersecting) {
            setActiveIdx(idx);
          }
        },
        { threshold: 0.45, rootMargin: '-20% 0px -30% 0px' }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, [total]);

  const setRef = useCallback(
    (idx: number) => (el: HTMLElement | null) => {
      entryRefs.current[idx] = el;
    },
    []
  );

  if (total === 0) {
    return (
      <section
        id="education"
        aria-label="Academic & Development Journey"
        className="py-20 border-t border-[var(--line)] bg-[var(--background)]"
      >
        <Container>
          <p className="text-sm text-[var(--muted)]">No education entries yet.</p>
        </Container>
      </section>
    );
  }

  const safeIdx = Math.min(activeIdx, total - 1);
  const active = entries[safeIdx];
  const year = active ? activeYear(active) : null;
  const range = active ? dateRange(active) : '';
  const counter = `${String(safeIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  const progress = total > 1 ? safeIdx / (total - 1) : 1;

  return (
    <section
      id="education"
      aria-label="Academic & Development Journey"
      className="relative overflow-x-clip border-t border-[var(--line)] bg-[var(--background)]"
    >
      {/* Ambient shifting warm glow (sticky viewport layer, opacity-only transitions) */}
      <div
        className="sticky top-0 h-[100svh] -mb-[100svh] pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {entries.map((entry, idx) => (
          <div
            key={entry.id ?? idx}
            className="absolute inset-0"
            style={{
              backgroundImage: GLOW_GRADIENTS[idx % GLOW_GRADIENTS.length],
              opacity: safeIdx === idx ? 1 : 0,
              transition: reduced ? 'none' : 'opacity 1200ms ease',
            }}
          />
        ))}
      </div>

      <Container className="relative z-10 py-6 lg:py-0">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 items-start">
          {/* Left column: sticky full-height on desktop, sticky compact header on mobile */}
          <div className="reveal sticky top-16 z-20 -mx-4 px-4 pt-3 pb-3 bg-[var(--background)]/95 backdrop-blur-sm border-b border-[var(--line)] lg:top-0 lg:mx-0 lg:px-0 lg:py-0 lg:h-[100svh] lg:flex lg:flex-col lg:justify-center lg:bg-transparent lg:backdrop-blur-none lg:border-b-0">
            <span className="hidden lg:inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[var(--muted)] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7658]" aria-hidden="true" />
              Academic &amp; Development Journey
            </span>

            <h2 className="text-2xl lg:text-5xl font-bold tracking-[-0.035em] leading-[0.98] text-[var(--foreground)] lg:mt-2.5">
              Let&apos;s go back in time.
            </h2>

            {year !== null && (
              <div
                className="font-bold tabular-nums leading-none text-[var(--foreground)] select-none mt-1.5 lg:mt-6 text-5xl sm:text-6xl lg:text-[clamp(5.5rem,9.5vw,9.5rem)]"
                style={{ letterSpacing: '-0.06em' }}
              >
                <RollingYear year={year} reduced={reduced} />
              </div>
            )}

            {range && (
              <p className="mt-1 lg:mt-3 font-mono text-[11px] lg:text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {range}
              </p>
            )}

            <div className="mt-2.5 lg:mt-6 flex items-center gap-3 w-full max-w-[16rem]">
              <History
                className="w-4 h-4 text-[var(--muted)] shrink-0"
                aria-hidden="true"
                style={{
                  transform: reduced ? 'none' : `rotate(${-progress * 360}deg)`,
                  transition: reduced ? 'none' : 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
              <span className="font-mono text-xs lg:text-sm font-semibold tabular-nums text-[var(--foreground)] shrink-0">
                {counter}
              </span>
              <div
                className="relative flex-1 h-[2px] rounded-full bg-[var(--line)] overflow-hidden"
                role="progressbar"
                aria-valuenow={safeIdx + 1}
                aria-valuemin={1}
                aria-valuemax={total}
                aria-label="Timeline progress"
              >
                <span
                  className="absolute inset-0 rounded-full bg-[#0B7658]"
                  style={{
                    transformOrigin: '0 50%',
                    transform: `scaleX(${progress})`,
                    transition: reduced ? 'none' : 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right column: vertical rail, filled tail, sticky glowing dot, and dynamic entries */}
          <div className="relative pt-4 pb-8 lg:pt-[22vh] lg:pb-[10vh]">
            {/* Base vertical rail */}
            <div
              className="absolute left-[7px] top-6 bottom-6 lg:top-[22vh] lg:bottom-[10vh] w-[2px] rounded-full bg-[var(--line)]"
              aria-hidden="true"
            />

            {/* Filled rail tail extending upward from the sticky dot */}
            <div
              className="absolute left-[7px] top-6 bottom-6 lg:top-[22vh] lg:bottom-[10vh] w-[2px] overflow-clip pointer-events-none"
              aria-hidden="true"
            >
              <div
                className="sticky top-[50svh] w-[2px] h-0"
              >
                <div className="w-[2px] h-[200vh] -translate-y-full bg-[var(--foreground)]/70" />
              </div>
            </div>

            {/* Sticky glowing dot tracking scroll progress along the rail */}
            <div
              className="absolute left-0 top-6 bottom-6 lg:top-[22vh] lg:bottom-[10vh] w-4 pointer-events-none z-10"
              aria-hidden="true"
            >
              <span
                className="sticky top-[calc(50svh-7px)] block w-3.5 h-3.5 rounded-full bg-[#0B7658] mx-auto"
                style={{
                  boxShadow:
                    '0 0 0 4px var(--background), 0 0 0 6px rgba(11,118,88,0.3), 0 0 14px 4px rgba(11,118,88,0.38)',
                }}
              />
            </div>

            <ol className="stagger list-none m-0 pl-9 lg:pl-11">
              {entries.map((edu, idx) => {
                const isActive = idx === safeIdx;
                const entryRange = dateRange(edu);

                return (
                  <li key={edu.id ?? idx} className="py-7 lg:py-12">
                    <article
                      ref={setRef(idx)}
                      style={{
                        opacity: reduced || isActive ? 1 : 0.42,
                        transition: reduced ? 'none' : 'opacity 450ms ease',
                      }}
                    >
                      {entryRange && (
                        <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)] mb-2.5">
                          {entryRange}
                        </p>
                      )}

                      <div className="flex items-start gap-3.5">
                        {edu.logoUrl && (
                          <div className="shrink-0 w-10 h-10 rounded-lg overflow-hidden border border-[var(--line)] bg-[var(--surface)] mt-0.5">
                            <Image
                              src={edu.logoUrl}
                              alt={`${edu.institution} logo`}
                              width={40}
                              height={40}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <h3 className="text-xl sm:text-2xl lg:text-[1.9rem] font-semibold tracking-[-0.02em] leading-[1.12] text-[var(--foreground)]">
                            {edu.degree}
                            {edu.fieldOfStudy && edu.fieldOfStudy !== edu.degree && (
                              <span className="font-normal text-[var(--muted)]">
                                {' '}
                                — {edu.fieldOfStudy}
                              </span>
                            )}
                          </h3>

                          {edu.institution && (
                            <p className="mt-1 text-base font-medium text-[var(--foreground)]/75">
                              {edu.institution}
                            </p>
                          )}
                        </div>
                      </div>

                      {edu.description && (
                        <p className="mt-3.5 text-sm sm:text-base text-[var(--muted)] leading-relaxed max-w-[52ch]">
                          {edu.description}
                        </p>
                      )}

                      {(edu.location || edu.grade) && (
                        <div className="mt-4 flex flex-wrap gap-2 text-xs">
                          {edu.location && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--chip-bg)] border border-[var(--line)] text-[var(--muted)]">
                              <MapPin className="w-3 h-3 text-[#0B7658]" aria-hidden="true" />
                              {edu.location}
                            </span>
                          )}
                          {edu.grade && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0B7658]/10 text-[#0B7658] font-mono font-medium">
                              <Award className="w-3 h-3" aria-hidden="true" />
                              {edu.grade}
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </Container>
    </section>
  );
}
