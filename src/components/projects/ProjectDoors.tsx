'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Code2 } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import type { Project } from '@/types';
import ProjectOverviewModal from './ProjectOverviewModal';
import {
  DOORS_MOTION,
  computePushInFrame,
  easeOutCubic,
  mobileDwell,
  stepDoorSpring,
} from '@/lib/config/doorsMotion';

interface ProjectDoorsProps {
  projects: Project[];
}

type DoorPhase = 'idle' | 'opening' | 'pushing' | 'open' | 'closing';

const DOOR_THEMES = [
  { door: '#22304a', glow: '75, 140, 220' },
  { door: '#4a3540', glow: '220, 110, 170' },
  { door: '#7a8670', glow: '130, 200, 120' },
  { door: '#a4552c', glow: '230, 130, 70' },
  { door: '#2d2942', glow: '160, 140, 230' },
  { door: '#3d3422', glow: '220, 190, 80' },
];

interface SpringEntry {
  x: number;
  v: number;
  target: number;
  raf: number;
  lastMs: number;
}

export default function ProjectDoors({ projects }: ProjectDoorsProps) {
  const displayProjects = useMemo(() => {
    if (!projects || projects.length === 0) return [];
    return [...projects]
      .sort((a, b) => {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        return (a.order ?? 0) - (b.order ?? 0);
      })
      .slice(0, 6);
  }, [projects]);

  const shouldReduceMotion = useReducedMotion() ?? false;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [phase, setPhase] = useState<DoorPhase>('idle');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isModalExiting, setIsModalExiting] = useState(false);
  const [veilVisible, setVeilVisible] = useState(false);
  const [canFineHover, setCanFineHover] = useState(false);
  const [isMobileScroll, setIsMobileScroll] = useState(false);
  const [mobileIdx, setMobileIdx] = useState(0);

  const phaseRef = useRef<DoorPhase>('idle');
  const activeIdxRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileRowRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const badgeShownRef = useRef(false);

  const openingRefs = useRef<(HTMLDivElement | null)[]>([]);
  const doorLeafRefs = useRef<(HTMLDivElement | null)[]>([]);
  const doorShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const springsRef = useRef<SpringEntry[]>([]);
  const timersRef = useRef<number[]>([]);
  const pushRafRef = useRef<number>(0);
  const pushStateRef = useRef<{ tx: number; ty: number; scale: number }>({
    tx: 0,
    ty: 0,
    scale: 1,
  });

  const setPhaseSync = useCallback((next: DoorPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const addTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Media queries for fine hover & mobile scroll scene
  useEffect(() => {
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const mobMq = window.matchMedia('(max-width: 639.98px)');
    const sync = () => {
      setCanFineHover(hoverMq.matches);
      setIsMobileScroll(mobMq.matches);
    };
    sync();
    hoverMq.addEventListener('change', sync);
    mobMq.addEventListener('change', sync);
    return () => {
      hoverMq.removeEventListener('change', sync);
      mobMq.removeEventListener('change', sync);
    };
  }, []);

  // Preload thumbnails
  useEffect(() => {
    displayProjects.forEach((p) => {
      if (p.thumbnailUrl) {
        const img = new window.Image();
        img.src = p.thumbnailUrl;
      }
    });
  }, [displayProjects]);

  // Spring driver for a single door leaf (writes transform/opacity directly at 60/120fps)
  const setDoorSpringTarget = useCallback(
    (idx: number, targetNormalized: number) => {
      const leaf = doorLeafRefs.current[idx];
      if (!leaf) return;

      if (shouldReduceMotion) {
        leaf.style.transform = 'rotateY(0deg)';
        return;
      }

      if (!springsRef.current[idx]) {
        springsRef.current[idx] = { x: 0, v: 0, target: 0, raf: 0, lastMs: 0 };
      }
      const s = springsRef.current[idx];
      s.target = targetNormalized;

      if (s.raf) return;
      s.lastMs = performance.now();

      const tick = (now: number) => {
        const dt = (now - s.lastMs) / 1000;
        s.lastMs = now;
        const next = stepDoorSpring(s.x, s.v, s.target, dt);
        s.x = next.x;
        s.v = next.v;

        const clamped = Math.max(0, s.x);
        const angle = clamped * DOORS_MOTION.fullOpenDeg;
        const currentLeaf = doorLeafRefs.current[idx];
        const currentShade = doorShadeRefs.current[idx];
        if (currentLeaf) {
          currentLeaf.style.transform = `rotateY(${angle.toFixed(3)}deg)`;
        }
        if (currentShade) {
          currentShade.style.opacity = String(Math.min(0.5, clamped * 0.5));
        }

        if (next.settled) {
          s.raf = 0;
          return;
        }
        s.raf = requestAnimationFrame(tick);
      };
      s.raf = requestAnimationFrame(tick);
    },
    [shouldReduceMotion]
  );

  // Cursor badge positioning (1:1 GPU translate3d, zero React state updates)
  const moveBadge = useCallback((clientX: number, clientY: number) => {
    if (!badgeRef.current) return;
    badgeRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%)`;
  }, []);

  const showBadge = useCallback((show: boolean) => {
    if (!badgeRef.current || badgeShownRef.current === show) return;
    badgeShownRef.current = show;
    badgeRef.current.style.opacity = show ? '1' : '0';
  }, []);

  // Reset everything cleanly (used on unmount or ESC mid-animation)
  const abortSequenceToIdle = useCallback(() => {
    clearTimers();
    cancelAnimationFrame(pushRafRef.current);
    pushRafRef.current = 0;

    if (stageRef.current) {
      stageRef.current.style.transform = '';
      stageRef.current.style.transformOrigin = '';
    }
    pushStateRef.current = { tx: 0, ty: 0, scale: 1 };
    setVeilVisible(false);
    setIsModalOpen(false);
    setIsModalExiting(false);
    setSelectedProject(null);
    setPressedIdx(null);

    displayProjects.forEach((_, idx) => {
      setDoorSpringTarget(idx, 0);
      setDoorSpringTarget(idx + 100, 0);
    });
    const idx = activeIdxRef.current;
    activeIdxRef.current = null;
    setActiveIdx(null);
    setPhaseSync('idle');
    if (idx !== null) {
      const refIdx = isMobileScroll ? idx + 100 : idx;
      buttonRefs.current[refIdx]?.focus({ preventScroll: true });
    }
  }, [clearTimers, displayProjects, isMobileScroll, setDoorSpringTarget, setPhaseSync]);

  // Cleanup on unmount
  useEffect(() => {
    const springs = springsRef.current;
    return () => {
      clearTimers();
      cancelAnimationFrame(pushRafRef.current);
      springs.forEach((s) => s?.raf && cancelAnimationFrame(s.raf));
    };
  }, [clearTimers]);

  // ESC during opening/pushing aborts safely
  useEffect(() => {
    if (phase !== 'opening' && phase !== 'pushing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        abortSequenceToIdle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, abortSequenceToIdle]);

  // Camera push-in toward the open doorway gap
  const startPushIn = useCallback(
    (project: Project, idx: number) => {
      const refIdx = isMobileScroll ? idx + 100 : idx;
      const stage = stageRef.current;
      const opening = openingRefs.current[refIdx];
      const leaf = doorLeafRefs.current[refIdx];
      if (!stage || !opening || !leaf) {
        setVeilVisible(true);
        setSelectedProject(project);
        setIsModalOpen(true);
        setPhaseSync('open');
        return;
      }

      setPhaseSync('pushing');
      const r = opening.getBoundingClientRect();
      const dr = leaf.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();

      const gapL = Math.min(Math.max(dr.right, r.left), r.right - 6);
      const gw = Math.max(r.right - gapL, 10);
      const gh = Math.max(r.height, 10);
      const cx = (gapL + r.right) / 2;
      const cy = r.top + gh * 0.5;

      const sEnd = Math.min(
        DOORS_MOTION.maxScale,
        Math.max(window.innerWidth / gw, window.innerHeight / gh) * DOORS_MOTION.endScaleMultiplier
      );
      const tx = window.innerWidth / 2 - cx;
      const ty = window.innerHeight / 2 - cy;

      stage.style.transformOrigin = `${cx - sr.left}px ${cy - sr.top}px`;

      const t0 = performance.now();
      const dur = DOORS_MOTION.pushInDurationMs;
      let handed = false;

      const step = (now: number) => {
        if (phaseRef.current !== 'pushing') return;
        const p = Math.min(1, (now - t0) / dur);
        const frame = computePushInFrame(p, tx, ty, sEnd);
        pushStateRef.current = { tx: frame.translateX, ty: frame.translateY, scale: frame.scale };
        stage.style.transform = `translate3d(${frame.translateX.toFixed(2)}px, ${frame.translateY.toFixed(2)}px, 0) scale(${frame.scale.toFixed(4)})`;

        if (!handed && (frame.scale >= sEnd / DOORS_MOTION.endScaleMultiplier || p >= 1)) {
          handed = true;
          setVeilVisible(true);
          setSelectedProject(project);
          setIsModalExiting(false);
          setIsModalOpen(true);
          setPhaseSync('open');
        }
        if (p < 1) {
          pushRafRef.current = requestAnimationFrame(step);
        }
      };

      pushRafRef.current = requestAnimationFrame(step);
    },
    [isMobileScroll, setPhaseSync]
  );

  // Open door sequence
  const handleDoorClick = useCallback(
    (project: Project, idx: number) => {
      if (phaseRef.current !== 'idle') return;

      const refIdx = isMobileScroll ? idx + 100 : idx;
      activeIdxRef.current = idx;
      setActiveIdx(idx);
      showBadge(false);
      setHoveredIdx(null);

      if (shouldReduceMotion) {
        setPhaseSync('open');
        setVeilVisible(true);
        setSelectedProject(project);
        setIsModalExiting(false);
        setIsModalOpen(true);
        return;
      }

      setPhaseSync('opening');
      displayProjects.forEach((_, k) => {
        if (k !== idx) {
          setDoorSpringTarget(k, 0);
          setDoorSpringTarget(k + 100, 0);
        }
      });

      // Stage 1: Lever press (-32deg)
      setPressedIdx(idx);
      addTimer(() => setPressedIdx(null), DOORS_MOTION.leverReleaseDelayMs);

      // Stage 2: Door swings inward to 70deg
      addTimer(() => {
        if (phaseRef.current === 'opening') {
          setDoorSpringTarget(refIdx, 1);
        }
      }, DOORS_MOTION.doorSwingDelayMs);

      // Stage 3: Camera push-in toward the open gap
      addTimer(() => {
        if (phaseRef.current === 'opening') {
          startPushIn(project, idx);
        }
      }, DOORS_MOTION.pushInDelayMs);
    },
    [addTimer, displayProjects, isMobileScroll, setDoorSpringTarget, setPhaseSync, shouldReduceMotion, showBadge, startPushIn]
  );

  // Close sequence: modal fades -> camera pulls back -> door swings shut
  const handleCloseModal = useCallback(() => {
    if (phaseRef.current !== 'open') return;
    const idx = activeIdxRef.current;
    const refIdx = idx !== null ? (isMobileScroll ? idx + 100 : idx) : null;

    if (shouldReduceMotion) {
      setIsModalOpen(false);
      setSelectedProject(null);
      setVeilVisible(false);
      activeIdxRef.current = null;
      setActiveIdx(null);
      setPhaseSync('idle');
      if (refIdx !== null) buttonRefs.current[refIdx]?.focus({ preventScroll: true });
      return;
    }

    setPhaseSync('closing');
    setIsModalExiting(true);

    addTimer(() => {
      setIsModalOpen(false);
      setIsModalExiting(false);
      setSelectedProject(null);
      setVeilVisible(false);

      const stage = stageRef.current;
      const { tx, ty, scale } = pushStateRef.current;
      if (!stage || scale <= 1.01) {
        if (refIdx !== null) setDoorSpringTarget(refIdx, 0);
        activeIdxRef.current = null;
        setActiveIdx(null);
        setPhaseSync('idle');
        if (refIdx !== null) buttonRefs.current[refIdx]?.focus({ preventScroll: true });
        return;
      }

      const t0 = performance.now();
      const dur = DOORS_MOTION.pullOutDurationMs;

      const step = (now: number) => {
        if (phaseRef.current !== 'closing') return;
        const p = Math.min(1, (now - t0) / dur);
        const e = easeOutCubic(p);
        const sc = Math.exp(Math.log(scale) * (1 - e));
        const cx = tx * (1 - e);
        const cy = ty * (1 - e);
        stage.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;

        if (p < 1) {
          pushRafRef.current = requestAnimationFrame(step);
        } else {
          stage.style.transform = '';
          stage.style.transformOrigin = '';
          pushStateRef.current = { tx: 0, ty: 0, scale: 1 };
          if (refIdx !== null) setDoorSpringTarget(refIdx, 0);
          activeIdxRef.current = null;
          setActiveIdx(null);
          setPhaseSync('idle');
          if (refIdx !== null) buttonRefs.current[refIdx]?.focus({ preventScroll: true });
        }
      };

      pushRafRef.current = requestAnimationFrame(step);
    }, DOORS_MOTION.modalFadeMs);
  }, [addTimer, isMobileScroll, setDoorSpringTarget, setPhaseSync, shouldReduceMotion]);

  // Mobile focused-door scroll scene + swipe
  useEffect(() => {
    if (!isMobileScroll || displayProjects.length <= 1) return;
    const wrap = mobileWrapRef.current;
    const row = mobileRowRef.current;
    if (!wrap || !row) return;

    const maxIdx = displayProjects.length - 1;
    let currentPos = 0;
    let raf = 0;
    let lastMs = 0;
    let touchStartX = 0;
    let touchStartY = 0;

    const getTarget = () => {
      const rect = wrap.getBoundingClientRect();
      const span = Math.max(1, wrap.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / span));
      return mobileDwell(progress * maxIdx);
    };

    const renderFrame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.064, (now - (lastMs || now)) / 1000);
      lastMs = now;
      const target = getTarget();
      currentPos = shouldReduceMotion ? target : currentPos + (target - currentPos) * Math.min(1, dt * 10);
      if (Math.abs(target - currentPos) < 0.002) currentPos = target;

      const units = row.children;
      if (units.length > 1) {
        const stepPx =
          (units[1] as HTMLElement).offsetLeft - (units[0] as HTMLElement).offsetLeft;
        row.style.transform = `translate3d(${(-currentPos * stepPx).toFixed(2)}px, 0, 0)`;
      }
      setMobileIdx(Math.min(maxIdx, Math.max(0, Math.round(target))));

      if (currentPos !== target) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    const onScroll = () => {
      if (phaseRef.current !== 'idle') return;
      if (!raf) raf = requestAnimationFrame(renderFrame);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (phaseRef.current !== 'idle') return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      const span = Math.max(1, wrap.offsetHeight - window.innerHeight);
      const curIdx = Math.round(getTarget());
      const nextIdx = Math.min(maxIdx, Math.max(0, curIdx + (dx < 0 ? 1 : -1)));
      const targetTop =
        wrap.getBoundingClientRect().top + window.scrollY + (nextIdx / maxIdx) * span;
      window.scrollTo({ top: targetTop, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    wrap.addEventListener('touchstart', onTouchStart, { passive: true });
    wrap.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      wrap.removeEventListener('touchstart', onTouchStart);
      wrap.removeEventListener('touchend', onTouchEnd);
    };
  }, [isMobileScroll, displayProjects.length, shouldReduceMotion]);

  if (displayProjects.length === 0) return null;

  const hoveredProject = hoveredIdx !== null ? displayProjects[hoveredIdx] : null;
  const isFocusing = phase === 'idle' && canFineHover && hoveredIdx !== null;
  const infoOnLeft =
    hoveredIdx !== null && displayProjects.length > 1 && hoveredIdx >= displayProjects.length - 1;
  const activeMobileProject = displayProjects[mobileIdx] ?? displayProjects[0];

  const renderDoorUnit = (project: Project, idx: number, mobileMode: boolean) => {
    const theme = DOOR_THEMES[idx % DOOR_THEMES.length];
    const refIdx = mobileMode ? idx + 100 : idx;
    const isHovered = hoveredIdx === idx;
    const isPressed = pressedIdx === idx;
    const isFocusedOpening = activeIdx === idx && phase !== 'idle';
    const dimmed = isFocusing && !isHovered;
    const formattedNum = String(idx + 1).padStart(2, '0');

    return (
      <div
        key={project.id || project.slug || idx}
        className={
          mobileMode
            ? 'shrink-0 w-[56vw] max-w-[230px] flex flex-col items-center'
            : 'w-full max-w-[290px] flex flex-col items-center'
        }
        style={{
          opacity: dimmed ? 0.04 : 1,
          transition: shouldReduceMotion
            ? 'none'
            : `opacity 500ms ${DOORS_MOTION.softEase}`,
        }}
        onPointerEnter={(e) => {
          if (!canFineHover || phaseRef.current !== 'idle') return;
          setHoveredIdx(idx);
          setDoorSpringTarget(idx, DOORS_MOTION.hoverCrackDeg / DOORS_MOTION.fullOpenDeg);
          moveBadge(e.clientX, e.clientY);
          showBadge(true);
        }}
        onPointerLeave={() => {
          if (!canFineHover || phaseRef.current !== 'idle') return;
          setHoveredIdx((prev) => (prev === idx ? null : prev));
          setDoorSpringTarget(idx, 0);
          showBadge(false);
        }}
      >
        <div
          className="relative w-full aspect-[1/2.25] select-none"
          style={{ containerType: 'inline-size' }}
        >
          <button
            ref={(el) => {
              buttonRefs.current[refIdx] = el;
            }}
            type="button"
            onClick={() => handleDoorClick(project, idx)}
            aria-haspopup="dialog"
            aria-label={`Open project door ${formattedNum}: ${project.title}`}
            className={`relative block w-full h-full rounded-t-[50cqi] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-4 ${
              canFineHover ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            {/* Architectural Casing */}
            <div
              className="absolute inset-0 rounded-t-[50cqi] pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0.07), rgba(255,255,255,0.18) 3cqi, transparent 6cqi, transparent calc(100% - 6cqi), rgba(0,0,0,0.05) calc(100% - 3cqi), rgba(0,0,0,0.12)), linear-gradient(180deg, rgba(255,255,255,0.35), transparent 30%), var(--surface)',
                boxShadow:
                  isHovered || isFocusedOpening
                    ? 'inset 0 0 0 1.1cqi rgba(255,255,255,0.4), inset 0 0 0 1.5cqi rgba(0,0,0,0.08), inset 0 0 0 3.6cqi rgba(255,255,255,0.16), 0 0 0 1px rgba(0,0,0,0.08), 2cqi 5cqi 9cqi rgba(26,24,24,0.35)'
                    : 'inset 0 0 0 1.1cqi rgba(255,255,255,0.28), inset 0 0 0 1.5cqi rgba(0,0,0,0.07), inset 0 0 0 3.6cqi rgba(255,255,255,0.12), 0 0 0 1px rgba(0,0,0,0.06), 1.5cqi 2.5cqi 4.5cqi rgba(26,24,24,0.2)',
              }}
            >
              <div
                className="absolute left-[4.6cqi] right-[4.6cqi] top-[4.6cqi] bottom-0 rounded-t-[45.4cqi] border-[0.45cqi] border-black/10 dark:border-white/10 border-b-0 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Perspective Chamber (.opening) */}
            <div
              ref={(el) => {
                openingRefs.current[refIdx] = el;
              }}
              className="absolute left-[7.5cqi] right-[7.5cqi] top-[7.5cqi] bottom-0 rounded-t-[42.5cqi]"
              style={{
                perspective: '160cqi',
                perspectiveOrigin: '50% 42%',
              }}
            >
              {/* Dark Room Behind Door (.room) */}
              <div
                className="absolute inset-0 rounded-t-[42.5cqi] bg-[#050505] overflow-hidden"
                style={{
                  boxShadow:
                    'inset 2cqi 0 4cqi rgba(0,0,0,0.85), inset 0 2cqi 4cqi rgba(0,0,0,0.85)',
                }}
              >
                {project.thumbnailUrl ? (
                  <div
                    className="relative w-full h-full"
                    style={{
                      opacity: phase === 'pushing' || phase === 'open' ? 0 : 0.45,
                      transition: shouldReduceMotion ? 'none' : 'opacity 320ms ease',
                    }}
                  >
                    <Image
                      src={project.thumbnailUrl}
                      alt=""
                      fill
                      sizes="300px"
                      className="object-cover object-center brightness-75 contrast-110"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/50 to-transparent" />
                  </div>
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#111216] to-[#050505] text-center"
                    style={{
                      opacity: phase === 'pushing' || phase === 'open' ? 0 : 1,
                      transition: shouldReduceMotion ? 'none' : 'opacity 320ms ease',
                    }}
                  >
                    <Code2 className="w-8 h-8 text-[#0B7658] mb-2" aria-hidden="true" />
                    <span className="text-[11px] font-mono text-neutral-400 uppercase tracking-widest">
                      {project.title}
                    </span>
                  </div>
                )}

                {/* Interior Ambient & Rim Glow */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at 65% 55%, rgba(${theme.glow}, 0.42) 0%, transparent 72%)`,
                    opacity: phase === 'pushing' ? 0.15 : isHovered ? 0.8 : 0.25,
                    transition: shouldReduceMotion ? 'none' : 'opacity 450ms ease',
                  }}
                />
                <div
                  className="absolute inset-0 pointer-events-none rounded-t-[42.5cqi]"
                  style={{
                    boxShadow:
                      'inset 0 0 5cqi rgba(255,255,255,0.22), inset 0 0 1.2cqi rgba(255,255,255,0.25)',
                    opacity: isHovered || isFocusedOpening ? 1 : 0,
                    transition: shouldReduceMotion
                      ? 'none'
                      : `opacity 500ms ${DOORS_MOTION.softEase}`,
                  }}
                />
              </div>

              {/* 3D Door Leaf (.door) */}
              <div
                ref={(el) => {
                  doorLeafRefs.current[refIdx] = el;
                }}
                className="relative w-full h-full rounded-t-[42.5cqi]"
                style={{
                  transformOrigin: '0 50%',
                  transform: 'rotateY(0deg)',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform',
                  background: `linear-gradient(100deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 30%, rgba(0,0,0,0.18) 100%), ${theme.door}`,
                  boxShadow:
                    'inset 0 0 0 0.4cqi rgba(0,0,0,0.28), inset 0.8cqi 0 0 rgba(255,255,255,0.08), 3cqi 4cqi 10cqi rgba(0,0,0,0.4)',
                }}
              >
                {/* 3D Slab Thickness Edge */}
                <div
                  className="absolute top-[40cqi] bottom-0 right-0 w-[3.4cqi] pointer-events-none"
                  style={{
                    transformOrigin: '100% 50%',
                    transform: 'rotateY(-90deg)',
                    background: `linear-gradient(180deg, rgba(255,255,255,0.08), rgba(0,0,0,0.28)), ${theme.door}`,
                    filter: 'brightness(0.62)',
                  }}
                  aria-hidden="true"
                />

                {/* Fluted Molding Grooves */}
                <div
                  className="absolute left-[4.8cqi] right-[4.8cqi] top-[8cqi] bottom-[9cqi] rounded-t-[34.5cqi] rounded-b-[1.2cqi] pointer-events-none"
                  style={{
                    background:
                      'repeating-linear-gradient(90deg, rgba(255,255,255,0.075) 0, rgba(255,255,255,0.02) 1cqi, rgba(0,0,0,0.13) 2.1cqi, rgba(255,255,255,0.075) 2.8cqi)',
                    boxShadow:
                      'inset 0 0 0 0.3cqi rgba(0,0,0,0.16), inset 1cqi 1.2cqi 2cqi rgba(0,0,0,0.28), inset -0.6cqi -0.6cqi 1cqi rgba(255,255,255,0.07)',
                  }}
                />

                {/* Brass Nameplate */}
                <div
                  className="absolute left-1/2 top-[31%] -translate-x-1/2 -translate-y-1/2 w-[62cqi] py-[2.6cqi] px-[3.5cqi] rounded-[1cqi] text-center uppercase tracking-[0.09em] font-semibold text-[5.4cqi] leading-tight select-none pointer-events-none z-10 font-heading"
                  style={{
                    color: '#2b2112',
                    textShadow:
                      '0 0.28cqi 0 rgba(255,238,196,0.55), 0 -0.15cqi 0 rgba(0,0,0,0.25)',
                    background:
                      'linear-gradient(160deg, #efdfb2 0%, #c9a866 28%, #e3cc92 48%, #a98747 72%, #d2b67a 100%)',
                    boxShadow:
                      '0 0.5cqi 1cqi rgba(0,0,0,0.4), inset 0 0.3cqi 0 rgba(255,250,228,0.7), inset 0 -0.3cqi 0 rgba(88,62,22,0.45)',
                  }}
                >
                  <span className="absolute left-[1.6cqi] top-1/2 -translate-y-1/2 w-[1.6cqi] h-[1.6cqi] rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff3cf,#8f6f33_70%)] shadow-sm" />
                  <span className="absolute right-[1.6cqi] top-1/2 -translate-y-1/2 w-[1.6cqi] h-[1.6cqi] rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff3cf,#8f6f33_70%)] shadow-sm" />
                  <span className="line-clamp-2">{project.title}</span>
                </div>

                {/* Brass Lever Handle & Lock */}
                <div
                  className="absolute right-[7cqi] top-[59%] w-[9.4cqi] h-[9.4cqi] rounded-full z-10 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle at 36% 30%, #fff6dc 0, #e6cb8a 14%, #b8934c 40%, #80602a 70%, #4d3816 100%)',
                    boxShadow:
                      '0 0 0 0.35cqi rgba(0,0,0,0.22), 0.9cqi 1.5cqi 2cqi rgba(0,0,0,0.45), inset -0.7cqi -0.9cqi 1.1cqi rgba(40,26,6,0.55), inset 0.5cqi 0.6cqi 0.8cqi rgba(255,248,222,0.5)',
                  }}
                >
                  <div
                    className="absolute inset-[2.3cqi] rounded-full"
                    style={{
                      background:
                        'radial-gradient(circle at 38% 32%, #fff3d0, #c9a45c 45%, #6f5122 100%)',
                      boxShadow: '0.4cqi 0.7cqi 0.9cqi rgba(0,0,0,0.45)',
                    }}
                  />
                  <div
                    className="absolute right-[3.6cqi] top-[2.75cqi] w-[23cqi] h-[3.9cqi] rounded-l-[2.4cqi] rounded-r-[1.6cqi]"
                    style={{
                      transformOrigin: 'calc(100% - 1.9cqi) 50%',
                      transform: isPressed
                        ? `rotate(${DOORS_MOTION.leverPressDeg}deg)`
                        : 'rotate(0deg)',
                      background:
                        'linear-gradient(180deg, #fff5d6 0%, #ecd395 16%, #c39d55 42%, #8e6a2d 72%, #5c4119 100%)',
                      boxShadow:
                        '0.3cqi 2.4cqi 2.2cqi rgba(0,0,0,0.38), 0 0.4cqi 0.4cqi rgba(0,0,0,0.25)',
                      transition: shouldReduceMotion
                        ? 'none'
                        : `transform ${DOORS_MOTION.leverPressMs}ms ${DOORS_MOTION.leverEase}`,
                    }}
                  />
                  <div
                    className="absolute left-1/2 top-[calc(100%+6.5cqi)] -translate-x-1/2 w-[5.4cqi] h-[10.5cqi] rounded-[2.7cqi]"
                    style={{
                      background:
                        'radial-gradient(ellipse at 38% 28%, #fff3d0 0, #d9b86f 22%, #a07b37 55%, #5e4419 100%)',
                      boxShadow:
                        '0 0 0 0.3cqi rgba(0,0,0,0.2), 0.6cqi 1cqi 1.4cqi rgba(0,0,0,0.42)',
                    }}
                  >
                    <div className="absolute left-1/2 top-[30%] -translate-x-1/2 w-[2cqi] h-[2cqi] rounded-full bg-[#140d04]" />
                    <div className="absolute left-1/2 top-[calc(30%+1.3cqi)] -translate-x-1/2 w-[1cqi] h-[3cqi] rounded-b-[0.3cqi] bg-[#140d04]" />
                  </div>
                </div>

                {/* Door Swing Darkness Overlay */}
                <div
                  ref={(el) => {
                    doorShadeRefs.current[refIdx] = el;
                  }}
                  className="absolute inset-0 rounded-t-[42.5cqi] bg-black pointer-events-none"
                  style={{ opacity: 0 }}
                />
              </div>

              {/* Glowing Threshold Sill */}
              <div
                className="absolute left-[3cqi] right-[3cqi] bottom-0 h-[1.1cqi] rounded-[1cqi] pointer-events-none z-10"
                style={{
                  background: `rgba(${theme.glow}, 0.95)`,
                  filter: 'blur(0.7cqi)',
                  opacity: isFocusedOpening ? 1 : isHovered ? 0.85 : 0.4,
                  transition: shouldReduceMotion
                    ? 'none'
                    : `opacity 500ms ${DOORS_MOTION.softEase}`,
                }}
              />
            </div>

            {/* Floor Spill Light Pool */}
            <div
              className="absolute -left-[10cqi] -right-[10cqi] top-full h-[30cqi] pointer-events-none z-20"
              style={{
                background: `radial-gradient(42% 60% at 50% 0%, rgba(${theme.glow}, 0.5), transparent 100%)`,
                filter: 'blur(1.2cqi)',
                opacity: isFocusedOpening ? 0.9 : isHovered ? 0.7 : 0.3,
                transition: shouldReduceMotion
                  ? 'none'
                  : `opacity 500ms ${DOORS_MOTION.softEase}`,
              }}
            />
          </button>
        </div>

        {/* Desktop Caption under door (dims smoothly when focusing a door) */}
        {!mobileMode && (
          <div
            className="w-full mt-5 px-1 flex flex-col gap-1.5"
            style={{
              opacity: isFocusing ? 0.15 : 1,
              transition: shouldReduceMotion
                ? 'none'
                : `opacity 400ms ${DOORS_MOTION.softEase}`,
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-bold text-[#0B7658] bg-[#0B7658]/10 px-2 py-0.5 rounded border border-[#0B7658]/20 shrink-0">
                  {formattedNum}
                </span>
                <h3 className="text-base font-bold tracking-tight text-[var(--foreground)] truncate font-heading">
                  {project.title}
                </h3>
              </div>
            </div>
            {project.tagline && (
              <p className="text-xs text-[var(--muted)] leading-relaxed line-clamp-2">
                {project.tagline}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="relative w-full overflow-x-clip"
      onPointerMove={(e) => {
        if (canFineHover && badgeShownRef.current) {
          moveBadge(e.clientX, e.clientY);
        }
      }}
    >
      {/* Reference Cursor Follower Pill (#doorCursor) */}
      <div
        ref={badgeRef}
        className="fixed left-0 top-0 z-[90] pointer-events-none hidden sm:block rounded-full bg-[var(--foreground)] text-[var(--background)] px-4 py-2.5 text-[13px] font-medium tracking-[0.01em] whitespace-nowrap shadow-[0_0.5rem_1.5rem_-0.5rem_rgba(0,0,0,0.45)]"
        style={{
          opacity: 0,
          transition: shouldReduceMotion
            ? 'none'
            : `opacity ${DOORS_MOTION.cursorBadgeFadeMs}ms ease`,
        }}
        aria-hidden="true"
      >
        Click to enter
      </div>

      {/* Seamless Dark Interior Handoff Veil */}
      <div
        className="fixed inset-0 z-[45] bg-[#050505] pointer-events-none"
        style={{
          opacity: veilVisible ? 1 : 0,
          transition: shouldReduceMotion
            ? `opacity ${DOORS_MOTION.reducedMotionFadeMs}ms ease`
            : 'opacity 240ms ease',
        }}
        aria-hidden="true"
      />

      {/* Push-in Stage Wrapper */}
      <div
        ref={stageRef}
        className="relative pt-16 sm:pt-20 lg:pt-24 pb-16 sm:pb-24 bg-gradient-to-b from-[var(--background)] via-[var(--surface)] to-[var(--background)] border-b border-[var(--line)]"
        style={{ willChange: phase === 'pushing' || phase === 'closing' ? 'transform' : 'auto' }}
      >
        <div className="shell relative z-10">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[var(--line)]">
            <div>
              <div className="inline-flex items-center gap-2">
                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[var(--muted)]">
                  02 / SELECTED WORK
                </span>
                <span className="h-[2px] w-6 bg-[#0B7658] rounded-full" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[var(--foreground)] font-heading">
                Engineering Doors
              </h2>
            </div>

            <div className="shrink-0">
              <Link
                href="/projects"
                className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] hover:bg-[var(--chip-bg-h)] text-xs font-semibold uppercase tracking-wider text-[var(--foreground)] hover:text-[#0B7658] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
              >
                <span>View all projects ({projects.length})</span>
                <span
                  className="transform transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            </div>
          </div>

          {/* Desktop Wall Grid + Floating Side Info */}
          <div className="hidden sm:block relative pt-14 pb-8">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-10 lg:gap-12 justify-items-center">
              {displayProjects.map((project, idx) => renderDoorUnit(project, idx, false))}
            </div>

            {/* Side Info List (.dinfo) built from real project fields */}
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 max-w-sm ${
                infoOnLeft ? 'left-4 lg:left-8' : 'right-4 lg:right-8'
              }`}
              style={{
                opacity: hoveredProject ? 1 : 0,
                transform: hoveredProject ? 'translate3d(0, 0, 0)' : 'translate3d(0, 10px, 0)',
                transition: shouldReduceMotion
                  ? 'none'
                  : `opacity 380ms ease 60ms, transform 480ms ${DOORS_MOTION.softEase} 60ms`,
              }}
              aria-hidden="true"
            >
              {hoveredProject && (
                <div className="space-y-3">
                  <h3 className="text-3xl font-semibold tracking-tight leading-tight text-[var(--foreground)]">
                    {hoveredProject.title}
                  </h3>
                  {hoveredProject.tagline && (
                    <p className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B7658]">
                      {hoveredProject.tagline}
                    </p>
                  )}
                  {hoveredProject.description && (
                    <p className="text-sm text-[var(--foreground)]/85 leading-relaxed line-clamp-3">
                      {hoveredProject.description}
                    </p>
                  )}
                  {hoveredProject.tags && hoveredProject.tags.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5 pt-1">
                      {hoveredProject.tags.slice(0, 5).map((tag) => (
                        <li
                          key={tag}
                          className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[var(--chip-bg)] border border-[var(--line)] text-[var(--foreground)]"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Focused-Door Scroll Scene (< 640px) */}
          <div
            ref={mobileWrapRef}
            className="sm:hidden relative -mx-4 px-4"
            style={{
              height:
                displayProjects.length > 1
                  ? `calc(100svh + ${(displayProjects.length - 1) * 55}svh)`
                  : 'auto',
            }}
          >
            <div className="sticky top-0 h-[100svh] flex flex-col justify-between pt-16 pb-6 overflow-x-clip">
              {/* Focused Door Real Project Info */}
              <div className="pt-3 border-t border-[var(--line)] space-y-2">
                <h3 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                  {activeMobileProject.title}
                </h3>
                {activeMobileProject.tagline && (
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#0B7658]">
                    {activeMobileProject.tagline}
                  </p>
                )}
                {activeMobileProject.description && (
                  <p className="text-sm text-[var(--muted)] leading-snug line-clamp-2">
                    {activeMobileProject.description}
                  </p>
                )}
                {activeMobileProject.tags && activeMobileProject.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {activeMobileProject.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--chip-bg)] border border-[var(--line)] text-[var(--foreground)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {displayProjects.length > 1 && (
                  <div className="flex items-center gap-1.5 pt-2" aria-hidden="true">
                    {displayProjects.map((p, k) => (
                      <span
                        key={p.id || k}
                        className="h-1.5 rounded-full bg-[var(--foreground)]"
                        style={{
                          width: k === mobileIdx ? '1.3rem' : '0.4rem',
                          opacity: k === mobileIdx ? 1 : 0.22,
                          transition: shouldReduceMotion
                            ? 'none'
                            : 'width 350ms cubic-bezier(0.16, 1, 0.3, 1), opacity 350ms ease',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Horizontal Door Track */}
              <div className="overflow-visible pt-4">
                <div
                  ref={mobileRowRef}
                  className="flex items-end"
                  style={{
                    gap: 'calc(50vw - 28vw + 0.75rem)',
                    paddingInline: 'calc(50% - 28vw)',
                    willChange: 'transform',
                  }}
                >
                  {displayProjects.map((project, idx) => renderDoorUnit(project, idx, true))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-8 border-t border-[var(--line)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-[var(--muted)] font-mono">
              Displaying {displayProjects.length} of {projects.length} curated engineering projects
            </span>
            <Link
              href="/projects"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0B7658] hover:text-[#096148] transition-colors"
            >
              <span>Explore all projects archive</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Project Overview Panel Modal */}
      <ProjectOverviewModal
        project={selectedProject}
        projects={displayProjects}
        isOpen={isModalOpen}
        isExiting={isModalExiting}
        onClose={handleCloseModal}
        onSelectProject={(p) => setSelectedProject(p)}
      />
    </div>
  );
}
