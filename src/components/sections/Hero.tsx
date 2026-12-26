'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, FileText, Mouse } from 'lucide-react';
import PublicResumeModal from '@/components/ui/PublicResumeModal';
import PullCord from '@/components/hero/PullCord';
import IntroLoader from '@/components/hero/IntroLoader';
import styles from '@/components/hero/Hero.module.css';
import type { Profile } from '@/types';

export default function PublicHero({ profile }: { profile?: Profile | null }) {
  const [ready, setReady] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const finishIntro = useCallback(() => setReady(true), []);
  const github = profile?.githubUrl || 'https://github.com/KiranSinha872';
  const linkedin = profile?.linkedinUrl || 'https://www.linkedin.com/in/kiran-sinha-555510377/';

  return (
    <section id="home" aria-label="Introduction" className={styles.hero} data-ready={ready}>
      <IntroLoader onComplete={finishIntro} />
      <PullCord />
      <div className={styles.scene}>
        <div className={styles.beam} aria-hidden="true"><span /></div>
        <div className={styles.copy}>
          <h1>Hi, I&apos;m Kiran.</h1>
          <span className={styles.role}>Software Engineer</span>
          <p className={styles.intro}>I turn ideas into working web apps.</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/#contact">Get in touch <ArrowRight aria-hidden="true" /></Link>
            <Link className={styles.secondary} href="/#projects">See my work</Link>
          </div>
          <div className={styles.links}>
            {profile?.resumeUrl && <button type="button" onClick={() => setResumeOpen(true)}>
              <FileText className="hidden" size={16} aria-hidden="true" />Resume
            </button>}
            <a href={linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a className={styles.phoneOnly} href={github} target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
          <p className={styles.availability}><span />Available for internships</p>
          <Link className={`${styles.phoneOnly} ${styles.explore}`} href="/#about">
            <Mouse aria-hidden="true" />Scroll to explore
          </Link>
        </div>
        <div className={styles.portrait}>
          <span className={styles.rim} aria-hidden="true" />
          <Image src="/images/my-photo.png" alt="Kiran Sinha" width={515} height={1024} unoptimized preload />
        </div>
      </div>
      <PublicResumeModal isOpen={resumeOpen} resumeUrl={profile?.resumeUrl || ''}
        title="Kiran Sinha — Resume" onClose={() => setResumeOpen(false)} />
    </section>
  );
}
