'use client';

import { inView } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function ScrollReveals() {
  const path = usePathname();
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;

    // Only animate once the item enters. Server HTML always starts readable.
    const items = document.querySelectorAll<HTMLElement>('main .reveal, main .stagger > *');
    const counts = new Map<Element, number>();
    for (const item of items) {
      const parent = item.parentElement!;
      const index = counts.get(parent) ?? 0;
      counts.set(parent, index + 1);
      // Restart the cascade in large grids instead of queueing several seconds of delay.
      if (!item.style.getPropertyValue('--delay')) item.style.setProperty('--delay', (index % 7) * 70 + 'ms');
    }
    return inView(items, item => {
      if (!reduced.matches) item.classList.add('entered');
    });
  }, [path]);
  return null;
}
