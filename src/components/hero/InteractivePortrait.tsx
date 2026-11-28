'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Image from 'next/image';
import { useReducedMotion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { computeStampAlpha, TRAIL_TOTAL_MS } from '@/lib/utils/trailAlpha';

interface Stamp {
  x: number;
  y: number;
  r: number;
  bornAt: number;
}

interface InteractivePortraitProps {
  onOpenDevCard?: () => void;
}

export default function InteractivePortrait({ onOpenDevCard }: InteractivePortraitProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gradSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const colorImgRef = useRef<HTMLImageElement | null>(null);

  const [isFocused, setIsFocused] = useState(false);
  const prefersReduced = useReducedMotion();

  // Animation and trail state stored in refs to avoid re-renders
  const animFrameIdRef = useRef<number | null>(null);
  const stampsRef = useRef<Stamp[]>([]);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const renderFrameRef = useRef<(now: number) => void>(() => {});

  // Setup offscreen canvases, radial brush sprite, and color image
  useEffect(() => {
    const mask = document.createElement('canvas');
    maskCanvasRef.current = mask;

    // Pre-bake 256x256 soft radial brush matching reference stops (0->1, 0.55->0.82, 1->0)
    const sprite = document.createElement('canvas');
    sprite.width = 256;
    sprite.height = 256;
    const sCtx = sprite.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.82)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
    }
    gradSpriteRef.current = sprite;

    const img = new window.Image();
    img.src = '/images/my-photo.png';
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      colorImgRef.current = img;
    };

    // IntersectionObserver to pause loop when portrait is off-screen
    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting && stampsRef.current.length > 0 && !animFrameIdRef.current) {
          animFrameIdRef.current = requestAnimationFrame((t) => renderFrameRef.current(t));
        }
      },
      { threshold: 0.05 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, []);

  // Resize handler to match container CSS size & devicePixelRatio
  const syncCanvasSize = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const mask = maskCanvasRef.current;
    if (!container || !canvas || !mask) return;

    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      mask.width = w;
      mask.height = h;

      const mCtx = mask.getContext('2d');
      if (mCtx) mCtx.clearRect(0, 0, w, h);
    }
  }, []);

  useEffect(() => {
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);
    return () => window.removeEventListener('resize', syncCanvasSize);
  }, [syncCanvasSize]);

  // Main animation frame: time-based trail mask + silhouette-clipped color composite
  const renderFrame = useCallback((now: number) => {
    const canvas = canvasRef.current;
    const mask = maskCanvasRef.current;
    const sprite = gradSpriteRef.current;
    const colorImg = colorImgRef.current;

    if (!canvas || !mask || !sprite || !colorImg || !colorImg.naturalWidth) {
      if (isVisibleRef.current && stampsRef.current.length > 0) {
        animFrameIdRef.current = requestAnimationFrame((t) => renderFrameRef.current(t));
      } else {
        animFrameIdRef.current = null;
      }
      return;
    }

    const mCtx = mask.getContext('2d');
    const ctx = canvas.getContext('2d');
    if (!mCtx || !ctx) return;

    // Prune expired stamps strictly by elapsed wall time (60Hz/120Hz invariant)
    const liveStamps = stampsRef.current.filter((s) => now - s.bornAt < TRAIL_TOTAL_MS);
    stampsRef.current = liveStamps;

    if (liveStamps.length === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      mCtx.clearRect(0, 0, mask.width, mask.height);
      animFrameIdRef.current = null;
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    mCtx.clearRect(0, 0, mask.width, mask.height);
    mCtx.save();
    mCtx.globalCompositeOperation = 'source-over';
    for (const s of liveStamps) {
      const alpha = computeStampAlpha(now - s.bornAt);
      if (alpha <= 0.002) continue;
      const r = s.r * dpr;
      mCtx.globalAlpha = alpha;
      mCtx.drawImage(sprite, s.x * dpr - r, s.y * dpr - r, r * 2, r * 2);
    }
    mCtx.restore();

    // Composite colour image (object-contain object-bottom) clipped by mask
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / colorImg.naturalWidth, canvas.height / colorImg.naturalHeight);
    const dw = colorImg.naturalWidth * scale;
    const dh = colorImg.naturalHeight * scale;
    const dx = (canvas.width - dw) / 2;
    const dy = canvas.height - dh;

    ctx.save();
    ctx.drawImage(colorImg, dx, dy, dw, dh);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (isVisibleRef.current) {
      animFrameIdRef.current = requestAnimationFrame((t) => renderFrameRef.current(t));
    } else {
      animFrameIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    renderFrameRef.current = renderFrame;
  }, [renderFrame]);

  const ensureAnimationLoop = () => {
    if (!animFrameIdRef.current && isVisibleRef.current) {
      animFrameIdRef.current = requestAnimationFrame((t) => renderFrameRef.current(t));
    }
  };

  // Paint spotlight and interpolate between positions for a continuous streak
  const handlePointerStroke = (clientX: number, clientY: number) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
      lastPosRef.current = null;
      return;
    }

    // Scaled ~9% down from reference 143px to match smaller portrait
    const radius = Math.min(Math.max(rect.width * 0.37, 88), 122);
    const now = performance.now();
    const stamps = stampsRef.current;

    if (lastPosRef.current) {
      const dx = x - lastPosRef.current.x;
      const dy = y - lastPosRef.current.y;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(radius * 0.25, 8);
      const steps = Math.min(Math.max(1, Math.ceil(dist / step)), 50);

      for (let i = 1; i <= steps; i++) {
        stamps.push({
          x: lastPosRef.current.x + (dx * i) / steps,
          y: lastPosRef.current.y + (dy * i) / steps,
          r: radius,
          bornAt: now,
        });
      }
    } else {
      stamps.push({ x, y, r: radius, bornAt: now });
    }

    if (stamps.length > 220) {
      stamps.splice(0, stamps.length - 220);
    }

    lastPosRef.current = { x, y };
    ensureAnimationLoop();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    handlePointerStroke(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    handlePointerStroke(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    lastPosRef.current = null;
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* Interactive Cut-Out Portrait Container (~9% smaller, anchored to bottom strip) */}
      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label="Interactive portrait of Kiran Sinha. Move cursor or touch to reveal color spotlight."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        className="relative w-[254px] sm:w-[290px] lg:w-[328px] aspect-[515/1024] cursor-pointer select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--background)] transition-shadow touch-pan-y"
      >
        {/* Floating "My developer card" Badge on the portrait (Chest area, face clear) */}
        {onOpenDevCard && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDevCard();
            }}
            className="absolute top-[52%] sm:top-[48%] -left-3 sm:-left-6 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--background)]/95 backdrop-blur-md shadow-xl text-xs font-semibold text-[var(--foreground)] hover:border-[#0B7658] hover:scale-105 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
            title="Explore Developer Ability Card"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0B7658]" />
            <span>My developer card</span>
          </button>
        )}

        {/* Base Layer: Greyscale cut-out photo */}
        <div className="absolute inset-0 pointer-events-none filter grayscale contrast-[1.03]">
          <Image
            src="/images/my-photo.png"
            alt="Kiran Sinha"
            fill
            priority
            sizes="(max-width: 640px) 254px, (max-width: 1024px) 290px, 328px"
            className="object-contain object-bottom"
          />
        </div>

        {/* Dynamic Colour Layer: Driven by Canvas Spotlight Trail Mask */}
        {!prefersReduced ? (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none object-contain"
          />
        ) : (
          /* Reduced Motion / Keyboard Focus Fallback: Soft Static Centred Reveal */
          <div
            className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ease-out ${
              isFocused ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              maskImage: 'radial-gradient(circle at 45% 35%, black 20%, transparent 65%)',
              WebkitMaskImage: 'radial-gradient(circle at 45% 35%, black 20%, transparent 65%)',
            }}
          >
            <Image
              src="/images/my-photo.png"
              alt=""
              fill
              sizes="(max-width: 640px) 280px, (max-width: 1024px) 320px, 360px"
              className="object-contain"
            />
          </div>
        )}
      </div>
    </div>
  );
}
