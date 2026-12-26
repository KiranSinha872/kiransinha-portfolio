'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import { homepageLimit, rankProjects } from '@/lib/utils/projectSelection';
import { ArrowRight, Code2 } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import type { Project } from '@/types';
import type { MonitorHandle } from './ProjectMonitor';
import ProjectOverviewModal from './ProjectOverviewModal';
import {
  DOORS_MOTION,
  mobileDwell,
  computePushInFrame,
} from '@/lib/config/doorsMotion';

interface ProjectDoorsProps {
  projects: Project[];
}

type DoorPhase = 'idle' | 'opening' | 'pushing' | 'open' | 'closing';

type CameraPath = { frames: Keyframe[]; viewportOrigin: string; stageOrigin: string };

function playCamera(stage: HTMLElement, path: CameraPath, entering: boolean, prepare: (snapshot: boolean) => void, finish: () => void) {
  const root = document.documentElement;
  const options: KeyframeAnimationOptions = {
    duration: entering ? DOORS_MOTION.pushInDurationMs : DOORS_MOTION.pullOutDurationMs,
    direction: entering ? 'normal' : 'reverse',
    fill: 'both',
  };
  let stopped = false;
  let animation: Animation | undefined;
  let transition: ViewTransition | undefined;
  const playOnStage = () => {
    if (stopped) return;
    prepare(false);
    stage.style.transformOrigin = path.stageOrigin;
    animation = stage.animate(path.frames, options);
    animation.onfinish = finish;
  };

  if (typeof document.startViewTransition === 'function' && 'pseudoElement' in KeyframeEffect.prototype) {
    root.dataset.doorCamera = entering ? 'enter' : 'leave';
    root.style.setProperty('--door-camera-origin', path.viewportOrigin);
    // Move the viewport snapshot so the intricate door never needs to rasterize at room scale.
    transition = document.startViewTransition(() => {
      if (!stopped) flushSync(() => prepare(true));
    });
    transition.ready.then(() => {
      if (stopped) return;
      animation = root.animate(path.frames, {
        ...options, pseudoElement: entering ? '::view-transition-old(root)' : '::view-transition-new(root)',
      });
      animation.onfinish = () => { flushSync(finish); };
    }).catch(playOnStage);
    void transition.finished.then(() => {
      if (!stopped) {
        delete root.dataset.doorCamera;
        root.style.removeProperty('--door-camera-origin');
      }
    });
  } else {
    playOnStage();
  }

  return () => {
    stopped = true;
    animation?.cancel();
    transition?.skipTransition();
    delete root.dataset.doorCamera;
    root.style.removeProperty('--door-camera-origin');
    stage.style.removeProperty('transform-origin');
  };
}

const DOOR_THEMES = [
  { door: '#22304a', glow: '75, 140, 220' },
  { door: '#4a3540', glow: '220, 110, 170' },
  { door: '#7a8670', glow: '130, 200, 120' },
  { door: '#a4552c', glow: '230, 130, 70' },
  { door: '#2d2942', glow: '160, 140, 230' },
  { door: '#3d3422', glow: '220, 190, 80' },
];

const emptySubscribe = () => () => {};

