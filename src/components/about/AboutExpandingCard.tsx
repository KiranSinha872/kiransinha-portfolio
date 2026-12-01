'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Play } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  ABOUT_COPY,
  ABOUT_MOTION,
  BG_DARK,
  BG_LIGHT,
  CARD_IMAGE,
  SHOW_PLAY_ICON,
} from '@/config/about';

gsap.registerPlugin(ScrollTrigger);

const emptySubscribe = () => () => {};

interface AboutExpandingCardProps {
  bio: string;
}

export default function AboutExpandingCard({ bio }: AboutExpandingCardProps) {
  const { mode } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = mounted && mode === 'dark';

  const sectionRef = useRef<HTMLElement>(null);
  const bgScaleRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardLayerRef = useRef<HTMLDivElement>(null);
  const cardImgRef = useRef<HTMLImageElement>(null);
  const aboutWordRef = useRef<HTMLSpanElement>(null);
  const meWordRef = useRef<HTMLSpanElement>(null);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const mm = gsap.matchMedia();

    // Reduced motion: static final state, no pin or scrub
    mm.add('(prefers-reduced-motion: reduce)', () => {
      if (cardLayerRef.current) {
        gsap.set(cardLayerRef.current, { clipPath: ABOUT_MOTION.clipDesktopTo });
      }
      if (cardImgRef.current) {
        gsap.set(cardImgRef.current, { scale: ABOUT_MOTION.imageScaleEnd });
      }
      if (overlayRef.current) {
        gsap.set(overlayRef.current, { opacity: ABOUT_MOTION.overlayOpacityEnd });
      }
      if (aboutWordRef.current && meWordRef.current) {
        gsap.set([aboutWordRef.current, meWordRef.current], { opacity: 0 });
      }
      const items = contentRefs.current.filter(Boolean);
      if (items.length) {
        gsap.set(items, { opacity: 1, y: 0 });
      }
    });

    // Full motion: desktop vs mobile responsive clip-path and zoom
    const buildTimeline = (isDesktop: boolean) => {
      const clipFrom = isDesktop ? ABOUT_MOTION.clipDesktopFrom : ABOUT_MOTION.clipMobileFrom;
      const clipTo = isDesktop ? ABOUT_MOTION.clipDesktopTo : ABOUT_MOTION.clipMobileTo;
      const slideVw = isDesktop ? ABOUT_MOTION.titleSlideDesktopVw : ABOUT_MOTION.titleSlideMobileVw;
      const imgScaleStart = isDesktop
        ? ABOUT_MOTION.imageScaleDesktopStart
        : ABOUT_MOTION.imageScaleMobileStart;

      const items = contentRefs.current.filter(Boolean);

      gsap.set(bgScaleRef.current, { scale: ABOUT_MOTION.bgScaleStart });
      gsap.set(overlayRef.current, { opacity: ABOUT_MOTION.overlayOpacityStart });
      gsap.set(cardLayerRef.current, { clipPath: clipFrom });
      gsap.set(cardImgRef.current, {
        scale: imgScaleStart,
        transformOrigin: ABOUT_MOTION.imageOrigin,
      });
      gsap.set([aboutWordRef.current, meWordRef.current], {
        x: 0,
        opacity: 1,
        filter: 'blur(0px)',
      });
      gsap.set(items, { opacity: 0, y: ABOUT_MOTION.contentYOffsetPx });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: `+=${ABOUT_MOTION.pinDistanceVh}%`,
          pin: true,
          scrub: ABOUT_MOTION.scrub,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      // Normalize total timeline duration to 1.0 so positions match p ∈ [0, 1]
      tl.to(
        bgScaleRef.current,
        { scale: ABOUT_MOTION.bgScaleEnd, ease: 'none', duration: 1.0 },
        0,
      )
        .to(
          overlayRef.current,
          {
            opacity: ABOUT_MOTION.overlayOpacityEnd,
            ease: 'power1.inOut',
            duration: ABOUT_MOTION.cardExpandDuration,
          },
          ABOUT_MOTION.titleSplitStart,
        )
        .to(
          aboutWordRef.current,
          {
            x: `-${slideVw}vw`,
            opacity: 0,
            filter: `blur(${ABOUT_MOTION.titleBlurPx}px)`,
            ease: 'power2.in',
            duration: ABOUT_MOTION.titleSplitDuration,
          },
          ABOUT_MOTION.titleSplitStart,
        )
        .to(
          meWordRef.current,
          {
            x: `${slideVw}vw`,
            opacity: 0,
            filter: `blur(${ABOUT_MOTION.titleBlurPx}px)`,
            ease: 'power2.in',
            duration: ABOUT_MOTION.titleSplitDuration,
          },
          ABOUT_MOTION.titleSplitStart,
        )
        .fromTo(
          cardLayerRef.current,
          { clipPath: clipFrom },
          {
            clipPath: clipTo,
            ease: 'power2.inOut',
            duration: ABOUT_MOTION.cardExpandDuration,
          },
          ABOUT_MOTION.cardExpandStart,
        )
        .to(
          cardImgRef.current,
          {
            scale: ABOUT_MOTION.imageScaleEnd,
            ease: 'power2.inOut',
            duration: ABOUT_MOTION.cardExpandDuration,
          },
          ABOUT_MOTION.cardExpandStart,
        )
        .to(
          items,
          {
            opacity: 1,
            y: 0,
            ease: 'power2.out',
            duration: ABOUT_MOTION.contentDuration - ABOUT_MOTION.contentStagger,
            stagger: ABOUT_MOTION.contentStagger,
          },
          ABOUT_MOTION.contentStart,
        )
        // Hold 0.90 -> 1.00 before unpinning
        .to({}, { duration: 0.1 }, 0.9);
    };

    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 768px)', () => {
      buildTimeline(true);
    });

    mm.add('(prefers-reduced-motion: no-preference) and (max-width: 767px)', () => {
      buildTimeline(false);
    });

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="About Kiran Sinha"
      className="relative w-full h-[100dvh] overflow-hidden bg-[var(--background)] select-none"
    >
      {/* Theme-aware alpine background — both stacked, cross-faded via opacity */}
      <div
        ref={bgScaleRef}
        className="absolute inset-0 will-change-transform pointer-events-none"
        aria-hidden="true"
      >
        <img
          src={BG_LIGHT}
          alt=""
          sizes="100vw"
          loading={isDark ? 'lazy' : 'eager'}
          fetchPriority={isDark ? 'low' : 'high'}
          decoding="async"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            isDark ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <img
          src={BG_DARK}
          alt=""
          sizes="100vw"
          loading={isDark ? 'eager' : 'lazy'}
          fetchPriority={isDark ? 'high' : 'low'}
          decoding="async"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            isDark ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Progressive dark overlay as card grows */}
      <div
        ref={overlayRef}
        className="absolute inset-0 bg-black pointer-events-none"
        aria-hidden="true"
      />

      {/* Drop-shadow wrapper follows clipped card shape */}
      <div className="absolute inset-0 [filter:drop-shadow(0_24px_48px_rgba(0,0,0,0.4))]">
        {/* Clipped expanding card layer */}
        <div
          ref={cardLayerRef}
          className="relative w-full h-full overflow-hidden bg-stone-950 will-change-[clip-path]"
        >
          {/* Zooming card photo */}
          <img
            ref={cardImgRef}
            src={CARD_IMAGE}
            alt="Portrait card"
            sizes="95vw"
            loading="eager"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover will-change-transform"
          />

          {/* Soft diagonal highlight + dark readability gradient */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.18) 100%)',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/60 via-black/25 to-black/85"
            aria-hidden="true"
          />

          {SHOW_PLAY_ICON && (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              aria-hidden="true"
            >
              <span className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center text-white">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </div>
          )}

          {/* Card Content Safe Area (matches expanded inset: 7vh 4vw desktop, 10vh 3vw mobile) */}
          <div className="relative z-10 w-full h-full pt-[13vh] pb-[12vh] px-[6vw] sm:pt-[10vh] sm:pb-[10vh] sm:px-[7vw] flex flex-col justify-between select-text">
            {/* Top Row: Tagline + Location */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div
                ref={(el) => {
                  contentRefs.current[0] = el;
                }}
                className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.18em] text-white/90"
              >
                {ABOUT_COPY.tagline}
              </div>
              <div
                ref={(el) => {
                  contentRefs.current[1] = el;
                }}
                className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.18em] text-white/75"
              >
                {ABOUT_COPY.location}
              </div>
            </div>

            {/* Bottom Row: Label + Bio + Action Buttons */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div
                ref={(el) => {
                  contentRefs.current[2] = el;
                }}
                className="max-w-2xl space-y-2.5"
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#34d399] font-semibold">
                  {ABOUT_COPY.sectionLabel}
                </p>
                <p className="text-sm sm:text-base md:text-lg text-white/95 leading-relaxed font-normal">
                  {bio}
                </p>
              </div>

              <div
                ref={(el) => {
                  contentRefs.current[3] = el;
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0"
              >
                <Link
                  href={ABOUT_COPY.ctaPrimary.href}
                  className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-white text-stone-950 text-xs sm:text-sm font-semibold tracking-wide hover:bg-stone-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  {ABOUT_COPY.ctaPrimary.label}
                </Link>
                <Link
                  href={ABOUT_COPY.ctaSecondary.href}
                  className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-white/40 bg-black/30 backdrop-blur-sm text-white text-xs sm:text-sm font-semibold tracking-wide hover:bg-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  {ABOUT_COPY.ctaSecondary.label}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping split title ("ABOUT ME") — wider than initial small card */}
      <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none px-4">
        <h1 className="flex items-center justify-center gap-[0.25em] text-[14vw] sm:text-[11vw] font-black uppercase tracking-tighter leading-none text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.45)]">
          <span ref={aboutWordRef} className="inline-block will-change-transform">
            ABOUT
          </span>
          <span ref={meWordRef} className="inline-block will-change-transform">
            ME
          </span>
        </h1>
      </div>
    </section>
  );
}
