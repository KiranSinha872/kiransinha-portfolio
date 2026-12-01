export interface SkillLogoEntry {
  src: string;
  invertOnDark?: boolean;
}

export const SKILLS_MOTION = {
  durationSec: 0.55,
  distanceDesktopPx: 48,
  distanceMobilePx: 24,
  staggerSec: 0.06,
  filterDurationSec: 0.35,
  filterStaggerSec: 0.035,
  ease: [0.16, 1, 0.3, 1] as const,
} as const;

export const SKILL_LOGOS: Record<string, SkillLogoEntry> = {
  cplusplus: { src: '/images/skills/cplusplus.svg' },
  python: { src: '/images/skills/python.svg' },
  javascript: { src: '/images/skills/javascript.svg' },
  html: { src: '/images/skills/html5.svg' },
  html5: { src: '/images/skills/html5.svg' },
  css: { src: '/images/skills/css.svg' },
  css3: { src: '/images/skills/css.svg' },
  tailwindcss: { src: '/images/skills/tailwindcss.svg' },
  tailwind: { src: '/images/skills/tailwindcss.svg' },
  react: { src: '/images/skills/react.svg' },
  reactjs: { src: '/images/skills/react.svg' },
  nextjs: { src: '/images/skills/nextjs.svg', invertOnDark: true },
  nodejs: { src: '/images/skills/nodejs.svg' },
  express: { src: '/images/skills/express.svg', invertOnDark: true },
  expressjs: { src: '/images/skills/express.svg', invertOnDark: true },
  fastapi: { src: '/images/skills/fastapi.svg' },
  socketio: { src: '/images/skills/socketio.svg', invertOnDark: true },
  webrtc: { src: '/images/skills/webrtc.svg', invertOnDark: true },
  postgresql: { src: '/images/skills/postgresql.svg' },
  postgres: { src: '/images/skills/postgresql.svg' },
  mongodb: { src: '/images/skills/mongodb.svg' },
  langchain: { src: '/images/skills/langchain.svg' },
  chatgpt: { src: '/images/skills/openai.svg', invertOnDark: true },
  openai: { src: '/images/skills/openai.svg', invertOnDark: true },
  claude: { src: '/images/skills/claude.svg' },
  gemini: { src: '/images/skills/gemini.svg' },
  git: { src: '/images/skills/git.svg' },
  github: { src: '/images/skills/github.svg', invertOnDark: true },
  postman: { src: '/images/skills/postman.svg' },
  vscode: { src: '/images/skills/vscode.svg' },
  visualstudiocode: { src: '/images/skills/vscode.svg' },
};

export function normalizeSkillKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .trim()
    .replace(/\+/g, 'plus')
    .replace(/#/g, 'sharp')
    .replace(/&/g, 'and')
    .replace(/[\s.\-_()]/g, '');
}

export function resolveSkillLogo(name: string, explicitIcon?: string): SkillLogoEntry | null {
  if (explicitIcon && explicitIcon.trim()) {
    return { src: explicitIcon.trim() };
  }
  const key = normalizeSkillKey(name);
  return SKILL_LOGOS[key] ?? null;
}