export default function ProjectDoors({ projects }: ProjectDoorsProps) {
  const monitor = useRef<MonitorHandle>(null);
  const ranked = useMemo(() => rankProjects(projects), [projects]);
  const displayProjects = useMemo(() => ranked.slice(0, homepageLimit), [ranked]);

  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const shouldReduceMotion = useReducedMotion() === true && hydrated;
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
  const stopCamera = useRef<(() => void) | null>(null);
  const cameraPath = useRef<CameraPath | null>(null);
  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileRowRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const badgeShownRef = useRef(false);

  const doorLeafRefs = useRef<(HTMLDivElement | null)[]>([]);
  const doorShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timersRef = useRef<number[]>([]);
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

  const setDoorAngle = useCallback((idx: number, amount: number) => {
    const leaf = doorLeafRefs.current[idx];
    const shade = doorShadeRefs.current[idx];
    if (leaf) leaf.style.transform = `rotateY(${shouldReduceMotion ? 0 : amount * DOORS_MOTION.fullOpenDeg}deg)`;
    if (shade) shade.style.opacity = String(shouldReduceMotion ? 0 : amount * .5);
  }, [shouldReduceMotion]);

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

  const clearCamera = useCallback(() => {
    stopCamera.current?.();
    stopCamera.current = null;
    cameraPath.current = null;
  }, []);

  const cameraActive = phase !== 'idle';
  useEffect(() => {
    if (!cameraActive) return;
    const root = document.documentElement;
    const original = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = original; };
  }, [cameraActive]);

  // Reset everything cleanly (used on unmount or ESC mid-animation)
  const abortSequenceToIdle = useCallback(() => {
    monitor.current?.stop();
    clearTimers();
    clearCamera();
    setVeilVisible(false);
    setIsModalOpen(false);
    setIsModalExiting(false);
    setSelectedProject(null);
    setPressedIdx(null);

    displayProjects.forEach((_, idx) => {
      setDoorAngle(idx, 0);
      setDoorAngle(idx + 100, 0);
    });
    const idx = activeIdxRef.current;
    activeIdxRef.current = null;
    setActiveIdx(null);
    setPhaseSync('idle');
    if (idx !== null) {
      const refIdx = isMobileScroll ? idx + 100 : idx;
      buttonRefs.current[refIdx]?.focus({ preventScroll: true });
    }
  }, [clearCamera, clearTimers, displayProjects, isMobileScroll, setDoorAngle, setPhaseSync]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      clearCamera();
    };
  }, [clearCamera, clearTimers]);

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

  // Open door sequence
  const handleDoorClick = useCallback(
    (project: Project, idx: number) => {
      if (phaseRef.current !== 'idle') return;

      monitor.current?.start(project);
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
          setDoorAngle(k, 0);
          setDoorAngle(k + 100, 0);
        }
      });

      // Stage 1: Lever press (-32deg)
      setPressedIdx(idx);
      addTimer(() => setPressedIdx(null), DOORS_MOTION.leverReleaseDelayMs);

      // Stage 2: Door swings inward to 70deg
      addTimer(() => {
        if (phaseRef.current === 'opening') {
          setDoorAngle(refIdx, 1);
        }
      }, DOORS_MOTION.doorSwingDelayMs);

      // Aim through the visible gap between the swung leaf and its frame.
      addTimer(() => {
        if (phaseRef.current !== 'opening') return;
        const showOverview = () => {
          setPhaseSync('open');
          setSelectedProject(project);
          setVeilVisible(true);
          setIsModalOpen(true);
        };
        const stage = stageRef.current;
        const leaf = doorLeafRefs.current[refIdx];
        const opening = leaf?.parentElement;
        if (!stage || !leaf || !opening) {
          showOverview();
          return;
        }
        const frame = opening.getBoundingClientRect();
        const edge = Math.min(Math.max(leaf.getBoundingClientRect().right, frame.left), frame.right - 6);
        const cx = (edge + frame.right) / 2;
        const cy = frame.top + frame.height / 2;
        const bounds = stage.getBoundingClientRect();
        const scale = Math.min(DOORS_MOTION.maxScale, DOORS_MOTION.endScaleMultiplier *
          Math.max(innerWidth / Math.max(10, frame.right - edge), innerHeight / Math.max(10, frame.height)));
        // Sample the original exponential path once so the compositor can play both directions.
        const tx = innerWidth / 2 - cx;
        const ty = innerHeight / 2 - cy;
        const keyframes = Array.from({ length: 61 }, (_, i) => {
          const pose = computePushInFrame(i / 60, tx, ty, scale);
          return { transform: `translate3d(${pose.translateX}px, ${pose.translateY}px, 0) scale(${pose.scale})` };
        });
        setPhaseSync('pushing');
        const path = {
          frames: keyframes,
          viewportOrigin: `${cx}px ${cy}px`,
          stageOrigin: `${cx - bounds.left}px ${cy - bounds.top}px`,
        };
        cameraPath.current = path;
        stopCamera.current = playCamera(stage, path, true, setVeilVisible, showOverview);
      }, DOORS_MOTION.pushInDelayMs);
    },
    [addTimer, displayProjects, isMobileScroll, setDoorAngle, setPhaseSync, shouldReduceMotion, showBadge]
  );

  // Fade the overview and return the door to its resting angle.
  const handleCloseModal = useCallback(() => {
    if (phaseRef.current !== 'open') return;
    monitor.current?.stop();
    const idx = activeIdxRef.current;
    const refIdx = idx !== null ? (isMobileScroll ? idx + 100 : idx) : null;

    if (shouldReduceMotion) {
      clearCamera();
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
      const uncover = () => {
        setIsModalOpen(false);
        setIsModalExiting(false);
        setSelectedProject(null);
        setVeilVisible(false);
      };
      const finishClose = () => {
        clearCamera();
        if (refIdx !== null) {
          setDoorAngle(refIdx, 0);
          buttonRefs.current[refIdx]?.focus({ preventScroll: true });
        }
        activeIdxRef.current = null;
        setActiveIdx(null);
        setPhaseSync('idle');
      };
      const path = cameraPath.current;
      stopCamera.current?.();
      if (stageRef.current && path) {
        stopCamera.current = playCamera(stageRef.current, path, false, uncover, finishClose);
      } else {
        uncover();
        finishClose();
      }
    }, DOORS_MOTION.modalFadeMs);
  }, [addTimer, clearCamera, isMobileScroll, setDoorAngle, setPhaseSync, shouldReduceMotion]);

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
    const darkenRoom = isFocusedOpening && phase !== 'closing';
    const dimmed = isFocusing && !isHovered;
    const formattedNum = String(idx + 1).padStart(2, '0');

    return (
      <div
        key={project.id || project.slug || idx}
        className={
          mobileMode
            ? 'shrink-0 w-[56vw] max-w-[230px] flex flex-col items-center'
            : 'w-full max-w-[290px] flex flex-col items-center motion-safe:will-change-[opacity]'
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
          setDoorAngle(refIdx, DOORS_MOTION.hoverCrackDeg / DOORS_MOTION.fullOpenDeg);
          moveBadge(e.clientX, e.clientY);
          showBadge(true);
        }}
        onPointerLeave={() => {
          if (!canFineHover || phaseRef.current !== 'idle') return;
          setHoveredIdx((prev) => (prev === idx ? null : prev));
          setDoorAngle(refIdx, 0);
          showBadge(false);
        }}
      >
        <div
          className="relative w-full aspect-[1/2.25] select-none motion-safe:will-change-transform"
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
            className={`project-door-trigger relative block w-full h-full rounded-t-[50cqi] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-4 ${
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
                      opacity: darkenRoom ? 0 : 0.45,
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
                      opacity: darkenRoom ? 0 : 1,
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
                    opacity: darkenRoom ? 0.15 : isHovered ? 0.8 : 0.25,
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
                  transition: shouldReduceMotion ? 'none' : 'transform 450ms cubic-bezier(.2,.75,.22,1)',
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
                  style={{ opacity: 0, transition: 'opacity 450ms ease-out' }}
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
        data-door-phase={phase}
        style={{ willChange: cameraActive && !shouldReduceMotion ? 'transform' : undefined }}
        className="relative py-10 sm:py-14 bg-gradient-to-b from-[var(--background)] via-[var(--surface)] to-[var(--background)] border-b border-[var(--line)]"
      >
        <div className="shell relative z-10">
          {/* Section Header */}
          <div className="stagger flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--line)]">
            <div>
              <div className="inline-flex items-center gap-2">
                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[var(--muted)]">
                  03 / Selected work
                </span>
                <span className="h-[2px] w-6 bg-[#0B7658] rounded-full" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--foreground)] font-heading">
                Engineering Doors
              </h2>
            </div>

            <Link href="/projects" className="action-link shrink-0">
              View All Projects ({projects.length}) <ArrowRight size={20} aria-hidden />
            </Link>
          </div>

          {/* Desktop Wall Grid + Floating Side Info */}
          <div className="hidden sm:block relative pt-10">
            <div className="stagger grid grid-cols-3 gap-4 lg:gap-12 justify-items-center">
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
              <div className="reveal pt-3 border-t border-[var(--line)] space-y-2">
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
                  className="stagger flex items-end"
                  style={{
                    gap: 'calc(50vw - 28vw + 0.75rem)',
                    paddingInline: 'calc(50% - 28vw)',
                    transition: shouldReduceMotion ? 'none' : 'transform 450ms cubic-bezier(.2,.75,.22,1)',
                  willChange: 'transform',
                  }}
                >
                  {displayProjects.map((project, idx) => renderDoorUnit(project, idx, true))}
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Project Overview Panel Modal */}
      {/* Keep the same player connected from the first possible click through every project. */}
      {hydrated && <ProjectOverviewModal
        monitor={monitor}
        project={selectedProject ?? ranked[0]}
        projects={ranked}
        isOpen={isModalOpen}
        isExiting={isModalExiting}
        onClose={handleCloseModal}
        onSelectProject={(p) => {
          if (phaseRef.current !== 'open') return;
          monitor.current?.start(p);
          setSelectedProject(p);
        }}
      />}
    </div>
  );
}
