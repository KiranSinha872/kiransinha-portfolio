import type { Metadata } from 'next';
import AboutExpandingCard from '@/components/about/AboutExpandingCard';
import { getProfile } from '@/lib/services/firestore';
import { ABOUT_COPY } from '@/config/about';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'About | Kiran Sinha',
  description:
    'Learn more about Kiran Sinha — B.Tech AI/ML student and aspiring software engineer based in Delhi, India.',
};

export default async function AboutPage() {
  const profile = await getProfile();
  const bio = (profile?.about || profile?.bio || ABOUT_COPY.fallbackBio).trim();

  return <AboutExpandingCard bio={bio} />;
}
