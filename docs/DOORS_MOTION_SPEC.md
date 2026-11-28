# Doors Motion Spec
Reference: `https://therishithakor.com/work` ("Magic happens behind the doors")
Captures: `reference/doors/ref-work-doors-rest.png`, `ref-work-door-hover.png`, `ref-work-door-midswing.png`, `ref-work-door-open.png`, `ref-work-doors-mobile.png`.

All values below are measured directly from the reference DOM, computed CSS, and page script.

---

## 1. Hinge, Perspective & Door Geometry

| Property | Measured Value |
|---|---|
| Perspective container (`.opening`) | `perspective: 160cqi; perspective-origin: 50% 42%` |
| Hinge side & `transform-origin` (`.door`) | Left edge: `transform-origin: 0 50%` |
| 3D preservation | `transform-style: preserve-3d` on `.door` |
| Door slab thickness (`.door::after`) | `width: 3.4cqi; transform-origin: 100% 50%; transform: rotateY(-90deg); filter: brightness(0.62)` |
| Doorway aspect ratio | `1 / 2.25`, `border-radius: 50cqi 50cqi 0 0` |
| Spring physics (`spring()`) | `tension: 120`, `friction: 14`, `dt: 1/60` (`x = max(0, o) * 70deg`) |

---

## 2. Angles, Durations, Easing & Stage Overlaps

### Hover
- Target angle: `0.1 * 70deg = 7deg` (`rotateY(7deg)`), driven by `spring({ tension: 120, friction: 14 })`.
- Other doors: `opacity: 0.03; filter: saturate(0.2); transition: opacity 0.5s var(--e-soft), filter 0.5s var(--e-soft)`.
- Side info (`.dinfo`): `opacity: 0 -> 1`, `translateY(0.6rem) -> none`, `transition: opacity 0.45s ease 0.08s, transform 0.6s var(--e-soft) 0.08s` (cross-fades with `130ms` gap when switching doors).
- List items (`.dinfo.on li`): `500ms` stagger (`0ms`, `50ms`, `100ms`, `150ms`, `200ms`) from `translateX(-0.5rem)`, `opacity: 0`.

### Click / Open Sequence (`enter(i)` -> `through(i)` -> `handoff()`)
1. **`t = 0ms`**:
   - Active door locks (`busy = true`), cursor badge hides, hover info hides, other doors spring back to `0deg`.
   - Lever handle press: `.unit.press` added (`handle__lever` rotates `-32deg`, `transition: transform 0.18s cubic-bezier(0.3, 0.7, 0.4, 1)`).
2. **`t = 170ms`** (overlaps handle press):
   - Door swings inward to `ANG = 70deg` via spring (`tension: 120, friction: 14`).
3. **`t = 380ms`**:
   - `.unit.press` removed; lever springs back to `0deg` over `180ms`.
4. **`t = 760ms`** (overlaps end of door swing):
   - `through(i)` camera push-in begins (`D = 1500ms`, `requestAnimationFrame`).
   - Scroll locked; header and pull cord get `.away` (`opacity: 0`, `400ms ease`).
5. **Handoff (`sc >= sEnd / 1.15` or `p >= 1`)**:
   - The moment the dark doorway opening fills the viewport, the interior view (`wallv` / in our app, `ProjectModal`) fades in (`opacity: 0 -> 1`, `250ms ease`, content `translateY(1.25rem) -> 0` over `600ms–800ms` with `250ms` delay).

### Close / Reverse Sequence (`leaveWall()`)
1. **`t = 0ms`**: Interior content exits (`opacity -> 0`).
2. **`t = 520ms`**: Overlay fades out (`250ms ease`).
3. **`t = 880ms`** (`+360ms`): Camera pulls back out (`D = 1300ms`, easing `1 - (1 - x)^3`, exponential scale `exp(log(S) * (1 - e))` and linear translate back to `0, 0`).
4. **On pull-back complete**: `d.s.set(0)` swings the door shut (`70deg -> 0deg` via spring), header/cord return, scroll unlocked, focus restored to the door.

---

## 3. Behind the Door: Colours, Gradients & Light Spill

| Element | Light Mode | Dark Mode |
|---|---|---|
| Interior room (`.room`) | `--room: #FBFAF8`, `--room-sh: rgba(26, 24, 24, 0.1)` | `--room: #050505`, `--room-sh: rgba(0, 0, 0, 0.85)` |
| Room inset shadow | `inset 2cqi 0 4cqi var(--room-sh), inset 0 2cqi 4cqi var(--room-sh)` | Same |
| Room rim glow (`.unit.on .room::after`) | `--rim: rgba(255, 255, 255, 0.95)`, `opacity: 0 -> 1` (`0.5s`) | `--rim: rgba(214, 196, 196, 0.22)` |
| Threshold sill light (`.sill`) | `height: 1cqi`, `filter: blur(0.7cqi)`, `opacity: 0.4 -> 1` on hover | `opacity: 0.75 -> 1` on hover |
| Overhead wall lamp (`.unit::before`) | `radial-gradient(50% 50% at 50% 30%, var(--lamp), transparent 100%)` | Same (`--lamp: rgba(232,214,210,0.06)`) |
| Door shadow on hover (`.unit.on .door`) | `inset -2.5cqi 0 3cqi rgba(0,0,0,0.18), 4cqi 0 7cqi rgba(0,0,0,0.45)` | Same |
| Plaster texture (`.doors__tex`) | `opacity: 1 -> 0` (`0.25s ease`) on `.lift` / `.through` so zoom stays smooth | Same |

