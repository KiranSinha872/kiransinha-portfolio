import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABOUT_COPY,
  ABOUT_MOTION,
  BG_DARK,
  BG_LIGHT,
  CARD_IMAGE,
  SHOW_PLAY_ICON,
} from '../src/config/about';

test('about config assets and flags match spec', () => {
  assert.equal(BG_LIGHT, '/images/about/bg-light.webp');
  assert.equal(BG_DARK, '/images/about/bg-dark.webp');
  assert.equal(CARD_IMAGE, '/images/about/card.webp');
  assert.equal(SHOW_PLAY_ICON, false);
});

test('about config copy and CTAs are valid', () => {
  assert.equal(ABOUT_COPY.tagline, 'B.TECH AI/ML STUDENT | ASPIRING SOFTWARE ENGINEER');
  assert.equal(ABOUT_COPY.location, 'DELHI, INDIA');
  assert.equal(ABOUT_COPY.ctaPrimary.href, '/#contact');
  assert.equal(ABOUT_COPY.ctaSecondary.href, '/#projects');
});

test('about motion uses clip-path inset with round() and valid timeline ranges', () => {
  const clipRe = /^inset\(.+\s+round\s+\d+px\)$/;
  assert.match(ABOUT_MOTION.clipDesktopFrom, clipRe);
  assert.match(ABOUT_MOTION.clipDesktopTo, clipRe);
  assert.match(ABOUT_MOTION.clipMobileFrom, clipRe);
  assert.match(ABOUT_MOTION.clipMobileTo, clipRe);
  assert.ok(ABOUT_MOTION.contentStart + ABOUT_MOTION.contentDuration <= 0.91);
});
