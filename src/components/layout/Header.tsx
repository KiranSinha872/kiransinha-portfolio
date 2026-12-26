'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import { sectionLinks } from '@/lib/utils/sectionLinks';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import styles from '@/components/hero/Hero.module.css';
import type { Profile } from '@/types';

const emptySubscribe = () => () => {};



const navLinks = sectionLinks.filter(({ href }) =>
  ['/#about', '/#skills', '/#projects', '/#certifications', '/#contact'].includes(href)
);

interface HeaderProps {
  profile?: Profile | null;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function PublicHeader({ profile }: HeaderProps = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { mode, toggleMode } = useTheme();
  const pathname = usePathname();
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    const hero = document.getElementById('home');
    if (!hero) return;
    const phone = window.matchMedia('(max-width: 767px)');
    // Section links leave 80px above their target for the sticky header.
    const observer = new IntersectionObserver(([entry]) => setOverHero(entry.isIntersecting), {
      rootMargin: '-81px 0px 0px',
    });
    const sync = () => {
      if (phone.matches) observer.observe(hero);
      else observer.disconnect();
    };
    sync();
    phone.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      phone.removeEventListener('change', sync);
    };
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header data-hero={pathname === '/' && overHero} className={`${styles.navbar} sticky top-0 z-40`}>
      <div className={`shell ${styles.navInner} h-16 sm:h-18 flex items-center justify-between gap-3`}>
        <div className="flex items-center justify-center shrink-0">
          <Link
            href="/"
            className="inline-flex items-center text-xl sm:text-2xl font-bold tracking-tight text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-2 rounded px-1 transition-opacity hover:opacity-85"
            aria-label="Kiran Sinha — Home"
          >
            <span className="font-bebas text-2xl sm:text-3xl tracking-wider leading-none">K</span>
            <svg
              className="w-3.5 h-6 text-[#0B7658] mx-0.5 inline-block"
              viewBox="0 0 14 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="11" y1="3" x2="3" y2="21" />
            </svg>
            <span className="font-bebas text-2xl sm:text-3xl tracking-wider leading-none">S</span>
          </Link>
        </div>

        {/* Right: Desktop Navigation + Theme Switcher + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Desktop Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-2 xl:gap-6">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="px-2.5 py-2 text-base xl:text-xl font-medium text-[var(--foreground)] hover:text-[var(--foreground)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
              >
                {link.name}
              </a>
            ))}
          </nav>

          {/* Theme Switcher Button (View Transitions enabled) */}
          <button
            type="button"
            onClick={toggleMode}
            className="p-2 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] hover:bg-[var(--chip-bg-h)] text-[var(--foreground)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
            aria-label={`Switch to ${mounted && mode === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${mounted && mode === 'dark' ? 'light' : 'dark'} mode`}
          >
            {mounted ? (
              mode === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-stone-700" />
              )
            ) : (
              <span className="w-4 h-4 block" aria-hidden="true" />
            )}
          </button>

          {/* Mobile Menu Trigger Button */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="lg:hidden p-2 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

      </div>

      {/* Mobile Animated Overlay Menu */}
      {isOpen && (
        <div className={`${styles.phoneMenu} lg:hidden border-t border-[var(--line)] bg-[var(--background)] max-h-[80dvh] overflow-y-auto px-6 py-6 transition-colors duration-250`}>
          <nav className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="py-2 text-sm font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] hover:text-[#0B7658] transition-colors"
              >
                {link.name}
              </a>
            ))}
            <button type="button" className={styles.phoneOnly} onClick={() => {
              toggleMode();
              setIsOpen(false);
            }}>
              {mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              Switch to {mode === 'dark' ? 'light' : 'dark'} mode
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
