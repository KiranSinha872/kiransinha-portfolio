import type { Project } from '@/types';

export const homepageLimit = 3;

export function rankProjects(projects: Project[]) {
  return [...projects].sort((a, b) =>
    Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
    (a.order ?? 0) - (b.order ?? 0) ||
    a.slug.localeCompare(b.slug, 'en')
  );
}

export function projectsUsingSkill(projects: Project[], skill: string) {
  const name = skill.trim().toLowerCase();
  return projects.filter(project => project.tags.some(tag =>
    tag.trim().toLowerCase().replace(/\s+v?\d+(?:\.\d+)*$/, '') === name
  ));
}
