'use client';

/**
 * Falling 3D letters — footer piece.
 * Phases 1-3 combined: physics, lighting, theme, parallax, responsive, safety.
 *
 * Font: Helvetiker Bold (three.js built-in) → /public/fonts/helvetiker_bold.typeface.json
 * All tunables are in CONFIG below.
 */

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree, invalidate } from '@react-three/fiber';
import { Center, ContactShadows, Environment, Lightformer, Text3D, useFont } from '@react-three/drei';
import {
  CuboidCollider,
  Physics,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import { useTheme } from '@/components/theme/ThemeProvider';

// ─── All tunables — change nothing else to tweak feel ────────────────────────
const CONFIG = {
  // Physics
  gravity:        -18,
  restitution:    0.22,
  friction:       0.65,
  linearDamping:  0.4,
  angularDamping: 0.5,
  maxVelocity:    18,

  // Drop sequence
  dropHeightBase: 9,
  dropStaggerMs:  110,
  dropSpinMax:    1.2,

  // Pointer drag
  throwScale:     0.7,  // applied directly to world-space velocity
  dragPlaneZ:     0.5,

  // Letter geometry
  letterSize:            1.3,
  letterHeight:          0.42,
  letterBevelSize:       0.045,
  letterBevelSegments:   4,
  letterSpacing:         1.0,   // × letterSize
  wordGap:               1.6,

  // Material (Phase 2)
  roughness:             0.35,
  metalness:             0.12,
  clearcoat:             0.2,   // set to 0 to use MeshStandard instead
  clearcoatRoughness:    0.5,

  // Lighting (Phase 2)
  ambientIntensity:      0.5,
  keyIntensity:          1.6,
  fillIntensity:         0.4,

  // Camera
  fov:            55,
  cameraZ:        13,
  cameraY:        2.0,
  parallaxRange:  0.8,  // max camera x/y shift on mouse move
  parallaxEase:   0.06, // lerp factor (lower = smoother)

  // Canvas
  dprCap:         1.5,
  canvasHeight:   340, // px
} as const;

const FONT_URL  = '/fonts/helvetiker_bold.typeface.json';
const WORD1     = 'KIRAN';
const WORD2     = 'SINHA';
const LETTERS: { char: string; idx: number }[] = [
  ...[...WORD1].map((char, idx) => ({ char, idx })),
  ...[...WORD2].map((char, idx) => ({ char, idx: idx + WORD1.length })),
];

// ─── Theme colours — no flash, no re-mount ───────────────────────────────────
const LETTER_COLOR = {
  dark:  '#E8E4E0',
  light: '#1A1818',
} as const;

// ─── Bounding-box cache (pure, run once per unique char) ─────────────────────
const boxCache = new Map<string, [number, number, number]>();
function measureBox(
  char: string,
  font: ReturnType<typeof useFont>,
): [number, number, number] {
  if (boxCache.has(char)) return boxCache.get(char)!;
  const shapes = font.generateShapes(char, CONFIG.letterSize);
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth:          CONFIG.letterHeight,
    bevelEnabled:   true,
    bevelSize:      CONFIG.letterBevelSize,
    bevelThickness: CONFIG.letterBevelSize,
    bevelSegments:  CONFIG.letterBevelSegments,
  });
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const w = Math.max(0.1, bb.max.x - bb.min.x);
  const h = Math.max(0.1, bb.max.y - bb.min.y);
  const d = Math.max(0.1, bb.max.z - bb.min.z);
  geo.dispose();
  boxCache.set(char, [w, h, d]);
  return [w, h, d];
}

// Compute x positions centred at 0
function computePositions(font: ReturnType<typeof useFont>): number[] {
  const sp     = CONFIG.letterSize * CONFIG.letterSpacing;
  const w1     = [...WORD1].map(c => measureBox(c, font));
  const w2     = [...WORD2].map(c => measureBox(c, font));
  const totalW =
    w1.reduce((s, b) => s + b[0], 0) + sp * (WORD1.length - 1) +
    CONFIG.wordGap +
    w2.reduce((s, b) => s + b[0], 0) + sp * (WORD2.length - 1);

  let x = -totalW / 2;
  const positions: number[] = [];
  for (let i = 0; i < WORD1.length; i++) {
    positions.push(x + w1[i][0] / 2);
    x += w1[i][0] + sp;
  }
  x += CONFIG.wordGap;
  for (let i = 0; i < WORD2.length; i++) {
    positions.push(x + w2[i][0] / 2);
    x += w2[i][0] + sp;
  }
  return positions;
}

