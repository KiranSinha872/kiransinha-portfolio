import Image from 'next/image';
import { siGithub, siInstagram, siLeetcode, siCodechef, siCodeforces } from 'simple-icons';
import { Globe } from 'lucide-react';

const logos = [siGithub, siInstagram, siLeetcode, siCodechef, siCodeforces];
export default function SocialLogo({ name }: { name: string }) {
  if (name.toLowerCase() === 'linkedin') return <Image src="/brands/linkedin.svg" alt="" width={20} height={20}/>;
  const logo = logos.find(icon => icon.slug === name.toLowerCase());
  return logo ? <svg aria-hidden className="size-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
    <path d={logo.path}/></svg> : <Globe size={18} aria-hidden />;
}
