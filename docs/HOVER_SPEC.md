# Hero Hover Trail, Portrait Size & Pull Cord Specification

Measured directly from the live reference (`https://therishithakor.com/` and `reference/site.html`) before modifying hero code.

---

## 1. Portrait Dimensions & Anchor

| Property | Reference (`#fig`) | Kiran Portfolio (Before) | Kiran Portfolio (Target: ~9% reduction) |
| :--- | :--- | :--- | :--- |
| Aspect ratio | `801 / 1033` | `515 / 1024` | `515 / 1024` (unchanged) |
| Desktop width/height | `figRect: 542px × 699px` at `1440×900` | `360px` (`lg`), `320px` (`sm`), `280px` (mobile) | `328px` (`lg`, −8.9%), `290px` (`sm`, −9.4%), `254px` (mobile, −9.3%) |
| Bottom anchor | `bottom: var(--bar-h)`, `object-position: 50% 100%` | `items-end pb-0` | `items-end pb-0`, `object-contain object-bottom` |

---

## 2. Portrait Hover Colour Trail (`liquidReveal`)

Measured from `reference/site.html` (`liquidReveal`, lines 1847–1936):

| Parameter | Reference Measured Value | Notes / Assumptions |
| :--- | :--- | :--- |
| **Brush radius** | `143px` (CSS px) on ~542px wide portrait (`~0.264 × width`) | Scaled proportionally to our smaller `328px` portrait: `122px` desktop, `clamp(88px, width * 0.37, 122px)` |
| **Radial gradient stops** | `0 -> rgba(255,255,255,1)`, `0.55 -> rgba(255,255,255,0.82)`, `1 -> rgba(255,255,255,0)` | Wide solid-ish core (`0.55` at `0.82` alpha) then smooth feather to `0` at `1.0` |
| **Stroke interpolation** | Linear interpolation between `last` and current pointer; `step = max(radius * 0.3, 1)`, capped at `60` steps | Produces a continuous streak during fast pointer sweeps instead of discrete dots |
| **Compositing** | `bw * (1 - mask) + colour * mask` (`destination-out` on B&W, `destination-in` on colour, `lighter` combine) | Prevents alpha doubling on semi-transparent hair/edge pixels |
| **Decay / linger (Reference)** | Frame-based: `decay = 0.016` per frame while drawing; after pointer stops, `idle++`, `fade = min(0.016 + idle * 0.004, 0.5)`, clears at `idle >= 120` (~2.0s at 60Hz) | Reference is frame-rate dependent (runs 2x faster on 120Hz). We convert this to **time-based** stamp lifetimes |
| **Target time-based fade** | **Hold:** `0ms–450ms` at `alpha = 1.0`; **Ease-out fade:** `450ms–2300ms` (`totalLife = 2300ms`, cubic ease-out `(1 - p)^2.2`) | Identical timing on 60Hz and 120Hz+; multiple blobs linger simultaneously without flicker or abrupt cut-off |
| **Cursor** | `cursor: pointer` on `#fig` | Hand pointer on hover |
| **Off-screen / reduced motion** | Stops RAF loop when `stamps` empty or `IntersectionObserver` reports off-screen; static focus reveal under `prefers-reduced-motion` | Touch drag paints streak; tap paints single blob |

---

## 3. Pull Cord / Rope (`pullCord`)

Measured from `reference/site.html` (`pullCord`, lines 1960–2310):

### A. Geometry, Placement & Anchor
- **Anchor:** Top edge (`y = -HIDDEN + ext`, where `HIDDEN = EXT_MAX + 18`), hanging downward.
- **Rest length `L`:**
  - Desktop (`>= 1024px`): `min(270, max(190, vh * 0.30))`
  - Tablet (`>= 640px`): `min(220, max(160, vh * 0.20))`
  - Mobile (`< 640px`): `70px`
- **Pull travel `EXT_MAX`:** `72px` desktop, `62px` tablet, `54px` mobile.
- **Nav non-overlap (adaptation for Kiran's header):** In the reference, the clock sits on the right; in Kiran's `Header.tsx`, desktop nav links and the theme button sit on the right inside `.shell`. We measure `nav`/header-right bounds in `layout()` and anchor the cord in the right margin (`offset` kept strictly to the right of the header controls on desktop when gutter space allows, or at the far right edge `20px–28px` on smaller screens) so it never overlaps nav links.

### B. Cord & Wooden Teardrop Handle Styling
- **Cord thickness (`thick`):** `3.7px` desktop, `3.4px` tablet, `3.1px` mobile.
- **Cord colours & braided texture:**
  - Outer edge stroke: `#6f6455`, `lineWidth = thick + 1.3`
  - Body stroke: `#d6ccba` (warm beige cotton), `lineWidth = thick`
  - Diagonal twist ticks sampled every `thick * 1.05` px: `rgba(96, 82, 64, 0.55)`, `lineWidth = max(0.6, thick * 0.24)`
  - Lit-side highlight offset `(-thick * 0.2, -thick * 0.05)`: `rgba(255, 252, 244, 0.55)`, `lineWidth = thick * 0.28`
- **Brass ferrule:** `roundRect(-3.5, -0.6, 7, 7.6, 1.2)` with horizontal gradient `#5b4a2c` → `#e8d59e` → `#b0924f` → `#4a3a1f` and two crimp bands `rgba(0,0,0,0.25)`.
- **Turned walnut teardrop handle (`knobS`: `1.3` desktop, `1.2` tablet, `1.1` mobile):**
  - Bezier teardrop path from `y = 6.2` to `y = 35`, max half-width `9.6`.
  - Horizontal wood gradient: `#24150c` → `#6b3f22` → `#a8693d` → `#7c4828` → `#3b2213` → `#1d110a`.
  - Clipped vertical grain strokes (`rgba(30, 14, 6, 0.28)`, `0.55px`), top-left warm key light (`rgba(255, 226, 190, 0.42)`), bottom occlusion (`rgba(0,0,0,0.35)`), and specular ellipse `(-4.4, 20.5, 1.1, 5.2, -0.08)` in `rgba(255, 240, 220, 0.38)`.
- **Cast wall shadow:** `translate(7, 11)`, `filter: blur(3px)`, opacity `0.20` (light) / `0.55` (dark).

### C. Physics & Theme Trigger
- **Verlet rope:** `N = 26` segments, `G = 4600 px/s²`, fixed step `1/120s`, `ITER = 16`, damping `0.992` (held) / `0.9875` (free), plus subtle ambient sway (`wind`, disabled under `prefers-reduced-motion`).
- **Switch spring:** `K = 760`, `C = 21`.
- **Trigger:** Trips `toggleMode()` when `ext > EXT_MAX * 0.8` while `armed`; re-arms when `ext < EXT_MAX * 0.22`.
- **Interactions:** Grab handle or anywhere along cord (desktop mouse), brush past cord to nudge it, tap/click or `Enter`/`Space` for quick `tug()`, plus `role="switch"` and `aria-checked`.
