# `/about` Page — Scroll-Driven Expanding Card Plan

> **Branch:** `redesign-v2`
> **Reference URL:** `none` (built from motion spec estimates & measured codebase tokens)

## 1. Motion & Layout Numbers (Assumed from Spec)

| Parameter | Desktop (`>= 768px`) | Mobile (`375px`) | Source / Assumption |
|---|---|---|---|
| Pinned scroll distance | `300vh` | `300vh` | Spec estimate (`scrollDistanceVh: 300`) |
| ScrollTrigger scrub | `0.6` | `0.6` | Spec estimate (`scrub: 0.6`) |
| Background scale | `1.0` -> `1.08` (`p: 0 -> 1`) | `1.0` -> `1.08` | Spec estimate |
| Dark overlay opacity | `0` -> `0.8` (`p: 0.15 -> 0.70`) | `0` -> `0.8` | Spec estimate |
| Initial small card (`p: 0 -> 0.15`) | `22vw` x `32vh`, `radius: 24px` | `60vw` x `40vh`, `radius: 20px` | Implemented via `clip-path: inset(T% R% B% L% round Rpx)` on full-size layer |
| Expanded card (`p: 0.70 -> 1.00`) | `92vw` x `86vh`, `radius: 20px` | `94vw` x `80vh`, `radius: 16px` | `inset(7vh 4vw 7vh 4vw round 20px)` on desktop, `inset(10vh 3vw 10vh 3vw round 16px)` on mobile |
| Title split (`p: 0.15 -> 0.35`) | `"ABOUT"` `-42vw`, `"ME"` `+42vw`, `opacity: 1 -> 0`, `blur(0 -> 8px)` | `"ABOUT"` `-48vw`, `"ME"` `+48vw` | Assumed slide distance to clear `1440px` and `375px` viewports |
| Card image zoom (`p: 0.20 -> 0.70`) | `scale(2.4)` -> `scale(1.0)`, `ease: power2.inOut` | `scale(2.2)` -> `scale(1.0)` | `transform-origin: 38% 62%` (hand/marker area, left-centre lower) |
| Content reveal (`p: 0.70 -> 0.90`) | `opacity: 0 -> 1`, `y: 20px -> 0`, `stagger: 0.06` | Same, stacked layout | Top-left tagline, top-right location, bottom-left bio, bottom-right CTAs |
| Hold before unpin (`p: 0.90 -> 1.00`) | `0.10` of timeline | `0.10` of timeline | Holds final state before unpinning into footer |
| Play icon flag | `SHOW_PLAY_ICON = false` | `SHOW_PLAY_ICON = false` | Spec requirement |

## 2. Assumed Details (Where `REFERENCE_URL` is `none`)

- **Clip-path computation:** Because `clip-path: inset(...)` is relative to the card wrapper (`100vw` x `100dvh`), desktop small card (`22vw x 32vh`) maps to `inset(34vh 39vw 34vh 39vw round 24px)`, expanding to `inset(7vh 4vw 7vh 4vw round 20px)`. Mobile (`60vw x 40vh`) maps to `inset(30vh 20vw 30vh 20vw round 20px)`, expanding to `inset(10vh 3vw 10vh 3vw round 16px)`.
- **Theme cross-fade:** Both `bg-light.webp` and `bg-dark.webp` are stacked inside the same `absolute inset-0` background container; `ThemeProvider`'s `mode` toggles their `opacity` (`transition-opacity duration-500`) without unmounting or resetting ScrollTrigger.
- **Lenis + ScrollTrigger sync:** `SmoothScroll.tsx` is updated to call `ScrollTrigger.update()` on Lenis `scroll` events and share `gsap.ticker` / `requestAnimationFrame` cleanly, with `ScrollTrigger.refresh()` on resize.

## 3. File List

- `public/images/about/bg-light.webp` (new, 2560px wide, 357KB)
- `public/images/about/bg-dark.webp` (new, 2560px wide, 342KB)
- `public/images/about/card.webp` (new, placeholder, 25KB)
- `src/config/about.ts` (new — image paths, `SHOW_PLAY_ICON`, all motion & copy constants)
- `src/components/about/AboutExpandingCard.tsx` (new — client GSAP/ScrollTrigger expanding card scene + reduced-motion fallback)
- `src/app/(public)/about/page.tsx` (new — server route fetching `getProfile()` with ISR `revalidate = 60`)
- `src/components/layout/SmoothScroll.tsx` (edit — expose Lenis instance / sync with GSAP ScrollTrigger)
- `src/components/layout/Header.tsx` (edit — Nav `About` links to `/about`)
- `src/app/sitemap.ts` (edit — include `/about`)
- `docs/ABOUT_PLAN.md` (new — this plan)
- `docs/FEATURE_CHECKLIST.md` (edit — document `/about` + unchecked placeholder image reminder)

## 4. Risks & Mitigations

- **Header height vs `100vh` pin:** `PublicHeader` is sticky (`h-16 sm:h-18`), so pinning a `100vh` container at `top: 0` could overlap the header or clip the bottom. Mitigation: pin at `top: 0` with `h-[100dvh]` and give the card/content safe vertical padding (`pt-16` / `inset(7vh ...)`).
- **Lenis + ScrollTrigger desync:** Without `lenis.on('scroll', ScrollTrigger.update)`, scrubbed animations jitter or lag. Mitigation: wire `ScrollTrigger.update` directly to Lenis scroll events in `SmoothScroll.tsx`.
- **Route change cleanup:** Leaving `/about` while pinned can leave pin-spacer DOM if not reverted. Mitigation: wrap all GSAP animations in `gsap.context()` inside `useEffect` and call `ctx.revert()` on unmount.
- **Blur performance on title split:** `filter: blur()` can be heavy if animated on large text. Mitigation: keep `"ABOUT"` and `"ME"` on `will-change: transform, opacity` and apply a subtle `max 6px` blur only during the short `0.15 -> 0.35` split window.
