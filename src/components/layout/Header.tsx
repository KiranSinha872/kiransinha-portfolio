'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { Profile } from '@/types';

const emptySubscribe = () => () => {};

const NAV_LINKS = [
  { name: 'Education', href: '/#education' },
  { name: 'Skills', href: '/#skills' },
  { name: 'Profiles', href: '/#profiles' },
  { name: 'Open Source', href: '/#open-source' },
  { name: 'Projects', href: '/#projects' },
  { name: 'Certifications', href: '/#certifications' },
  { name: 'Contact', href: '/#contact' },
];

interface HeaderProps {
  profile?: Profile | null;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function PublicHeader({ profile }: HeaderProps = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [localTime, setLocalTime] = useState<string>('');
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { mode, toggleMode } = useTheme();
  const pathname = usePathname();

  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    const hero = document.getElementById('home');
    if (!hero) return;
    const phone = window.matchMedia('(max-width: 767px)');
    const observer = new IntersectionObserver(([entry]) => setOverHero(entry.isIntersecting));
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

  const handleHashClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (pathname === '/' && href.startsWith('/#')) {
      const id = href.slice(2);
      const target = document.getElementById(id);
      if (target) {
        e.preventDefault();
        const reduce = window.matchMedia('(max-width: 767px) and (prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' });
        window.history.pushState(null, '', href);
        setIsOpen(false);
      }
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    const updateTime = () => {
      try {
        const now = new Date();
        const formatted = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(now);
        setLocalTime(formatted);
      } catch {
        const d = new Date();
        setLocalTime(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 10000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header data-hero={pathname === '/' && overHero} className="sticky top-0 z-40 w-full bg-[var(--background)]/90 backdrop-blur-md border-b border-[var(--line)] transition-colors duration-250">
      <div className="shell h-16 sm:h-18 flex items-center justify-between gap-4">
        
        <Link href="/#home" className="hidden phone-logo" aria-label="Kiran Sinha home" onClick={() => setIsOpen(false)}>
          K<span>/</span>S
        </Link>
        <div className="phone-omit flex items-center shrink-0">
          <div
            suppressHydrationWarning
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] text-xs text-[var(--foreground)] shrink-0 select-none"
            title="Local Time in Delhi, India (Asia/Kolkata)"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0B7658] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0B7658]"></span>
            </span>
            <span className="font-semibold text-[11px] tracking-wide uppercase text-[var(--muted)]">
              Delhi, IN
            </span>
            {mounted && localTime && (
              <>
                <span className="text-[var(--line)]">·</span>
                <span
                  suppressHydrationWarning
                  className="tnum font-medium text-[11px] text-[var(--foreground)]"
                >
                  {localTime}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Desktop Navigation + Theme Switcher + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Desktop Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 xl:gap-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                onClick={(e) => handleHashClick(e, link.href)}
                className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)] hover:text-[var(--foreground)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Theme Switcher Button (View Transitions enabled) */}
          <button
            type="button"
            onClick={toggleMode}
            className="phone-omit p-2 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] hover:bg-[var(--chip-bg-h)] text-[var(--foreground)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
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
        <div className="phone-menu lg:hidden border-t border-[var(--line)] bg-[var(--background)] px-6 py-6 transition-colors duration-250">
          <nav className="flex flex-col gap-3">
            <button type="button" className="hidden phone-theme" onClick={toggleMode}>
              {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              Switch to {mode === 'dark' ? 'light' : 'dark'} mode
            </button>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                onClick={(e) => handleHashClick(e, link.href)}
                className="py-2 text-sm font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] hover:text-[#0B7658] transition-colors"
              >
                {link.name}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