// ─── Single letter ────────────────────────────────────────────────────────────
interface LetterProps {
  char: string;
  startX: number;
  dropIndex: number;
  font: ReturnType<typeof useFont>;
  onGrab: (body: RapierRigidBody) => void;
  isDark: boolean;
}

function Letter({ char, startX, dropIndex, font, onGrab, isDark }: LetterProps) {
  const bodyRef  = useRef<RapierRigidBody>(null);
  const matRef   = useRef<THREE.MeshPhysicalMaterial>(null);
  const [alive, setAlive] = useState(false);
  const box      = measureBox(char, font);
  // Deterministic z jitter — golden-ratio spread, pure function of dropIndex
  const startY   = CONFIG.dropHeightBase + dropIndex * 0.25;
  const startZ   = ((dropIndex * 1.618) % 1) * 0.6 - 0.3;

  const targetColor = useMemo(
    () => new THREE.Color(isDark ? LETTER_COLOR.dark : LETTER_COLOR.light),
    [isDark],
  );

  useEffect(() => {
    const t = setTimeout(() => setAlive(true), dropIndex * CONFIG.dropStaggerMs);
    return () => clearTimeout(t);
  }, [dropIndex]);

  // Spin on first frame alive; animate colour on each frame
  const spun = useRef(false);
  useFrame(() => {
    if (!alive) return;
    if (!spun.current && bodyRef.current) {
      spun.current = true;
      const r = CONFIG.dropSpinMax;
      bodyRef.current.applyTorqueImpulse(
        {
          x: (Math.random() - 0.5) * r,
          y: (Math.random() - 0.5) * r,
          z: (Math.random() - 0.5) * r,
        },
        true,
      );
    }
    // Smooth colour transition on theme toggle
    if (matRef.current) {
      matRef.current.color.lerp(targetColor, 0.07);
    }
  });

  if (!alive) return null;

  return (
    <RigidBody
      ref={bodyRef}
      position={[startX, startY, startZ]}
      restitution={CONFIG.restitution}
      friction={CONFIG.friction}
      linearDamping={CONFIG.linearDamping}
      angularDamping={CONFIG.angularDamping}
      canSleep
    >
      <CuboidCollider args={[box[0] / 2, box[1] / 2, box[2] / 2]} />
      <Center>
        <Text3D
          font={FONT_URL}
          size={CONFIG.letterSize}
          height={CONFIG.letterHeight}
          bevelEnabled
          bevelSize={CONFIG.letterBevelSize}
          bevelThickness={CONFIG.letterBevelSize}
          bevelSegments={CONFIG.letterBevelSegments}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (bodyRef.current) onGrab(bodyRef.current);
          }}
        >
          {char}
          <meshPhysicalMaterial
            ref={matRef}
            color={isDark ? LETTER_COLOR.dark : LETTER_COLOR.light}
            roughness={CONFIG.roughness}
            metalness={CONFIG.metalness}
            clearcoat={CONFIG.clearcoat}
            clearcoatRoughness={CONFIG.clearcoatRoughness}
          />
        </Text3D>
      </Center>
    </RigidBody>
  );
}

