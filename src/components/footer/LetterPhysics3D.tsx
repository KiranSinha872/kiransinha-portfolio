'use client';

/**
 * Phase 1 – falling 3D letters with Rapier physics.
 * Font: Helvetiker Bold (three.js built-in, served from /public/fonts).
 * All tunables live in CONFIG. Touch nothing else to tweak feel.
 */

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Center, Text3D, useFont } from '@react-three/drei';
import {
  CuboidCollider,
  Physics,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';

// ─── All tunables in one place ────────────────────────────────────────────────
const CONFIG = {
  // Physics world
  gravity:        -18,   // m/s² (heavier than 9.8 for a punchy drop)
  restitution:    0.22,  // bounciness
  friction:       0.65,
  linearDamping:  0.4,
  angularDamping: 0.5,
  maxVelocity:    18,    // clamp after throw

  // Drop sequence
  dropHeightBase: 9,     // y start position
  dropStaggerMs:  110,   // ms between consecutive letters
  dropSpinMax:    1.2,   // max initial angular impulse per axis

  // Pointer drag
  throwScale:     7,     // pointer velocity multiplier on release
  dragPlaneZ:     0.5,   // z of the drag plane

  // Letter geometry
  letterSize:            1.3,
  letterHeight:          0.42,
  letterBevelSize:       0.045,
  letterBevelSegments:   3,
  letterSpacing:         1.0,   // multiplied by letterSize
  wordGap:               1.6,   // extra x gap between KIRAN and SINHA

  // Camera
  fov:      55,
  cameraZ:  13,
  cameraY:  2.0,

  // Canvas
  dprCap:   1.5,
} as const;

const FONT_URL = '/fonts/helvetiker_bold.typeface.json';
const WORD1 = 'KIRAN';
const WORD2 = 'SINHA';
// All letters with their word assignment, in drop order
const LETTERS: { char: string; word: 0 | 1; idx: number }[] = [
  ...[...WORD1].map((char, idx) => ({ char, word: 0 as const, idx })),
  ...[...WORD2].map((char, idx) => ({ char, word: 1 as const, idx: idx + WORD1.length })),
];

// ─── Bounding-box measure (run once per unique char) ─────────────────────────
const boxCache = new Map<string, [number, number, number]>();
function measureBox(char: string, font: ReturnType<typeof useFont>): [number, number, number] {
  if (boxCache.has(char)) return boxCache.get(char)!;
  const shapes = font.generateShapes(char, CONFIG.letterSize);
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: CONFIG.letterHeight,
    bevelEnabled: true,
    bevelSize: CONFIG.letterBevelSize,
    bevelThickness: CONFIG.letterBevelSize,
    bevelSegments: CONFIG.letterBevelSegments,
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

// ─── Compute x positions for all letters, centred on 0 ───────────────────────
function computePositions(font: ReturnType<typeof useFont>) {
  const sp = CONFIG.letterSize * CONFIG.letterSpacing;
  // word 1
  const w1Boxes = [...WORD1].map((c) => measureBox(c, font));
  const w2Boxes = [...WORD2].map((c) => measureBox(c, font));
  const w1W = w1Boxes.reduce((s, b) => s + b[0], 0) + sp * (WORD1.length - 1);
  const w2W = w2Boxes.reduce((s, b) => s + b[0], 0) + sp * (WORD2.length - 1);
  const totalW = w1W + CONFIG.wordGap + w2W;

  let x = -totalW / 2;
  const positions: number[] = [];
  for (let i = 0; i < WORD1.length; i++) {
    positions.push(x + w1Boxes[i][0] / 2);
    x += w1Boxes[i][0] + sp;
  }
  x += CONFIG.wordGap;
  for (let i = 0; i < WORD2.length; i++) {
    positions.push(x + w2Boxes[i][0] / 2);
    x += w2Boxes[i][0] + sp;
  }
  return positions;
}

// ─── Single letter with rigid body ───────────────────────────────────────────
interface LetterProps {
  char: string;
  startX: number;
  dropIndex: number;
  font: ReturnType<typeof useFont>;
  onGrab: (body: RapierRigidBody) => void;
}

function Letter({ char, startX, dropIndex, font, onGrab }: LetterProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const [alive, setAlive] = useState(false);
  const box = measureBox(char, font);
  // Deterministic z jitter from dropIndex — pure, no random, no ref read in render
  const startY = CONFIG.dropHeightBase + dropIndex * 0.25;
  const startZ = ((dropIndex * 1.618) % 1) * 0.6 - 0.3; // golden-ratio spread ∈ [-0.3, 0.3]

  useEffect(() => {
    const t = setTimeout(() => setAlive(true), dropIndex * CONFIG.dropStaggerMs);
    return () => clearTimeout(t);
  }, [dropIndex]);

  // Apply random spin once on first frame alive (inside useFrame — not render)
  const spun = useRef(false);
  useFrame(() => {
    if (!alive || spun.current || !bodyRef.current) return;
    spun.current = true;
    const r = CONFIG.dropSpinMax;
    bodyRef.current.applyTorqueImpulse(
      { x: (Math.random() - 0.5) * r, y: (Math.random() - 0.5) * r, z: (Math.random() - 0.5) * r },
      true,
    );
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
          <meshStandardMaterial color="#f0ede8" roughness={0.4} metalness={0.08} />
        </Text3D>
      </Center>
    </RigidBody>
  );
}

// ─── Drag handler (runs inside Canvas) ───────────────────────────────────────
function Dragger({
  grabbed,
  onRelease,
}: {
  grabbed: RapierRigidBody | null;
  onRelease: (vel: THREE.Vector3) => void;
}) {
  const { camera, gl } = useThree();
  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 0, 1), -CONFIG.dragPlaneZ),
    [],
  );
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const targetPos = useRef(new THREE.Vector3());
  const prevPos = useRef<THREE.Vector3 | null>(null);
  const prevT = useRef(0);
  const velRef = useRef(new THREE.Vector3());

  const toWorld = useCallback(
    (cx: number, cy: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((cx - rect.left) / rect.width) * 2 - 1,
        -((cy - rect.top) / rect.height) * 2 + 1,
      );
      ray.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      ray.ray.intersectPlane(plane, hit);
      return hit;
    },
    [camera, gl, plane, ray],
  );

  useEffect(() => {
    if (!grabbed) return;
    // Kinematic mode while dragging
    grabbed.setBodyType(2 /* KinematicPositionBased */, true);

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const w = toWorld(e.clientX, e.clientY);
      w.y = Math.max(w.y, 0.4);
      if (prevPos.current && now - prevT.current > 0) {
        const dt = (now - prevT.current) / 1000;
        velRef.current.copy(w).sub(prevPos.current).divideScalar(dt);
      }
      prevPos.current = w.clone();
      prevT.current = now;
      targetPos.current.copy(w);
    };
    const onUp = () => {
      onRelease(velRef.current.clone());
    };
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
  });

  return null;
}

