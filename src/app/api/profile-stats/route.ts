import { NextResponse, after } from 'next/server';
import { getProfile } from '@/lib/services/firestore';
import { getProfileStats } from '@/lib/profile-stats/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const profile = await getProfile();
  const stats = await getProfileStats(profile, {
    schedule: (task) => after(task),
  });

  return NextResponse.json(stats, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1800',
    },
  });
}
