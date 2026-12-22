import type { Profile, SocialLink } from '@/types';

export const defaultInstagram: SocialLink = {
  platform: 'Instagram',
  url: 'https://www.instagram.com/sinha_.kiran/',
};

const profileFields = {
  LinkedIn: 'linkedinUrl',
  GitHub: 'githubUrl',
  LeetCode: 'leetcodeUrl',
  CodeChef: 'codechefUrl',
  Codeforces: 'codeforcesUrl',
  Twitter: 'twitterUrl',
} as const;

export function contactLinks(profile?: Profile | null) {
  const links = [...(profile?.socials || [])];
  const has = (name: string) => links.some(link => link.platform.toLowerCase() === name.toLowerCase());
  for (const [platform, field] of Object.entries(profileFields)) {
    const url = profile?.[field];
    if (url && !has(platform)) links.push({ platform, url });
  }
  if (!has('Instagram')) links.push(defaultInstagram);
  return links.filter(({ url }) => /^(https?:\/\/|mailto:)/i.test(url));
}

// Both admin forms edit these networks. Keep their named fields and link rows in sync.
export function profileNetworks(links: SocialLink[]) {
  const fields: Partial<Profile> = {};
  for (const [platform, field] of Object.entries(profileFields)) {
    fields[field] = links.find(link => link.platform.toLowerCase() === platform.toLowerCase())?.url || '';
  }
  return fields;
}

export function syncNetworkUrls(profile: Partial<Profile>) {
  return profile.socials?.map(link => {
    const field = Object.entries(profileFields).find(([name]) =>
      name.toLowerCase() === link.platform.toLowerCase()
    )?.[1];
    return field ? { ...link, url: profile[field]?.trim() ?? link.url } : link;
  });
}

export function instagramDM(url: string) {
  const match = url.match(/^https?:\/\/(?:www\.)?instagram\.com\/([\w.]+)\/?(?:[?#].*)?$/i);
  return match ? 'https://ig.me/m/' + match[1] : null;
}
