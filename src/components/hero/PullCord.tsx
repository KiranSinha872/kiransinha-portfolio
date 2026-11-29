'use client';

import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';

export default function PullCord() {
  const { mode, toggleMode } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const effectiveMode = mounted ? mode : 'light';
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const hit = hitRef.current;
    if (!wrap || !canvas || !hit) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = 26;
    const G = 4600;
    const STEP = 1 / 120;
    const ITER = 16;

    let dpr = 1;
    let W = 340;
    let H = 520;
    let L = 220;
    let EXT_MAX = 72;
    let HIDDEN = 90;
    let seg = 10;
    let ax = 280;
    let thick = 3.7;
    let knobS = 1.3;

    interface Point {
      x: number;
      y: number;
      px: number;
      py: number;
      w: number;
    }

    const pts: Point[] = [];
    let ext = 0;
    let extV = 0;
    let armed = true;
    let grab = -1;
    let grabOff = { x: 0, y: 0 };
    let target: { x: number; y: number } | null = null;
    let ptr: { x: number; y: number } | null = null;
    let ptrPrev: { x: number; y: number } | null = null;
    let downAt = 0;
    let downPos: { x: number; y: number } | null = null;
    let moved = 0;
    let acc = 0;
    let lastT = 0;
    let t = 0;
    let touchedAt = 0;
    let live = false;
    let animId: number | null = null;
    let brushLast: { x: number; y: number } | null = null;

    function wake() {
      touchedAt = performance.now();
      if (!live) {
        live = true;
        lastT = 0;
        acc = 0;
        animId = requestAnimationFrame(loop);
      }
    }

    function sleep() {
      live = false;
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    }

    function layout() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let offset = 36;

      if (vw >= 1024) {
        L = Math.min(270, Math.max(190, vh * 0.3));
        EXT_MAX = 72;
        thick = 3.7;
        knobS = 1.3;
        // Hang in the right gutter strictly outside the header's nav + theme button
        const headerRight = document.querySelector('header .shell > div:last-child');
        const rightEdge = headerRight?.getBoundingClientRect().right;
        if (rightEdge && vw - rightEdge >= 36) {
          offset = Math.min(44, Math.max(18, (vw - rightEdge) * 0.45));
        } else {
          offset = 24;
        }
      } else if (vw >= 640) {
        L = Math.min(220, Math.max(160, vh * 0.2));
        EXT_MAX = 62;
        thick = 3.4;
        knobS = 1.2;
        const headerRight = document.querySelector('header .shell > div:last-child');
        const leftEdge = headerRight?.getBoundingClientRect().left;
        offset = leftEdge ? Math.max(96, vw - leftEdge + 22) : 112;
      } else {
        L = 70;
        EXT_MAX = 54;
        thick = 3.1;
        knobS = 1.1;
        const headerRight = document.querySelector('header .shell > div:last-child');
        const leftEdge = headerRight?.getBoundingClientRect().left;
        offset = leftEdge ? Math.max(88, vw - leftEdge + 18) : 104;
      }

      HIDDEN = EXT_MAX + 18;
      W = Math.min(vw, 340);
      H = Math.round(L + EXT_MAX + 170);
      wrap!.style.height = `${H}px`;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);

      const newAx = Math.max(24, Math.min(W - 18, W - offset));
      const total = L + HIDDEN;
      seg = total / N;

      if (pts.length === 0) {
        for (let i = 0; i <= N; i++) {
          const x = newAx;
          const y = -HIDDEN + i * seg;
          pts.push({ x, y, px: x, py: y, w: i === 0 ? 0 : i === N ? 0.28 : 1 });
        }
      } else {
        const dx = newAx - ax;
        for (const p of pts) {
          p.x += dx;
          p.px += dx;
        }
      }
      ax = newAx;
      wake();
    }

    function stepPhysics(dt: number) {
      t += dt;
      if (grab < 0) {
        const K = 760;
        const C = 21;
        extV += (-K * ext - C * extV) * dt;
        ext += extV * dt;
      }

      if (ext > EXT_MAX * 0.8 && armed) {
        armed = false;
        toggleMode();
        try {
          navigator.vibrate?.(12);
        } catch {}
      }
      if (ext < EXT_MAX * 0.22) {
        armed = true;
      }

      pts[0].x = pts[0].px = ax;
      pts[0].y = pts[0].py = -HIDDEN + ext;

      const wind = prefersReduced ? 0 : Math.sin(t * 0.63) * 16 + Math.sin(t * 1.71 + 1.3) * 7;
      const damp = grab >= 0 ? 0.992 : 0.9875;
      for (let i = 1; i <= N; i++) {
        if (i === grab) continue;
        const p = pts[i];
        const vx = (p.x - p.px) * damp;
        const vy = (p.y - p.py) * damp;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + wind * dt * dt * (i / N);
        p.y += vy + G * dt * dt;
      }

      if (grab >= 0 && target) {
        const g = pts[grab];
        g.px = g.x;
        g.py = g.y;
        g.x = target.x;
        g.y = target.y;
      }

      for (let k = 0; k < ITER; k++) {
        for (let i = 0; i < N; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const w1 = i === grab ? 0 : p1.w;
          const w2 = i + 1 === grab ? 0 : p2.w;
          const sw = w1 + w2;
          if (!sw) continue;

          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy) || 1e-6;
          const diff = (dist - seg) / dist / sw;

          p1.x += dx * diff * w1;
          p1.y += dy * diff * w1;
          p2.x -= dx * diff * w2;
          p2.y -= dy * diff * w2;
        }
      }

      for (let i = 1; i <= N; i++) {
        const p = pts[i];
        if (p.x < 14) p.x = 14;
        else if (p.x > W - 14) p.x = W - 14;
        if (p.y > H - 46) p.y = H - 46;
      }
    }

    function updateDrag() {
      if (grab < 0 || !ptr) return;
      let tx = ptr.x - grabOff.x;
      let ty = ptr.y - grabOff.y;
      const bx = ax;
      const by = -HIDDEN;
      const reach = grab * seg;

      const dx = tx - bx;
      const dy = ty - by;
      const dist = Math.hypot(dx, dy) || 1e-6;
      let need = dist - reach;

      if (need > EXT_MAX) {
        const over = need - EXT_MAX;
        const allowed = reach + EXT_MAX + (over * 0.14) / (1 + over / 160);
        tx = bx + (dx / dist) * allowed;
        ty = by + (dy / dist) * allowed;
        need = EXT_MAX;
      }

      const targetExt = Math.max(0, need);
      const prevExt = ext;
      ext += (targetExt - ext) * 0.55;
      extV = (ext - prevExt) * 60;
      target = { x: Math.max(14, Math.min(W - 14, tx)), y: Math.min(H - 46, ty) };
    }

    function getLocalPos(e: PointerEvent | MouseEvent | Touch) {
      const r = wrap!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function startDrag(pos: { x: number; y: number }, idx: number) {
      wake();
      grab = idx;
      const g = pts[idx];
      grabOff = { x: pos.x - g.x, y: pos.y - g.y };
      ptr = ptrPrev = pos;
      target = { x: g.x, y: g.y };
      downAt = performance.now();
      downPos = pos;
      moved = 0;
      wrap!.classList.add('dragging');
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
    }

    function onPointerMove(e: PointerEvent) {
      if (grab < 0) return;
      e.preventDefault();
      ptrPrev = ptr;
      ptr = getLocalPos(e);
      if (downPos) {
        moved = Math.max(moved, Math.hypot(ptr.x - downPos.x, ptr.y - downPos.y));
      }
    }

    function tug() {
      wake();
      extV = EXT_MAX * 44;
      pts[N].px = pts[N].x + 1.5;
    }

    function endDrag() {
      if (grab < 0) return;
      const g = pts[grab];
      if (ptr && ptrPrev) {
        const vx = ptr.x - ptrPrev.x;
        const vy = ptr.y - ptrPrev.y;
        g.px = g.x - vx * 0.5;
        g.py = g.y - vy * 0.5;
      }
      const tap = moved < 6 && performance.now() - downAt < 300;
      grab = -1;
      target = null;
      ptr = ptrPrev = null;
      wrap!.classList.remove('dragging');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);

      if (tap) {
        tug();
      }
    }

    const onHitPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      try {
        hit!.setPointerCapture(e.pointerId);
      } catch {}
      startDrag(getLocalPos(e), N);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        tug();
      }
    };

    // Desktop: grab anywhere along the cord, or nudge by brushing past
    const onDocPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || grab >= 0 || e.target === hit) return;
      const p = getLocalPos(e);
      if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) return;
      let best = -1;
      let bd = 11;
      for (let i = 2; i <= N; i++) {
        if (pts[i].y < 0) continue;
        const d = Math.hypot(pts[i].x - p.x, pts[i].y - p.y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best > 0) {
        e.preventDefault();
        startDrag(p, best);
      }
    };

    const onDocPointerMove = (e: PointerEvent) => {
      if (grab >= 0 || e.pointerType !== 'mouse') return;
      const p = getLocalPos(e);
      if (p.x < -20 || p.y < -20 || p.x > W + 20 || p.y > H + 20) {
        brushLast = null;
        return;
      }
      if (brushLast) {
        const vx = p.x - brushLast.x;
        const vy = p.y - brushLast.y;
        for (let i = 2; i <= N; i++) {
          const q = pts[i];
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d < 16) {
            wake();
            const f = (1 - d / 16) * 0.35;
            q.x += vx * f;
            q.y += vy * f * 0.5;
          }
        }
      }
      brushLast = p;
    };

    hit.addEventListener('pointerdown', onHitPointerDown);
    hit.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onDocPointerDown);
    window.addEventListener('pointermove', onDocPointerMove, { passive: true });

    function pathThrough(c: CanvasRenderingContext2D, ps: Point[]) {
      c.beginPath();
      c.moveTo(ps[0].x, ps[0].y);
      for (let i = 1; i < ps.length - 1; i++) {
        const mx = (ps[i].x + ps[i + 1].x) / 2;
        const my = (ps[i].y + ps[i + 1].y) / 2;
        c.quadraticCurveTo(ps[i].x, ps[i].y, mx, my);
      }
      const l = ps[ps.length - 1];
      c.lineTo(l.x, l.y);
    }

    function samples(ps: Point[], spacing: number) {
      const out: { x: number; y: number; tx: number; ty: number }[] = [];
      let carry = 0;
      for (let i = 0; i < ps.length - 1; i++) {
        const a = ps[i];
        const b = ps[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1e-6;
        let s = carry;
        while (s < len) {
          out.push({ x: a.x + (dx * s) / len, y: a.y + (dy * s) / len, tx: dx / len, ty: dy / len });
          s += spacing;
        }
        carry = s - len;
      }
      return out;
    }

    function knobPath(c: CanvasRenderingContext2D) {
      c.beginPath();
      c.moveTo(-3.1, 6.2);
      c.bezierCurveTo(-3.6, 10.5, -9.6, 13.5, -9.6, 22.5);
      c.bezierCurveTo(-9.6, 30.5, -5.4, 35, 0, 35);
      c.bezierCurveTo(5.4, 35, 9.6, 30.5, 9.6, 22.5);
      c.bezierCurveTo(9.6, 13.5, 3.6, 10.5, 3.1, 6.2);
      c.closePath();
    }

    function drawKnob(c: CanvasRenderingContext2D, x: number, y: number, ang: number, shadowOnly: boolean) {
      c.save();
      c.translate(x, y);
      c.rotate(ang - Math.PI / 2);
      c.scale(knobS, knobS);

      if (shadowOnly) {
        knobPath(c);
        c.fill();
        c.fillRect(-3.4, -0.5, 6.8, 7.5);
        c.restore();
        return;
      }

      // Brass ferrule where the cord is crimped
      const fg = c.createLinearGradient(-3.6, 0, 3.6, 0);
      fg.addColorStop(0, '#5b4a2c');
      fg.addColorStop(0.3, '#e8d59e');
      fg.addColorStop(0.55, '#b0924f');
      fg.addColorStop(1, '#4a3a1f');
      c.fillStyle = fg;
      c.beginPath();
      if (typeof c.roundRect === 'function') {
        c.roundRect(-3.5, -0.6, 7, 7.6, 1.2);
      } else {
        c.rect(-3.5, -0.6, 7, 7.6);
      }
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(-3.5, 2.6, 7, 0.7);
      c.fillRect(-3.5, 4.4, 7, 0.6);

      // Turned walnut wooden teardrop body
      knobPath(c);
      const bg = c.createLinearGradient(-9.6, 0, 9.6, 0);
      bg.addColorStop(0, '#24150c');
      bg.addColorStop(0.22, '#6b3f22');
      bg.addColorStop(0.4, '#a8693d');
      bg.addColorStop(0.58, '#7c4828');
      bg.addColorStop(0.85, '#3b2213');
      bg.addColorStop(1, '#1d110a');
      c.fillStyle = bg;
      c.fill();

      c.save();
      knobPath(c);
      c.clip();

      // Wood grain
      c.strokeStyle = 'rgba(30,14,6,0.28)';
      c.lineWidth = 0.55;
      for (let k = -3; k <= 3; k++) {
        c.beginPath();
        c.moveTo(k * 2.4 - 0.6, 8);
        c.bezierCurveTo(k * 2.9 + 1, 16, k * 2.2 - 1, 26, k * 1.6, 35);
        c.stroke();
      }

      // Soft top-left key light + bottom occlusion
      const hl = c.createRadialGradient(-3.6, 17, 0.5, -3.6, 17, 9);
      hl.addColorStop(0, 'rgba(255,226,190,0.42)');
      hl.addColorStop(1, 'rgba(255,226,190,0)');
      c.fillStyle = hl;
      c.fillRect(-10, 6, 20, 30);

      const bo = c.createLinearGradient(0, 24, 0, 35.5);
      bo.addColorStop(0, 'rgba(0,0,0,0)');
      bo.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = bo;
      c.fillRect(-10, 6, 20, 30);
      c.restore();

      // Crisp specular streak
      c.fillStyle = 'rgba(255,240,220,0.38)';
      c.beginPath();
      c.ellipse(-4.4, 20.5, 1.1, 5.2, -0.08, 0, Math.PI * 2);
      c.fill();

      c.restore();
    }

    function renderCanvas() {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const isDark = document.documentElement.dataset.mode === 'dark';
      const sa = isDark ? 0.55 : 0.2;
      const last = pts[N];
      const prev = pts[N - 1];
      const ang = Math.atan2(last.y - prev.y, last.x - prev.x);

      // 1. Cast shadow on wall behind
      ctx.save();
      ctx.translate(7, 11);
      if ('filter' in ctx) ctx.filter = 'blur(3px)';
      ctx.strokeStyle = `rgba(0,0,0,${sa * 0.8})`;
      ctx.lineWidth = thick + 1;
      ctx.lineCap = 'round';
      pathThrough(ctx, pts);
      ctx.stroke();
      ctx.fillStyle = `rgba(0,0,0,${sa})`;
      drawKnob(ctx, last.x, last.y, ang, true);
      ctx.restore();

      // 2. Braided beige cotton cord: dark edge, body, diagonal twist, lit highlight
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      pathThrough(ctx, pts);
      ctx.strokeStyle = '#6f6455';
      ctx.lineWidth = thick + 1.3;
      ctx.stroke();
      ctx.strokeStyle = '#d6ccba';
      ctx.lineWidth = thick;
      ctx.stroke();

      const sm = samples(pts, thick * 1.05);
      ctx.lineWidth = Math.max(0.6, thick * 0.24);
      ctx.strokeStyle = 'rgba(96,82,64,0.55)';
      ctx.beginPath();
      for (const q of sm) {
        if (q.y < -2) continue;
        const nx = -q.ty;
        const ny = q.tx;
        const h = thick * 0.5;
        ctx.moveTo(q.x - nx * h - q.tx * h * 0.7, q.y - ny * h - q.ty * h * 0.7);
        ctx.lineTo(q.x + nx * h + q.tx * h * 0.7, q.y + ny * h + q.ty * h * 0.7);
      }
      ctx.stroke();

      ctx.save();
      ctx.translate(-thick * 0.2, -thick * 0.05);
      pathThrough(ctx, pts);
      ctx.strokeStyle = 'rgba(255,252,244,0.55)';
      ctx.lineWidth = thick * 0.28;
      ctx.stroke();
      ctx.restore();

      // 3. Turned walnut teardrop handle
      drawKnob(ctx, last.x, last.y, ang, false);

      // Position accessible hit target over the wooden handle
      const kx = last.x + Math.cos(ang) * 20 * knobS;
      const ky = last.y + Math.sin(ang) * 20 * knobS;
      hit!.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }

    function loop(now: number) {
      if (!live) return;
      if (!lastT) lastT = now;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      acc += dt;

      updateDrag();
      while (acc >= STEP) {
        stepPhysics(STEP);
        acc -= STEP;
      }

      // Calm swing faster after 2.5s untouched so it settles cleanly
      if (grab < 0 && now - touchedAt > 2500) {
        for (const q of pts) {
          q.px += (q.x - q.px) * 0.06;
          q.py += (q.y - q.py) * 0.06;
        }
      }

      renderCanvas();

      let motion = Math.abs(extV) + Math.abs(ext);
      for (let i = 1; i <= N; i++) {
        motion = Math.max(motion, Math.abs(pts[i].x - pts[i].px) + Math.abs(pts[i].y - pts[i].py));
      }
      if (motion < 0.05 && grab < 0 && Math.abs(ext) < 0.1 && now - touchedAt > 2600) {
        sleep();
      } else {
        animId = requestAnimationFrame(loop);
      }
    }

    layout();
    window.addEventListener('resize', layout);

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        wake();
      } else {
        sleep();
      }
    });
    observer.observe(wrap);

    return () => {
      sleep();
      observer.disconnect();
      window.removeEventListener('resize', layout);
      hit.removeEventListener('pointerdown', onHitPointerDown);
      hit.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onDocPointerDown);
      window.removeEventListener('pointermove', onDocPointerMove);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [toggleMode]);

  return (
    <div
      ref={wrapRef}
      id="cord"
      className="fixed top-0 right-0 w-[min(100%,340px)] h-[520px] z-50 pointer-events-none select-none overflow-hidden"
      aria-hidden="false"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <button
        ref={hitRef}
        id="cordHit"
        type="button"
        role="switch"
        aria-checked={effectiveMode === 'dark'}
        aria-label={`Toggle theme (pull the cord). Current: ${effectiveMode} mode`}
        title="Pull cord to toggle theme"
        className="absolute left-0 top-0 w-16 h-16 -ml-8 -mt-8 rounded-full pointer-events-auto touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#0B7658] focus-visible:outline-offset-2 opacity-0 hover:opacity-10 transition-opacity bg-white/20"
      />
    </div>
  );
}
