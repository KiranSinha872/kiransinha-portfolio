'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  className?: string;
}

export default function AnimatedNumber({ value, className }: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? Math.round(value) : 0;
  const [display, setDisplay] = useState(safeTarget);
  const prevTargetRef = useRef<number>(safeTarget);
  const hasAnimatedInViewRef = useRef(false);
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      prevTargetRef.current = safeTarget;
      hasAnimatedInViewRef.current = true;
      const raf = requestAnimationFrame(() => setDisplay(safeTarget));
      return () => cancelAnimationFrame(raf);
    }

    let rafId = 0;
    const animateFrom = (from: number, to: number) => {
      if (from === to) {
        setDisplay(to);
        return;
      }
      const duration = 650;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(Math.round(from + (to - from) * eased));
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        }
      };
      rafId = requestAnimationFrame(step);
    };

    if (hasAnimatedInViewRef.current) {
      const from = prevTargetRef.current;
      prevTargetRef.current = safeTarget;
      animateFrom(from, safeTarget);
      return () => cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          hasAnimatedInViewRef.current = true;
          prevTargetRef.current = safeTarget;
          animateFrom(0, safeTarget);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    const observe = () => observer.observe(el);
    if (document.documentElement.dataset.loading === 'false') observe();
    else document.addEventListener('intro-complete', observe, { once: true });
    return () => {
      document.removeEventListener('intro-complete', observe);
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [safeTarget]);

  return (
    <span ref={spanRef} className={className}>
      {display.toLocaleString('en-IN')}
    </span>
  );
}
