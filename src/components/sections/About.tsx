'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, FileText, MapPin } from 'lucide-react';
import DeveloperCardModal from '@/components/ui/DeveloperCardModal';
import PublicResumeModal from '@/components/ui/PublicResumeModal';
import type { Profile, Project } from '@/types';

export default function About({ profile, projects }: { profile: Profile | null; projects: Project[] }) {
  const [showResume, setShowResume] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const story = profile?.about?.trim() || profile?.bio?.trim();
  const name = profile?.name || 'Kiran';

  return (
    <section id="about" className="shell py-10 md:py-16">
      <div className="grid items-center gap-8 md:grid-cols-[2fr_3fr] lg:gap-20">
        <figure className="about-photo reveal relative mx-auto w-48 sm:w-64 md:w-full max-w-sm">
          <button onPointerMove={e => {
            if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const box = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.transform = `perspective(700px) rotateY(${((e.clientX-box.left)/box.width-.5)*8}deg) rotateX(${(.5-(e.clientY-box.top)/box.height)*8}deg)`;
          }} onPointerLeave={e => { e.currentTarget.style.transform = ''; }} type="button" onClick={() => setShowCard(true)} aria-label="Open my developer card"
            className="portrait-card group relative block w-full cursor-pointer rounded-2xl border border-[var(--line)] p-2">

            <span className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-[var(--surface)]">
              <Image src={profile?.avatarUrl || '/images/hero-kiran.png'} alt={name}
                fill sizes="(min-width: 768px) 384px, 256px" loading="eager"
                className="object-cover object-top motion-safe:transition-[filter,transform] duration-700 [@media(hover:hover)]:grayscale group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-safe:group-hover:scale-[1.03]" />
            </span>
            <span className="absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-2 rounded-full bg-[var(--background)] px-4 py-2 text-xs font-medium shadow-sm">
              Developer card <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-1" />
            </span>
          </button>
          {profile?.location && (
            <figcaption className="mt-3 flex items-center justify-center gap-2 text-sm text-[var(--accent)]">
              <MapPin size={16} aria-hidden /> {profile.location}
            </figcaption>
          )}
        </figure>
        <div className="stagger min-w-0">
          <p className="text-sm font-semibold text-[var(--accent)]">About me</p>
          <h2 className="stagger mt-2 text-4xl sm:text-5xl font-semibold tracking-tight">
            {['Learning', 'by', 'building.'].map(word => <span key={word} className="inline-block mr-[.22em]">{word}</span>)}
          </h2>
          <div className="mt-6 max-w-prose space-y-4 leading-7 [overflow-wrap:anywhere]">
            {story?.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/).map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">{paragraph.split(/(Data Structures & Algorithms|Artificial Intelligence & Machine Learning|Backend Development|Data Science|MongoDB|C\+\+|Python|JavaScript|Node\.js|Express\.js|REST APIs)/gi).map((part, index) => index % 2 ? <strong className="about-keyword" key={index}>{part}</strong> : part)}</p>
            ))}
          </div>
          {(profile?.focusArea || profile?.mindset) && (
            <div className="my-6 grid gap-3 sm:grid-cols-2">
              {profile.focusArea && (
                <Link className="lift rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4" href="/#skills">
                  <span className="flex items-center justify-between text-sm text-[var(--accent)]">Current focus <ArrowRight size={16} aria-hidden /></span>
                  <span className="mt-1 block font-medium">{profile.focusArea}</span>
                </Link>
              )}
              {profile.mindset && (
                <Link className="lift rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4" href="/projects">
                  <span className="flex items-center justify-between text-sm text-[var(--accent)]">Mindset <ArrowRight size={16} aria-hidden /></span>
                  <span className="mt-1 block font-medium">{profile.mindset}</span>
                </Link>
              )}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2" aria-label="My projects">
            {projects.map(project => <Link key={project.slug} href={'/projects#' + project.slug} className="project-chip">{project.title}</Link>)}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href="/#projects" className="action-link group">See my work <ArrowRight size={18} aria-hidden /></Link>
            {profile?.resumeUrl && (
              <button type="button" onClick={() => setShowResume(true)} className="inline-flex cursor-pointer items-center gap-2 py-3 text-sm font-medium hover:underline">
                <FileText size={16} aria-hidden /> View résumé
              </button>
            )}
          </div>
        </div>
      </div>
      <DeveloperCardModal isOpen={showCard} profile={profile} onClose={() => setShowCard(false)} />
      {profile?.resumeUrl && <PublicResumeModal isOpen={showResume} onClose={() => setShowResume(false)} resumeUrl={profile.resumeUrl} title={name + ' — Résumé'} />}
    </section>
  );
}
