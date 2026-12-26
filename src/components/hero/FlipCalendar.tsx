'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

// Single source of truth — only this array changes if a role is added/removed
export const ROLES = [
  'Aspiring Software Engineer',
  'Full Stack Developer',
  'Problem Solver',
  'AI/ML Student',
] as const;

// Timing constants — tune here, nowhere else
const TIMING = {
  autoMs: 2600,    // pause between auto-advances
  flipMs: 500,     // flip animation duration (must match CSS transition)
  initialMs: 2400, // first flip delay on mount
} as const;

export default function FlipCalendar() {
  const total = ROLES.length;

  const [onPhone, setOnPhone] = useState(false);
  const [index, setIndex] = useState(0);
  // isFlipping as a ref so the advance closure never reads stale state
  const isFlippingRef = useRef(false);
  // mirror to state only for CSS classes — avoids stale-closure bugs
  const [flipping, setFlipping] = useState(false);

  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceRef   = useRef<() => void>(() => {});
  // track hidden-tab state without re-rendering
  const hiddenRef    = useRef(false);

  const clearTimers = () => {
    if (autoTimerRef.current) { clearTimeout(autoTimerRef.current); autoTimerRef.current = null; }
    if (animTimerRef.current) { clearTimeout(animTimerRef.current); animTimerRef.current = null; }
  };

  const scheduleNext = useCallback(() => {
    if (window.matchMedia('(max-width: 767px)').matches) return;
    autoTimerRef.current = setTimeout(() => {
      if (!hiddenRef.current) advanceRef.current();
    }, TIMING.autoMs);
  }, []);

  const advance = useCallback(() => {
    if (isFlippingRef.current) return;   // ref guard — never stale
    isFlippingRef.current = true;
    setFlipping(true);
    clearTimers();

    animTimerRef.current = setTimeout(() => {
      setIndex((prev) => (prev + 1) % total);
      isFlippingRef.current = false;
      setFlipping(false);
      scheduleNext();
    }, TIMING.flipMs);
  }, [total, scheduleNext]);

  // Keep advanceRef current so timers always call the latest closure
  useEffect(() => { advanceRef.current = advance; }, [advance]);

  // Mount: start auto-timer; unmount: cancel everything (Strict Mode safe)
  useEffect(() => {
    // On phones the pill stays on Software Engineer until the visitor taps it.
    const phone = window.matchMedia('(max-width: 767px)');
    const start = () => {
      setOnPhone(phone.matches);
      clearTimers();
      isFlippingRef.current = false;
      setFlipping(false);
      if (phone.matches) setIndex(0);
      else autoTimerRef.current = setTimeout(() => advanceRef.current(), TIMING.initialMs);
    };
    phone.addEventListener('change', start);
    if (document.documentElement.dataset.loading === 'false') start();
    else document.addEventListener('intro-complete', start, { once: true });
    return () => {
      phone.removeEventListener('change', start);
      document.removeEventListener('intro-complete', start);
      clearTimers();
    };
  }, []);

  // Pause on hidden tab, resume on visible — prevents burst of flips on return
  useEffect(() => {
    const onVisibility = () => {
      hiddenRef.current = document.hidden;
      if (!document.hidden && !isFlippingRef.current && document.documentElement.dataset.loading === 'false') {
        // resume: schedule next advance from now (no burst)
        clearTimers();
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [scheduleNext]);

  // Derived display values
  const label = (i: number) => onPhone && i === 0 ? 'Software Engineer' : ROLES[i];
  const currentRole = label(index);
  const nextRole = label((index + 1) % total);
  const pad = (n: number) => String(n).padStart(2, '0');
  const currentCount = `${pad(index + 1)} / ${pad(total)}`;
  const nextCount    = `${pad((index + 1) % total + 1)} / ${pad(total)}`;

  return (
    <div
      onClick={advance}
      className="hero-role inline-block align-middle cursor-pointer select-none group perspective-[800px]"
      title="Click to advance to next role"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advance();
        }
      }}
      aria-label={`Role: ${currentRole} (${currentCount}). Press enter or click to advance.`}
    >
      {/* Paper Card - Tactile ivory paper with crisp dark ink */}
      <div className="role-card relative inline-flex flex-col rounded-2xl border border-[#D5CFC7] bg-gradient-to-b from-[#FBF9F5] via-[#F4EFE6] to-[#EAE3D8] shadow-[0_6px_18px_rgba(0,0,0,0.12),0_1px_3px_rgba(0,0,0,0.08)] px-5 py-3 sm:px-6 sm:py-3.5 transition-transform duration-300 group-hover:-translate-y-0.5">
        {/* Top Wire Spiral Rings */}
        <div className="absolute -top-2.5 inset-x-0 flex items-center justify-around px-4 pointer-events-none" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="w-2 h-4 rounded-full bg-gradient-to-b from-[#9C9288] via-[#5C544E] to-[#2B2724] shadow-sm border-t border-white/40"
            />
          ))}
        </div>

        {/* Calendar Body */}
        <div className="role-body flex items-center justify-between gap-6 sm:gap-8 mt-1">
          {/* Animated Role Text - Large and bold dark ink */}
          <div className="role-label relative h-8 sm:h-9 overflow-hidden min-w-[240px] sm:min-w-[320px]">
            <span
              className={`block text-lg sm:text-2xl font-bold text-[#161616] tracking-tight whitespace-nowrap transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                flipping ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'
              }`}
            >
              {currentRole}
            </span>
            <span
              className={`absolute inset-0 block text-lg sm:text-2xl font-bold text-[#161616] tracking-tight whitespace-nowrap transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                flipping ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
              }`}
              aria-hidden="true"
            >
              {nextRole}
            </span>
          </div>

          {/* Odometer Counter — driven by same flipping flag, in sync with text */}
          <div className="relative h-5 overflow-hidden font-mono text-xs sm:text-sm font-semibold text-[#5C5650] select-none shrink-0 border-l border-[#D5CFC7] pl-3.5">
            <span
              className={`block transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                flipping ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'
              }`}
            >
              {currentCount}
            </span>
            <span
              className={`absolute inset-0 pl-3.5 block transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                flipping ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
              }`}
              aria-hidden="true"
            >
              {nextCount}
            </span>
          </div>
        </div>

        {/* Paper fold bottom edge shadow */}
        <div className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#D0C8BF] rounded-b-2xl pointer-events-none" aria-hidden="true" />
      </div>
    </div>
  );
}
