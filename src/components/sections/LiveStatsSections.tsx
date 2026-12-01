'use client';

import React from 'react';
import type { Profile } from '@/types';
import type { ProfileStatsPayload } from '@/lib/profile-stats/types';
import { useProfileStats } from '@/hooks/useProfileStats';
import CodingProfilesSection from './CodingProfilesSection';
import OpenSourceSection from './OpenSourceSection';

interface LiveStatsSectionsProps {
  profile?: Profile | null;
  initialStats: ProfileStatsPayload;
}

export default function LiveStatsSections({ profile, initialStats }: LiveStatsSectionsProps) {
  const stats = useProfileStats(initialStats);

  return (
    <>
      <CodingProfilesSection profile={profile} stats={stats} />
      <OpenSourceSection profile={profile} stats={stats} />
    </>
  );
}
