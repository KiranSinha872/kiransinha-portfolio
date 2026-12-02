'use client';

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import gsap from 'gsap';
import type { Skill } from '@/types';
import Container from '@/components/ui/Container';
import { subscribeToSkills } from '@/lib/services/firestore';
import { useTheme } from '@/components/theme/ThemeProvider';
import { resolveSkillLogo } from '@/config/skills';
import { Search, X, ChevronDown, Shapes } from 'lucide-react';

// Tunable GSAP drop-and-bounce constants
const DROP_BOUNCE_CONFIG = {
  fallDuration: 0.4,
  reboundPx: 9,
  reboundDuration: 0.15,
  settleDuration: 0.2,
  rowDelay: 0,
  aboveSectionMarginPx: 28,
  reducedFadeDuration: 0.25,
  observerThreshold: 0.05,
  observerRootMargin: '0px 0px -60px 0px',
} as const;

const emptySubscribe = () => () => {};
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface SkillsSectionProps {
  skills: Skill[];
}

export default function SkillsSection({ skills: initialSkills }: SkillsSectionProps) {
  const [skills, setSkills] = useState<Skill[]>(initialSkills || []);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const { mode } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = mounted && mode === 'dark';

  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hasAnimatedRef = useRef(false);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // Real-time synchronization with Supabase
  useEffect(() => {
    const unsub = subscribeToSkills((latest) => {
      if (Array.isArray(latest)) {
        setSkills(latest);
      }
    });
    return () => unsub();
  }, []);

  // Group skills by category preserving sort order
  const { categories, groupedSkills, totalSkillsCount } = useMemo(() => {
    const order: string[] = [];
    const grouped = new Map<string, Skill[]>();

    for (const skill of skills) {
      const rawCat = skill.category ? skill.category.trim() : '';
      if (!rawCat) continue;

      if (!grouped.has(rawCat)) {
        grouped.set(rawCat, []);
        order.push(rawCat);
      }
      grouped.get(rawCat)!.push(skill);
    }

    for (const cat of order) {
      grouped.get(cat)!.sort((a, b) => {
        if (typeof a.order === 'number' && typeof b.order === 'number') {
          return a.order - b.order;
        }
        return 0;
      });
    }

    return {
      categories: order,
      groupedSkills: grouped,
      totalSkillsCount: skills.filter((s) => s.category?.trim()).length,
    };
  }, [skills]);

  useEffect(() => {
    if (selectedCategory !== 'ALL' && !categories.includes(selectedCategory)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedCategory('ALL');
    }
  }, [categories, selectedCategory]);

  // Visible category cards after tab + search filtering
  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cats = selectedCategory === 'ALL' ? categories : categories.filter((c) => c === selectedCategory);

    return cats
      .map((category) => {
        const allInCat = groupedSkills.get(category) || [];
        const filtered = q
          ? allInCat.filter((s) => s.name.toLowerCase().includes(q))
          : allInCat;
        return { category, skills: filtered, totalCount: allInCat.length };
      })
      .filter((entry) => entry.skills.length > 0);
  }, [categories, groupedSkills, selectedCategory, searchQuery]);

  // Hide cards synchronously before first paint when JS runs (visible in no-JS / SSR)
  useIsomorphicLayoutEffect(() => {
    if (hasAnimatedRef.current) return;
    const cards = Object.values(cardRefs.current).filter(Boolean) as HTMLDivElement[];
    if (cards.length > 0) {
      gsap.set(cards, { opacity: 0 });
    }
  }, []);

  // Trigger row-by-row drop-and-bounce once when #skills enters viewport
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || hasAnimatedRef.current) return;

    const runAnimation = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;

      const cards = categories
        .map((cat) => cardRefs.current[cat])
        .filter((el): el is HTMLDivElement => Boolean(el));

      if (cards.length === 0) return;

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        timelineRef.current = gsap.timeline().to(cards, {
          opacity: 1,
          duration: DROP_BOUNCE_CONFIG.reducedFadeDuration,
          ease: 'power1.out',
          clearProps: 'opacity',
        });
        return;
      }

      // Group cards into visual rows from their actual rendered Y positions
      const sectionTop = section.getBoundingClientRect().top;
      const rows: HTMLDivElement[][] = [];
      for (const card of cards) {
        const top = card.getBoundingClientRect().top;
        const lastRow = rows[rows.length - 1];
        if (!lastRow || Math.abs(lastRow[0].getBoundingClientRect().top - top) > 12) {
          rows.push([card]);
        } else {
          lastRow.push(card);
        }
      }

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(cards, { clearProps: 'transform,opacity' });
        },
      });
      timelineRef.current = tl;

      rows.forEach((rowCards, rowIndex) => {
        // Position each card just above the section's clipped top edge
        for (const card of rowCards) {
          const rect = card.getBoundingClientRect();
          const dropDistance = -(rect.top - sectionTop + rect.height + DROP_BOUNCE_CONFIG.aboveSectionMarginPx);
          gsap.set(card, { y: dropDistance, opacity: 1 });
        }

        const rowLabel = `row-${rowIndex}`;
        tl.addLabel(rowLabel, rowIndex === 0 ? 0 : `>+=${DROP_BOUNCE_CONFIG.rowDelay}`);

        // 1. Fall under gravity
        tl.to(
          rowCards,
          {
            y: 0,
            duration: DROP_BOUNCE_CONFIG.fallDuration,
            ease: 'power2.in',
            onStart: () => {
              const t = performance.now().toFixed(1);
              rowCards.forEach((c) => {
                c.dataset.dropStart = t;
              });
            },
          },
          rowLabel
        );

        // 2. Single small rebound up
        tl.to(rowCards, {
          y: -DROP_BOUNCE_CONFIG.reboundPx,
          duration: DROP_BOUNCE_CONFIG.reboundDuration,
          ease: 'power2.out',
        });

        // 3. Settle cleanly
        tl.to(rowCards, {
          y: 0,
          duration: DROP_BOUNCE_CONFIG.settleDuration,
          ease: 'power2.inOut',
          onComplete: () => {
            const t = performance.now().toFixed(1);
            rowCards.forEach((c) => {
              c.dataset.dropEnd = t;
            });
          },
        });
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          runAnimation();
        }
      },
      {
        threshold: DROP_BOUNCE_CONFIG.observerThreshold,
        rootMargin: DROP_BOUNCE_CONFIG.observerRootMargin,
      }
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
      timelineRef.current?.kill();
      timelineRef.current = null;
    };
  }, [categories]);

  const toggleCollapse = (category: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  return (
    <section
      ref={sectionRef}
      id="skills"
      style={{ overflow: 'clip' }}
      className="scroll-mt-28 py-20 sm:py-28 bg-[var(--background)] text-[var(--foreground)] border-b border-[var(--line)] transition-colors duration-250 relative"
    >
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#0B7658]/5 dark:bg-[#0B7658]/10 rounded-full blur-[140px] pointer-events-none"
        aria-hidden="true"
      />

      <Container>
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[var(--line)]">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0B7658] font-bold">
                [ 02 / EXPERTISE ]
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7658] animate-pulse" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[var(--foreground)]">
              Skills &amp; Toolkit
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--muted)] max-w-xl">
              Technical capabilities, languages, libraries, and engineering disciplines honed through production projects and coursework.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] text-xs font-mono text-[var(--muted)] self-start md:self-end">
            <span className="w-2 h-2 rounded-full bg-[#0B7658]" />
            <span>{totalSkillsCount} Verified Skills</span>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-8">
          <div
            role="tablist"
            aria-label="Skill categories"
            className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none focus:outline-none"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'ALL'}
              onClick={() => setSelectedCategory('ALL')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-colors duration-200 shrink-0 cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-[var(--foreground)] text-[var(--background)] shadow-sm'
                  : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] hover:border-[var(--line-h)]'
              }`}
            >
              <span>All categories</span>
              <span
                className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
                  selectedCategory === 'ALL'
                    ? 'bg-[var(--background)]/20 text-[var(--background)]'
                    : 'bg-[var(--background)] text-[var(--muted)]'
                }`}
              >
                {totalSkillsCount}
              </span>
            </button>

            {categories.map((cat) => {
              const catCount = (groupedSkills.get(cat) || []).length;
              const isSelected = selectedCategory === cat;

              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-colors duration-200 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--foreground)] text-[var(--background)] shadow-sm'
                      : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] hover:border-[var(--line-h)]'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
                      isSelected
                        ? 'bg-[var(--background)]/20 text-[var(--background)]'
                        : 'bg-[var(--background)] text-[var(--muted)]'
                    }`}
                  >
                    {catCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Field */}
        <div className="mt-4 relative">
          <Search
            className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills..."
            aria-label="Search skills"
            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[#0B7658] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear skill search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 2-Column Category Cards Grid */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {visibleEntries.map(({ category, skills: catSkills }) => {
            const isCollapsed = Boolean(collapsedCategories[category]);

            return (
              <div
                key={category}
                ref={(el) => {
                  cardRefs.current[category] = el;
                }}
                data-skill-category-card={category}
                className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 will-change-transform"
              >
                {/* Category Card Header */}
                <button
                  type="button"
                  onClick={() => toggleCollapse(category)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] rounded-lg"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full bg-[#0B7658] shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-bold tracking-tight text-[var(--foreground)] truncate">
                      {category}
                    </h3>
                    <span className="text-xs font-mono text-[var(--muted)] shrink-0">
                      {catSkills.length}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--muted)] group-hover:text-[var(--foreground)] transition-transform duration-200 shrink-0 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* 4-per-row Square Skill Tiles */}
                {!isCollapsed && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {catSkills.map((skill) => {
                      const logo = resolveSkillLogo(skill.name, skill.iconUrl);

                      return (
                        <div
                          key={skill.id || skill.name}
                          className="aspect-square rounded-xl border border-[var(--line)] bg-[var(--background)] hover:-translate-y-0.5 hover:border-[#0B7658]/50 hover:shadow-xs transition-[transform,border-color,box-shadow] duration-200 p-2.5 flex flex-col items-center justify-center gap-2 select-none"
                        >
                          <div
                            className="w-8 h-8 flex items-center justify-center shrink-0"
                            aria-hidden="true"
                          >
                            {logo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={logo.src}
                                alt=""
                                width={28}
                                height={28}
                                style={{
                                  filter: isDark && logo.invertOnDark ? 'invert(1)' : undefined,
                                }}
                                className="w-7 h-7 object-contain"
                              />
                            ) : (
                              <Shapes
                                className="w-6 h-6 text-[var(--muted)]"
                                strokeWidth={1.6}
                              />
                            )}
                          </div>

                          <span className="text-[12px] font-semibold text-[var(--foreground)] text-center leading-tight line-clamp-2 w-full">
                            {skill.name.trim()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {visibleEntries.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] py-10 text-center text-sm text-[var(--muted)]">
            No skills match &ldquo;{searchQuery.trim()}&rdquo;.
          </div>
        )}
      </Container>
    </section>
  );
}
