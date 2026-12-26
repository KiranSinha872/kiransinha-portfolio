'use client';

import React from 'react';
import Image from 'next/image';
import { Code2, Play } from 'lucide-react';
import type { Project } from '@/types';

interface ProjectCardProps {
  project: Project;
  index: number;
  showDescription?: boolean;
  onPlay?: () => void;
}

export default function ProjectCard({
  project,
  index,
  showDescription = false,
  onPlay,
}: ProjectCardProps) {
  const formattedNumber = String(index + 1).padStart(2, '0');
  const tags = Array.isArray(project.tags) ? project.tags : [];
  const primaryUrl = project.liveUrl || project.repoUrl || '';
  const TileWrapper = onPlay ? 'button' : primaryUrl ? 'a' : 'div';
  const tileProps = onPlay
    ? { onClick: onPlay, 'aria-label': `Play ${project.title} video`, 'aria-haspopup': 'dialog' as const }
    : primaryUrl
    ? {
        href: primaryUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        'aria-label': `${project.title} — ${project.liveUrl ? 'View Live Demo' : 'View Source Code'}`,
      }
    : {};

  return (
    <div id={project.slug} className="group lift scroll-mt-24 flex flex-col">
      {/* a. Header: Small number (01, 02) in DM Serif Display + Title in bold small caps, subtitle underneath in muted text */}
      <div className="mb-2.5">
        <div className="flex items-baseline gap-2.5">
          <span className="font-serif-num text-base font-normal text-[var(--foreground)] select-none shrink-0">
            {formattedNumber}
          </span>
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--foreground)] group-hover:text-[#0B7658] transition-colors duration-200 leading-snug line-clamp-2">
            {project.title}
          </h3>
        </div>

        {project.tagline && (
          <p className="text-xs text-[var(--accent)] mt-1 leading-normal font-normal">
            {project.tagline}
          </p>
        )}
      </div>

      {/* b. Short green underline accent under the header, with a thin divider line across the column */}
      <div className="relative w-full h-[2px] bg-[#DADADA] mb-4">
        <div className="absolute left-0 top-0 h-[2px] w-8 bg-[#0B7658] rounded-full" />
      </div>

      {/* c. Large screenshot tile: rounded-12px, aspect 4:5, cover, light-grey bg, no heavy borders/shadows */}
      <TileWrapper
        {...tileProps}
        className="block relative w-full aspect-[4/5] bg-[#F1F1F1] rounded-[12px] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7658]"
      >
        {project.thumbnailUrl ? (
          <Image
            src={project.thumbnailUrl}
            alt={`${project.title} screenshot`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover object-top select-none pointer-events-none transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[var(--accent)] select-none">
            <Code2 className="w-8 h-8 text-[#0B7658] mb-2" />
            <span className="text-xs uppercase tracking-wider font-semibold text-[#121212]">
              {project.title}
            </span>
            <span className="text-[11px] text-[var(--accent)] mt-1 text-center">
              Preview Unavailable
            </span>
          </div>
        )}
        {onPlay && (
          <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-black/80 px-4 py-2 text-xs font-semibold text-white">
            <Play size={14} fill="currentColor" /> Watch video
          </span>
        )}
      </TileWrapper>

      {/* d. Below the tile: Detailed description & tech stack if showDescription is true */}
      {showDescription ? (
        <div className="mt-4 flex flex-col flex-1 justify-between">
          {project.description && (
            <p className="text-xs sm:text-sm text-[var(--accent)] leading-relaxed whitespace-pre-line">
              {project.description}
            </p>
          )}

          {tags.length > 0 && (
            <div className="mt-4 pt-3.5 border-t border-[#DADADA]">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--foreground)] block mb-2">
                Tech Stack
              </span>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tech) => (
                  <span
                    key={tech}
                    className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium bg-[var(--chip-bg)] border border-[var(--chip-line)] text-[var(--foreground)] transition-colors hover:border-[#0B7658] hover:text-[#0B7658]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 flex items-center justify-between text-xs text-[var(--accent)] border-t border-[#DADADA]">
            <div className="flex items-center gap-4">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#0B7658] hover:text-[#096148] transition-colors inline-flex items-center gap-1"
                >
                  <span>Live Demo</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-[#0B7658] transition-colors"
                >
                  Source code
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Default compact footer for home page grid */
        <div className="mt-3 flex items-center justify-between text-xs text-[var(--accent)] gap-2">
          {project.repoUrl ? (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-[#0B7658] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0B7658] shrink-0"
            >
              Source code
            </a>
          ) : (
            <span className="text-[var(--accent)]/60 text-[11px]">Private source</span>
          )}

          {tags.length > 0 && (
            <span
              className="truncate text-right text-[11px] text-[var(--accent)]"
              title={tags.join(', ')}
            >
              {tags.join(', ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