// ─── Main scene (inside Canvas + Physics) ────────────────────────────────────
function Scene({ resetKey }: { resetKey: number }) {
  const font = useFont(FONT_URL);
  const positions = useMemo(() => computePositions(font), [font]);
  const [grabbed, setGrabbed] = useState<RapierRigidBody | null>(null);

  const handleRelease = useCallback(
    (vel: THREE.Vector3) => {
      if (!grabbed) return;
      // Switch back to dynamic and throw
      grabbed.setBodyType(0 /* Dynamic */, true);
      const clamped = vel.clone();
      if (clamped.length() > CONFIG.maxVelocity) {
        clamped.setLength(CONFIG.maxVelocity);
      }
      clamped.multiplyScalar(CONFIG.throwScale / 10);
      grabbed.setLinvel(clamped, true);
      setGrabbed(null);
    },
    [grabbed],
  );

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[6, 12, 6]} intensity={1.4} castShadow />

      <Physics gravity={[0, CONFIG.gravity, 0]} key={resetKey}>
        {/* Floor */}
        <RigidBody type="fixed" restitution={CONFIG.restitution} friction={CONFIG.friction}>
          <CuboidCollider args={[30, 0.1, 10]} position={[0, -0.1, 0]} />
        </RigidBody>
        {/* Left wall */}
        <RigidBody type="fixed">
          <CuboidCollider args={[0.1, 20, 10]} position={[-14, 5, 0]} />
        </RigidBody>
        {/* Right wall */}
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
          />
        ))}
      </Physics>

      <Dragger grabbed={grabbed} onRelease={handleRelease} />
    </>
  );
}

// ─── Fallback: 2D wordmark with CSS tilt ─────────────────────────────────────
export function LettersFallback() {
  return (
    <div
      className="flex items-center justify-center h-[280px] select-none"
      aria-hidden="true"
    >
      <span
        className={[
          'text-[11vw] sm:text-[9vw] font-black leading-none tracking-tighter uppercase',
          'text-[var(--foreground)]/90 hover:text-[#0B7658]',
          'transition-all duration-500 cursor-default',
          '[transform-style:preserve-3d]',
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
  const [resetKey, setResetKey] = useState(0);
  const [webglOk, setWebglOk] = useState(true);

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // shortcut: hardwareConcurrency; upgrade when deviceMemory API is wider
  const isLowEnd =
    typeof navigator !== 'undefined' &&
    (navigator.hardwareConcurrency <= 4 ||
      // @ts-expect-error deviceMemory not in all typings
      (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4));

  if (prefersReduced || isLowEnd || !webglOk) {
    return <LettersFallback />;
  }

  return (
    <div className="relative w-full" style={{ height: '340px' }}>
      {/* Screen reader label */}
      <span className="sr-only">Kiran Sinha</span>

      {/* Drop again */}
      <button
        type="button"
        onClick={() => setResetKey((k) => k + 1)}
        className="absolute top-3 right-3 z-10 text-xs font-mono text-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--line)] px-2.5 py-1 rounded-full transition-colors bg-[var(--surface)]"
        aria-label="Drop letters again"
      >
        Drop again
      </button>

      <Canvas
        camera={{ fov: CONFIG.fov, position: [0, CONFIG.cameraY, CONFIG.cameraZ] }}
        dpr={[1, CONFIG.dprCap]}
        aria-hidden="true"
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => setWebglOk(false));
        }}
      >
        <Suspense fallback={null}>
          <Scene resetKey={resetKey} />
        </Suspense>
      </Canvas>
    </div>
  );
}
