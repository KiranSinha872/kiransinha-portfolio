'use client';

import { useRef, useState } from 'react';
import type { Project } from '@/types';
import ProjectCard from '@/components/ui/ProjectCard';
import ProjectOverviewModal from './ProjectOverviewModal';
import type { MonitorHandle } from './ProjectMonitor';

export default function ProjectArchive({ projects }: { projects: Project[] }) {
  const monitor = useRef<MonitorHandle>(null);
  const [selected, setSelected] = useState<Project | null>(null);

  function open(project: Project) {
    monitor.current?.start(project);
    setSelected(project);
  }

  return (
    <>
      <div className="stagger mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {projects.map((project, index) => (
          <ProjectCard key={project.id || project.slug} project={project} index={index} showDescription
            onPlay={project.monitorPath?.endsWith('.mp4') ? () => open(project) : undefined} />
        ))}
      </div>
      {projects.some(p => p.monitorPath?.endsWith('.mp4')) && (
        <ProjectOverviewModal project={selected ?? projects[0]} projects={projects} monitor={monitor}
          isOpen={!!selected} onSelectProject={open} onClose={() => {
            monitor.current?.stop();
            setSelected(null);
          }} />
      )}
    </>
  );
}
