'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight, Blocks, Braces, Code2, Cpu, Database, FileCode, GitBranch,
  Layers, MessagesSquare, Network, Puzzle, Search, Server, Workflow,
} from 'lucide-react';
import { subscribeToSkills } from '@/lib/services/firestore';
import type { ResolvedSkillIcon } from '@/lib/utils/skillIcons';
import { projectsUsingSkill } from '@/lib/utils/projectSelection';
import type { Project, Skill } from '@/types';

const icons: Record<string, typeof Code2> = {
  Code2, Cpu, Puzzle, 'REST APIs': Server, RAG: Search, ChromaDB: Database,
  LLMs: Layers, 'Prompt Engineering': Braces, ChatGPT: MessagesSquare, 'VS Code': FileCode,
  SDLC: GitBranch, DBMS: Database, OOP: Blocks, 'Computer Networks': Network, 'System Design': Workflow,
};
const brandColors: Record<string, string> = { ChatGPT: '#10a37f', 'VS Code': '#007acc' };
const categoryOf = (skill: Skill) => skill.category.trim() || 'Other';

export default function SkillsSection({ skills: initialSkills, projects, logos }: { skills: Skill[]; projects: Project[]; logos: Record<string, ResolvedSkillIcon | null> }) {
  const [skills, setSkills] = useState(initialSkills);
  const [active, setActive] = useState('');
  useEffect(() => subscribeToSkills(setSkills), []);

  const categories = Array.from(new Set(skills.map(categoryOf)));
  const matches = projectsUsingSkill(projects, active);
  if (!skills.length) return null;
  return (
    <section id="skills" className="scroll-mt-20 border-b border-[var(--line)] py-10 sm:py-14">
      <div className="shell">
        <h2 className="reveal text-3xl sm:text-4xl font-semibold tracking-tight">Skills &amp; Toolkit</h2>
        <div className="stagger skill-categories">
          {categories.map(category => {
            const items = skills.filter(skill => categoryOf(skill) === category);
            return <article className="skill-category" key={category} onPointerMove={event => {
              if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
              const card = event.currentTarget;
              const rect = card.getBoundingClientRect();
              card.style.setProperty('--spot-x', (event.clientX - rect.left) + 'px');
              card.style.setProperty('--spot-y', (event.clientY - rect.top) + 'px');
            }}>
              <h3 className="mb-3 text-base font-semibold">{category}</h3>
              <div className="flex flex-wrap gap-2">
                {items.map(skill => {
                  const name = skill.name.trim();
                  const icon = logos[name];
                  const Icon = icons[name] || Code2;
                  const asset = ({ ChatGPT: 'openai', 'VS Code': 'visualstudiocode', ChromaDB: 'chroma' } as Record<string,string>)[name];
                  return <button key={skill.id || name} type="button" className="skill-pill" aria-pressed={active === name}
                    onClick={() => setActive(active === name ? '' : name)}>
                    <span className="brand-mark" style={{color: icon ? '#' + icon.hex : brandColors[name]}}>
                      {asset ? <Image src={'/brands/' + asset + '.svg'} alt="" width={18} height={18}/>
                        : icon ? <svg aria-hidden viewBox="0 0 24 24" fill="currentColor"><path d={icon.path}/></svg> : <Icon size={16} aria-hidden />}
                    </span>{name}
                  </button>;
                })}
              </div>
              {matches.length > 0 && items.some(skill => skill.name.trim() === active) && (
                <div role="status" className="mt-3 border-t border-[var(--line)] pt-2 text-sm">
                  {matches.map(project => <Link className="mr-3 inline-flex items-center gap-1 py-1 underline" href={'/projects#'+project.slug} key={project.slug}>
                    {project.title}<ArrowUpRight size={14} aria-hidden /></Link>)}
                </div>
              )}
            </article>;
          })}
        </div>
      </div>
    </section>
  );
}
