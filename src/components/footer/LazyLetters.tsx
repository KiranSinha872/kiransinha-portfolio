'use client';
/**
 * Lazy-loads LetterPhysics3D only when the footer nears the viewport.
 * The 3D chunk stays out of the main bundle entirely.
 */
import dynamic from 'next/dynamic';
import React, { useRef, useState, useEffect } from 'react';

const LetterPhysics3D = dynamic(() => import('./LetterPhysics3D'), {
  ssr: false,
  loading: () => (
    <div className="h-[340px] flex items-center justify-center">
      <span className="text-[var(--muted)] text-xs font-mono animate-pulse">
        loading…
      </span>
    </div>
  ),
});

export default function LazyLetters() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          obs.disconnect();
        }
      },
      { rootMargin: '300px' }, // mount 300px before visible
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full">
      {near && <LetterPhysics3D />}
    </div>
  );
}
