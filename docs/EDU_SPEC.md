# Education Section Spec
Reference: `https://therishithakor.com/my-story` ("Let's go back in time.")
Screenshots: `reference/edu-timeline-top.png`, `reference/edu-timeline-mid.png`, `reference/edu-timeline-entry.png`, `reference/edu-timeline-mobile.png`.

Measured directly from the reference DOM, computed CSS (`reference/site.html`), and screenshots.

---

## Layout & Sticky Behaviour

| Property | Desktop (`>= 1024px`) | Mobile (`< 768px`) |
|---|---|---|
| Section padding | `.story__pin`: `7rem 0 2.5rem` | `0 0 1.5rem` |
| Grid | `grid-template-columns: minmax(0,1fr) minmax(0,1.1fr); gap: 3.5rem; align-items: start` | `grid-template-columns: 1fr; gap: 0` |
| Left column (`.story__clock`) | `position: sticky; top: 0; height: 100svh; display: flex; flex-direction: column; justify-content: center; margin-top: -7rem; padding-top: 3rem` | `position: sticky; top: 0; z-index: 3; height: auto; padding: calc(hdr + 1rem) 1.25rem 0.9rem; border-bottom: 1px solid var(--line); background: var(--background)` |
| Right column (`.story__line`) | `padding-top: 24vh; padding-bottom: 4vh` | `padding-top: 1rem; padding-bottom: 6vh` |

Note: Ancestor `<section>` must NOT use `overflow: hidden` (which breaks `position: sticky`). Use `overflow-x: clip`.

---

## Left Sticky Column Typography & Controls

| Element | Measured Value |
|---|---|
| Eyebrow label | Small dot + uppercase/muted label (`My story` -> adapted to `Academic & Development Journey`), hidden on small mobile |
| Heading (`.story__h`) | `2.4rem` -> `3.4rem` at `>= 1024px` (`1.6rem` mobile), `font-weight: 700`, `line-height: 0.98`, `letter-spacing: -0.035em` |
| Rolling year (`.story__yr`) | `clamp(5.5rem, 11.5vw, 11.5rem)` (`clamp(3.4rem, 17vw, 4.5rem)` mobile), `font-weight: 700`, `line-height: 1`, `letter-spacing: -0.06em`, `font-variant-numeric: tabular-nums` |
| Digit roll (`.dg__c`) | 10 stacked digits (`0..9`), `transform: translateY(calc(digit * -1em))`, `transition: transform 0.9s cubic-bezier(0.65, 0, 0.2, 1)`, staggered `transition-delay`: `0s`, `0.04s`, `0.08s`, `0.12s` |
| Date range (`.story__when`) | `0.8125rem` (`13px`) monospace (`0.6875rem` mobile), `font-weight: 600`, `letter-spacing: 0.12em`, `text-transform: uppercase` |
| Counter & meter (`.story__meter`) | Rewind icon + `01 / 03` (`tabular-nums`, `0.875rem`, `font-weight: 600`) |
| Progress bar (`.story__bar`) | `height: 2px; flex: 0 1 11rem; border-radius: 2px`; fill uses `transform: scaleX(p)` with `transform-origin: 0 50%` |

---

## Right Column — Rail, Filled Tail, Glowing Dot & Entries

| Element | Measured Value |
|---|---|
| Vertical rail (`.story__rail`) | `2px` wide, `rgba(fg, 0.14)` |
| Filled tail (`.story__tail`) | `position: sticky; top: 50svh; width: 2px` with `::before` extending upward (`height: 300vh`, clipped to track) in foreground/accent colour |
| Glowing dot (`.story__dot`) | `1.1rem` (`~18px`) circle, `position: sticky; top: calc(50svh - 0.55rem)`; active glow: `box-shadow: 0 0 0 0.45rem rgba(11, 118, 88, 0.22)` |
| Entry spacing (`.ch`) | `padding: 3rem 0` (`1.75rem 0` mobile) |
| Entry opacity | Inactive `0.52` (adapted `0.45`), active `1`, `transition: opacity 0.45s ease` |
| Entry title (`.ch__t`) | `1.9rem` (`2.15rem` at `>= 1280px`, `1.45rem` mobile), `font-weight: 600`, `line-height: 1.08`, `letter-spacing: -0.02em` |
| Institution (`.ch__org`) | `1.0625rem` (`0.9375rem` mobile), `font-weight: 500`, `opacity: 0.75` |
| Date label (`.ch__date`) | `0.75rem` monospace, `font-weight: 600`, `letter-spacing: 0.12em`, `text-transform: uppercase` |

---

## Ambient Background Glow (`.story__amb`)

- Sticky viewport-height container (`position: sticky; top: 0; height: 100svh; margin-bottom: -100svh; pointer-events: none; overflow: hidden`).
- Stacked layer elements (`i`), one per entry, cross-fading via `opacity` (`transition: opacity 1.2s ease`) as `activeIdx` changes:
  - Light mode: warm terracotta/amber (`226,122,58`) paired with muted slate/rose/gold accents.
  - Dark mode: deeper warm amber (`164,85,44`) paired with muted cool tones (`60,82,120`, `196,176,176`, `107,92,92`).
- Adapted to use `--background` / `--foreground` / `#0B7658` and warm amber CSS variables so it works in both light and dark themes.

---

## Scroll & Reduced Motion

- Active entry tracked via `IntersectionObserver` (`threshold: 0.45`, `rootMargin: '-20% 0px -30% 0px'`).
- Animations use `transform` and `opacity` only.
- `prefers-reduced-motion: reduce`: disables digit roll transition, progress bar transition, ambient glow transition, and keeps all entries at full opacity (`1`).

---

## Data Contract (Supabase `education` via `getEducationList()`)

- Rendered dynamically from `education` prop — zero hardcoded entries.
- Sorted newest-first (`endDate` year, or current year if `isCurrent`, else `startDate` year, else `order`).
- Fields used: `degree`, `fieldOfStudy`, `institution`, `startDate`, `endDate`, `isCurrent`, `grade`, `location`, `description`, `logoUrl`.
- Empty/missing fields (e.g. missing `startDate` and `endDate` on Class X) are omitted cleanly rather than showing `–` or a fabricated year.
