export const BG_LIGHT = '/images/about/bg-light.webp';
export const BG_DARK = '/images/about/bg-dark.webp';
export const CARD_IMAGE = '/images/about/card.webp';

export const SHOW_PLAY_ICON = false;

export const ABOUT_COPY = {
  tagline: 'B.TECH AI/ML STUDENT | ASPIRING SOFTWARE ENGINEER',
  location: 'DELHI, INDIA',
  sectionLabel: 'ABOUT ME',
  ctaPrimary: { label: 'Get in touch', href: '/#contact' },
  ctaSecondary: { label: 'See my work', href: '/#projects' },
  fallbackBio:
    'I am a B.Tech student specializing in Artificial Intelligence & Machine Learning, with a strong interest in Data Structures & Algorithms, Backend Development, and Cloud Computing. I enjoy building practical, real-world applications and scalable architectures.',
} as const;

export const ABOUT_MOTION = {
  pinDistanceVh: 300,
  scrub: 0.6,

  // Background depth + dark overlay
  bgScaleStart: 1.0,
  bgScaleEnd: 1.08,
  overlayOpacityStart: 0,
  overlayOpacityEnd: 0.8,

  // Title split ("ABOUT" left, "ME" right)
  titleSplitStart: 0.15,
  titleSplitDuration: 0.2,
  titleSlideDesktopVw: 42,
  titleSlideMobileVw: 48,
  titleBlurPx: 6,

  // Card clip-path expansion (uses inset(... round ...) on full-size layer)
  cardExpandStart: 0.2,
  cardExpandDuration: 0.5,
  clipDesktopFrom: 'inset(34vh 39vw 34vh 39vw round 24px)',
  clipDesktopTo: 'inset(7vh 4vw 7vh 4vw round 20px)',
  clipMobileFrom: 'inset(30vh 20vw 30vh 20vw round 20px)',
  clipMobileTo: 'inset(10vh 3vw 10vh 3vw round 16px)',

  // Card image zoom-out (origin on hand/marker area, left-centre lower)
  imageOrigin: '38% 62%',
  imageScaleDesktopStart: 2.4,
  imageScaleMobileStart: 2.2,
  imageScaleEnd: 1.0,

  // Content reveal
  contentStart: 0.7,
  contentDuration: 0.2,
  contentStagger: 0.05,
  contentYOffsetPx: 20,
} as const;