---

## 4. Camera Push-In Math (`through()`)

- Target rectangle: visible gap between swung door's right edge (`dr.right`) and opening right edge (`r.right`):
  - `gapL = min(max(dr.right, r.left), r.right - 6)`
  - `gw = max(r.right - gapL, 10)`, `gh = r.height`
  - `cx = (gapL + r.right) / 2`, `cy = r.top + gh * 0.5`
- `transform-origin` on `.doors`: `${cx - sr.left}px ${cy - sr.top}px`
- End scale: `sEnd = max(innerWidth / gw, innerHeight / gh) * 1.15`
- Translation to viewport center: `tx = innerWidth / 2 - cx`, `ty = innerHeight / 2 - cy`
- Duration: `D = 1500ms` (`1ms` if `prefers-reduced-motion`)
- Easing (cubic in-out): `e = x < 0.5 ? 4 * x^3 : 1 - (-2x + 2)^3 / 2`
- Exponential zoom (constant perceived approach speed): `sc = Math.exp(Math.log(sEnd) * e)`
- Early centering factor: `f = min(1, e * 1.6)`
- Applied transform: `translate(${tx * f}px, ${ty * f}px) scale(${sc})`

---

## 5. Handle, Plaque & Cursor Tag

- **Plaque (`.plate`)**: `58cqi` wide, `top: 31%`, brass gradient `#efdfb2 -> #c9a866 -> #a98747`, `5.4cqi` uppercase `letter-spacing: 0.09em`. Scales naturally with the door slab during push-in.
- **Handle (`.handle`)**: `9.4cqi` rose at `right: 7cqi; top: 59%`. Lever (`23cqi x 3.9cqi`) pivots at `calc(100% - 1.9cqi) 50%`, rotates `-32deg` on `.press` (`180ms cubic-bezier(0.3, 0.7, 0.4, 1)`), releasing at `380ms`.
- **Cursor tag (`#doorCursor` / `.door-cursor`)**:
  - Text: `"Click to enter"`
  - Pill: `padding: 0.6rem 1rem; border-radius: 9999px; font-size: 0.8125rem (13px); font-weight: 500; box-shadow: 0 0.5rem 1.5rem -0.5rem rgba(0,0,0,0.45)`
  - Motion: 1:1 pointer tracking (`translate3d(clientX, clientY, 0) translate(-50%, -50%)`, no lag), `opacity: 0 -> 1` over `180ms ease`. Native cursor hidden (`cursor: none`) on fine-pointer hover devices.

---

## 6. Mobile Focused-Door Scroll Scene (`max-width: 639.98px`)

- Section height: `calc(100svh + (N - 1) * 55svh)` with sticky viewport wrapper (`.doors__pin`, `position: sticky; top: 0; height: 100svh`).
- Horizontal track (`.doors__row`): `display: flex`, `gap: calc(50vw - uw/2 + 0.75rem)`, centered padding `calc(50% - uw/2)`.
- Dwell curve (`mDwell(f)`): rests on each door for `20%` on each side of the step (`u = clamp((t - 0.2) / 0.6, 0, 1); smoothstep(u)`), smoothed with `lerp` (`dt * 10`).
- Swipe gesture: horizontal swipe `>= 40px` (`|dx| > |dy| * 1.2`) steps 1 door forward/backward.
- Side info (`.dinfo`): positioned above the doors (`border-top`, `min-height: 10.5rem`), accompanied by progress pill dots (`.doors__dots`, active dot `1.3rem` wide vs `0.4rem`).

---

## 7. Unmeasured / Adapted Items & Assumptions

1. **CSS custom property `--e-soft`**: Used in `.doorway`, `.dinfo`, `.door`, `.room::after`, `.sill`. Exact cubic-bezier value was not printed in the `.doors` block; **assumption**: standard soft ease-out `cubic-bezier(0.16, 1, 0.3, 1)` (matches `.doors__dots` in line 744).
2. **Dark-mode room interior for our modal**: Reference navigates to an embedded page (`wallv` iframe) whose background matches `--room` (`#FBFAF8` light / `#050505` dark). In Phase 2, we hand off from the doorway dark/light veil directly into our existing `ProjectModal` overview panel instead of an iframe/route change.
3. **Spring `dt` on 120Hz screens**: Reference uses fixed `dt = 1/60` per rAF tick. In Phase 2, we will clamp real elapsed `dt` (e.g. `min(0.032, deltaSec)`) so the door swing speed is identical on 60Hz and 120Hz displays.