// ─── Drag + velocity-throw handler ───────────────────────────────────────────
function Dragger({
  grabbed,
  onRelease,
}: {
  grabbed: RapierRigidBody | null;
  onRelease: (vel: THREE.Vector3) => void;
}) {
  const { camera, gl } = useThree();
  const plane     = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -CONFIG.dragPlaneZ), []);
  const ray       = useMemo(() => new THREE.Raycaster(), []);
  const targetPos = useRef(new THREE.Vector3());
  const prevPos   = useRef<THREE.Vector3 | null>(null);
  const prevT     = useRef(0);
  const velRef    = useRef(new THREE.Vector3());

  const toWorld = useCallback(
    (cx: number, cy: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((cx - rect.left) / rect.width) * 2 - 1,
          -((cy - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      const hit = new THREE.Vector3();
      ray.ray.intersectPlane(plane, hit);
      return hit;
    },
    [camera, gl, plane, ray],
  );

  useEffect(() => {
    if (!grabbed) return;
    grabbed.setBodyType(2 /* KinematicPositionBased */, true);
    prevPos.current = null;
    velRef.current.set(0, 0, 0);

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const w   = toWorld(e.clientX, e.clientY);
      w.y = Math.max(w.y, 0.4);
      if (prevPos.current && now - prevT.current > 0) {
        const dt = (now - prevT.current) / 1000;
        velRef.current.copy(w).sub(prevPos.current).divideScalar(dt);
      }
      prevPos.current = w.clone();
      prevT.current   = now;
      targetPos.current.copy(w);
    };
    const onUp = () => onRelease(velRef.current.clone());

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [grabbed, toWorld, onRelease]);

  useFrame(() => {
    if (!grabbed) return;
    grabbed.setNextKinematicTranslation(targetPos.current);
    invalidate();
  });

  return null;
}

// ─── Camera parallax follower ─────────────────────────────────────────────────
function CameraParallax() {
  const { camera } = useThree();
  const pointer    = useRef({ x: 0, y: 0 });
  const basePos    = useRef(
    new THREE.Vector3(0, CONFIG.cameraY, CONFIG.cameraZ),
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
      invalidate();
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useFrame(() => {
    const target = basePos.current
      .clone()
      .add(
        new THREE.Vector3(
          pointer.current.x * CONFIG.parallaxRange,
          pointer.current.y * CONFIG.parallaxRange * 0.5,
          0,
        ),
      );
    camera.position.lerp(target, CONFIG.parallaxEase);
    camera.lookAt(0, 1, 0);
  });

  return null;
}

// ─── Main scene ───────────────────────────────────────────────────────────────
function Scene({ resetKey, isDark }: { resetKey: number; isDark: boolean }) {
  const font      = useFont(FONT_URL);
  const positions = useMemo(() => computePositions(font), [font]);
  const [grabbed, setGrabbed] = useState<RapierRigidBody | null>(null);

  const handleRelease = useCallback(
    (vel: THREE.Vector3) => {
      if (!grabbed) return;
      grabbed.setBodyType(0 /* Dynamic */, true);
      if (vel.length() > CONFIG.maxVelocity) vel.setLength(CONFIG.maxVelocity);
      vel.multiplyScalar(CONFIG.throwScale);
      grabbed.setLinvel(vel, true);
      setGrabbed(null);
      invalidate();
    },
    [grabbed],
  );

  return (    <>
      {/* Studio lighting */}
      <ambientLight intensity={CONFIG.ambientIntensity} />
      <directionalLight
        position={[6, 12, 6]}
        intensity={CONFIG.keyIntensity}
        castShadow
        shadow-mapSize={[512, 512]}
      />
      <directionalLight position={[-6, 4, -4]} intensity={CONFIG.fillIntensity} />

      {/* Procedural studio environment — no external HDR fetch */}
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={1.5} position={[0, 8, 4]} scale={[12, 4, 1]} rotation={[Math.PI / 3, 0, 0]} />
        <Lightformer intensity={0.8} position={[-8, 2, 2]} scale={[6, 6, 1]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer intensity={0.6} position={[8, 2, 2]} scale={[6, 6, 1]} rotation={[0, -Math.PI / 2, 0]} />
      </Environment>

      {/* Soft contact shadows on floor */}
      <ContactShadows
        position={[0, 0, 0]}
        opacity={isDark ? 0.5 : 0.3}
        scale={20}
        blur={2.5}
        far={6}
        color={isDark ? '#000' : '#6b5b5b'}
      />

      <Physics gravity={[0, CONFIG.gravity, 0]} key={resetKey}>
        {/* Floor */}
        <RigidBody type="fixed" restitution={CONFIG.restitution} friction={CONFIG.friction}>
          <CuboidCollider args={[30, 0.1, 10]} position={[0, -0.1, 0]} />
        </RigidBody>
        {/* Side walls */}
        <RigidBody type="fixed">
          <CuboidCollider args={[0.1, 20, 10]} position={[-14, 5, 0]} />
        </RigidBody>
        <RigidBody type="fixed">
          <CuboidCollider args={[0.1, 20, 10]} position={[14, 5, 0]} />
        </RigidBody>
        {/* Back wall */}
        <RigidBody type="fixed">
          <CuboidCollider args={[30, 20, 0.1]} position={[0, 5, -2.5]} />
        </RigidBody>

        {LETTERS.map(({ char, idx }) => (
          <Letter
            key={`${resetKey}-${idx}`}
            char={char}
            startX={positions[idx]}
            dropIndex={idx}
            font={font}
            onGrab={setGrabbed}
            isDark={isDark}
          />
        ))}
      </Physics>

      <Dragger grabbed={grabbed} onRelease={handleRelease} />
      <CameraParallax />

      {/* Invisible floor mesh for ContactShadows receiver */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 20]} />
        <shadowMaterial transparent opacity={0} />
      </mesh>
    </>
  );
}

// ─── Fallback: 2D wordmark with CSS tilt ─────────────────────────────────────
export function LettersFallback() {
  return (
    <div
      className="flex items-center justify-center select-none"
      style={{ height: CONFIG.canvasHeight }}
      aria-hidden="true"
    >
      <span
        className={[
          'text-[11vw] sm:text-[9vw] font-black leading-none tracking-tighter uppercase',
          'text-[var(--foreground)]/90 hover:text-[#0B7658]',
          'transition-all duration-500 cursor-default [transform-style:preserve-3d]',
          'hover:[transform:perspective(600px)_rotateX(4deg)_rotateY(-6deg)]',
        ].join(' ')}
      >
        KIRAN SINHA
      </span>
    </div>
  );
}

// ─── Top-level export ─────────────────────────────────────────────────────────
export default function LetterPhysics3D() {
  const { mode }     = useTheme();
  const isDark       = mode === 'dark';
  const [resetKey, setResetKey]   = useState(0);
  const [webglOk, setWebglOk]     = useState(true);
  const [mounted, setMounted]     = useState(false);

  // Avoid hydration mismatch — SSR always renders fallback
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pause when tab hidden — no burst of physics on return
  useEffect(() => {
    const onVis = () => { /* Canvas frameloop="demand" handles this automatically */ };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const prefersReduced =
    mounted && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // shortcut: hardwareConcurrency; upgrade when deviceMemory is wider-supported
  const isLowEnd =
    mounted &&
    (navigator.hardwareConcurrency <= 4 ||
      // @ts-expect-error deviceMemory not in all typings
      (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4));

  if (!mounted || prefersReduced || isLowEnd || !webglOk) {
    return <LettersFallback />;
  }

  return (
    <div className="relative w-full" style={{ height: CONFIG.canvasHeight }}>
      {/* Screen reader text */}
      <span className="sr-only">Kiran Sinha</span>

      {/* Drop again — small, secondary style */}
      <button
        type="button"
        onClick={() => setResetKey(k => k + 1)}
        className="absolute top-3 right-3 z-10 text-xs font-mono text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] px-2.5 py-1 rounded-full transition-colors bg-[var(--surface)]"
        aria-label="Drop letters again"
      >
        Drop again
      </button>

      <Canvas
        camera={{ fov: CONFIG.fov, position: [0, CONFIG.cameraY, CONFIG.cameraZ] }}
        dpr={[1, CONFIG.dprCap]}
        frameloop="demand"
        shadows
        aria-hidden="true"
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setWebglOk(false);
          });
        }}
      >
        <color attach="background" args={[isDark ? '#252121' : '#E8E4E0']} />
        <Suspense fallback={null}>
          <Scene resetKey={resetKey} isDark={isDark} />
        </Suspense>
      </Canvas>
    </div>
  );
}
