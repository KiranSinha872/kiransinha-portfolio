import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_LOGOS, SKILLS_MOTION, resolveSkillLogo } from '../src/config/skills';

test('all mapped skill SVG files exist in public/images/skills', () => {
  for (const entry of Object.values(SKILL_LOGOS)) {
    const filePath = path.resolve(process.cwd(), 'public', entry.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing skill SVG: ${entry.src}`);
  }
});

test('resolveSkillLogo handles tech logos, dark inversion, concepts, and explicit iconUrl', () => {
  assert.equal(resolveSkillLogo('C++')?.src, '/images/skills/cplusplus.svg');
  assert.equal(resolveSkillLogo(' Git')?.src, '/images/skills/git.svg');
  assert.equal(resolveSkillLogo('Next.js')?.invertOnDark, true);
  assert.equal(resolveSkillLogo('RAG'), null);
  assert.equal(resolveSkillLogo('Computer Networks'), null);
  assert.equal(resolveSkillLogo('Unknown Admin Skill'), null);
  assert.equal(
    resolveSkillLogo('Custom Skill', '/images/skills/python.svg')?.src,
    '/images/skills/python.svg'
  );
});

test('SKILLS_MOTION defines expected animation constants', () => {
  assert.equal(SKILLS_MOTION.durationSec, 0.55);
  assert.equal(SKILLS_MOTION.distanceDesktopPx, 48);
  assert.equal(SKILLS_MOTION.distanceMobilePx, 24);
  assert.equal(SKILLS_MOTION.staggerSec, 0.06);
});
