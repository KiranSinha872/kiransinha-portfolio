'use client';

import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import type { Skill } from '@/types';
import Container from '@/components/ui/Container';
import { subscribeToSkills } from '@/lib/services/firestore';
import { useTheme } from '@/components/theme/ThemeProvider';
import { SKILLS_MOTION, resolveSkillLogo } from '@/config/skills';
import { getCategoryIconType, type CategoryIconType } from '@/lib/utils/skillIcons';
import {
  Code2,
  Server,
  Database,
  Layout,
  BarChart3,
  Wrench,
  Layers,
  Sparkles,
  Shapes,
} from 'lucide-react';

// Tunable entry-animation constants
const MOTION_CONFIG = SKILLS_MOTION;

const emptySubscribe = () => () => {};

interface SkillsSectionProps {
  skills: Skill[];
}

function CategoryIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: CategoryIconType;
  className?: string;
}) {
  const iconProps = { className, 'aria-hidden': true as const };
  switch (type) {
    case 'Code2':
      return <Code2 {...iconProps} />;
    case 'Server':
      return <Server {...iconProps} />;
    case 'Database':
      return <Database {...iconProps} />;
    case 'Layout':
      return <Layout {...iconProps} />;
    case 'BarChart3':
      return <BarChart3 {...iconProps} />;
    case 'Wrench':
      return <Wrench {...iconProps} />;
    case 'Layers':
    default:
      return <Layers {...iconProps} />;
  }
}

interface CategoryGridProps {
  category: string;
  categorySkills: Skill[];
  showHeading: boolean;
  isFiltered: boolean;
  isDark: boolean;
  isMobile: boolean;
  prefersReducedMotion: boolean;
}

function CategoryGrid({
  category,
  categorySkills,
  showHeading,
  isFiltered,
  isDark,
  isMobile,
  prefersReducedMotion,
}: CategoryGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(isFiltered);

  useEffect(() => {
    if (isFiltered || inView) return;
    const el = gridRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isFiltered, inView]);

  const iconType = getCategoryIconType(category);
  const baseDistance = isMobile ? MOTION_CONFIG.distanceMobilePx : MOTION_CONFIG.distanceDesktopPx;
  const distance = isFiltered ? Math.round(baseDistance * 0.65) : baseDistance;
  const duration = isFiltered ? MOTION_CONFIG.filterDurationSec : MOTION_CONFIG.durationSec;
  const stagger = isFiltered ? MOTION_CONFIG.filterStaggerSec : MOTION_CONFIG.staggerSec;

  return (
    <div className="space-y-4">
      {showHeading && (
        <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-md bg-[#0B7658]/10 text-[#0B7658] flex items-center justify-center">
              <CategoryIcon type={iconType} className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-sm font-bold tracking-tight text-[var(--foreground)] uppercase font-mono">
              {category}
            </h3>
          </div>
          <span className="text-xs font-mono text-[var(--muted)]">
            {categorySkills.length} {categorySkills.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      )}

      {/* Compact square grid: 2 cols mobile, 3 tablet, max 4 desktop, left-aligned */}
      <div
        ref={gridRef}
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 w-full max-w-[290px] sm:max-w-[440px] lg:max-w-[592px]"
      >
        {categorySkills.map((skill, index) => {
          const logo = resolveSkillLogo(skill.name, skill.iconUrl);
          // Alternate left (-x) and right (+x) per card, restarting from left in each category
          const fromX = index % 2 === 0 ? -distance : distance;
          const initialState = prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, x: fromX };
          const animateState = prefersReducedMotion
            ? { opacity: inView ? 1 : 0 }
            : { opacity: inView ? 1 : 0, x: inView ? 0 : fromX };

          return (
            <motion.div
              key={skill.id || skill.name}
              initial={initialState}
              animate={animateState}
              transition={{
                duration,
                delay: inView ? index * stagger : 0,
                ease: MOTION_CONFIG.ease,
              }}
              className="group aspect-square w-full max-w-[136px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] hover:-translate-y-0.5 hover:border-[#0B7658]/50 hover:shadow-xs transition-[transform,border-color,box-shadow] duration-200 p-3 flex flex-col items-center justify-center gap-2.5 select-none"
            >
              <div
                className="w-9 h-9 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logo.src}
                    alt=""
                    width={32}
                    height={32}
                    style={{
                      filter: isDark && logo.invertOnDark ? 'invert(1)' : undefined,
                    }}
                    className="w-8 h-8 object-contain"
                  />
                ) : (
                  <Shapes
                    className="w-7 h-7 text-[var(--muted)]"
                    strokeWidth={1.6}
                  />
                )}
              </div>

              <span className="text-[12px] sm:text-[13px] font-semibold text-[var(--foreground)] text-center leading-tight line-clamp-2 w-full">
                {skill.name.trim()}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default function SkillsSection({ skills: initialSkills }: SkillsSectionProps) {
  const [skills, setSkills] = useState<Skill[]>(initialSkills || []);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isMobile, setIsMobile] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { mode } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = mounted && mode === 'dark';

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Real-time synchronization with Supabase
  useEffect(() => {
    const unsub = subscribeToSkills((latest) => {
      if (Array.isArray(latest)) {
        setSkills(latest);
      }
    });
    return () => unsub();
  }, []);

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
      const list = grouped.get(cat)!;
      list.sort((a, b) => {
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

  const visibleCategories = useMemo(() => {
    if (selectedCategory === 'ALL') return categories;
    return categories.filter((c) => c === selectedCategory);
  }, [categories, selectedCategory]);

  return (
    <section
      id="skills"
      className="scroll-mt-28 py-20 sm:py-28 bg-[var(--background)] text-[var(--foreground)] border-b border-[var(--line)] transition-colors duration-250 relative overflow-x-clip"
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

        {/* Dynamic Category Tabs */}
        <div className="mt-10">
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
              className={`group relative flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-all duration-200 shrink-0 cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-[var(--foreground)] text-[var(--background)] shadow-sm'
                  : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] hover:border-[var(--line-h)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>All Disciplines</span>
              <span
                className={`ml-1 text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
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
              const iconType = getCategoryIconType(cat);

              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat)}
                  className={`group relative flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-all duration-200 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--foreground)] text-[var(--background)] shadow-sm'
                      : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] hover:border-[var(--line-h)]'
                  }`}
                >
                  <CategoryIcon type={iconType} className="w-3.5 h-3.5" />
                  <span>{cat}</span>
                  <span
                    className={`ml-1 text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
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

        {/* Category Grids */}
        <div className="mt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedCategory}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-10"
            >
              {visibleCategories.map((category) => {
                const categorySkills = groupedSkills.get(category) || [];
                if (categorySkills.length === 0) return null;

                return (
                  <CategoryGrid
                    key={category}
                    category={category}
                    categorySkills={categorySkills}
                    showHeading={selectedCategory === 'ALL'}
                    isFiltered={selectedCategory !== 'ALL'}
                    isDark={isDark}
                    isMobile={isMobile}
                    prefersReducedMotion={prefersReducedMotion}
                  />
                );
              })}

              {visibleCategories.length === 0 && (
                <div className="py-12 text-center text-sm text-[var(--muted)]">
                  No skills found in this category.
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Container>
    </section>
  );
}
