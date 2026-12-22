import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homepageLimit, rankProjects, projectsUsingSkill } from '../src/lib/utils/projectSelection';
import { contactLinks, instagramDM, profileNetworks, syncNetworkUrls } from '../src/lib/utils/contactLinks';

test('the homepage prioritizes featured work, then order, without truncating the archive', () => {
  const projects = ['d','c','b','a'].map((slug, order) => ({
    slug, title: slug, description: '', tags: [], featured: slug === 'a', order,
  }));
  assert.deepEqual(rankProjects(projects).slice(0, homepageLimit).map(p => p.slug), ['a', 'd', 'c']);
  assert.deepEqual(projects.map(p => p.slug), ['d','c','b','a']);
  assert.equal(rankProjects(projects.slice(0, 2)).length, 2);
});

test('Instagram DM follows the profile URL and respects explicit removal', () => {
  const fallback = contactLinks(null).find(link => link.platform === 'Instagram');
  assert.equal(instagramDM(fallback!.url), 'https://ig.me/m/sinha_.kiran');
  assert.equal(instagramDM('https://instagram.com/new.name/?ref=x'), 'https://ig.me/m/new.name');
  assert.equal(instagramDM('https://example.com/user'), null);
  const profile = { name: 'Kiran', bio: '', socials: [{ platform: 'Instagram', url: '' }] };
  assert.deepEqual(contactLinks(profile), []);
});

test('social edits in both admin forms stay synchronized and preserve other platforms', () => {
  const githubUrl = 'https://github.com/example';
  const socials = [{ platform: 'GitHub', url: githubUrl }, { platform: 'Website', url: 'https://example.org/' }];
  const profile = { name: 'Kiran', bio: '', socials, githubUrl };
  assert.equal(contactLinks(profile).filter(link => link.platform === 'GitHub').length, 1);
  assert.equal(profileNetworks(socials).githubUrl, githubUrl);
  const changed = syncNetworkUrls({ ...profile, githubUrl: githubUrl + '2' });
  assert.equal(changed?.[0].url, githubUrl + '2');
  assert.deepEqual(changed?.[1], socials[1]);
});

test('skill matches come only from whole project tags, including versioned tags', () => {
  const project = { slug: 'react', title: 'Git', description: '', tags: ['React 19', ' GitHub ', 'Node.js'] };
  for (const skill of ['react', ' github', 'Node.js']) {
    assert.deepEqual(projectsUsingSkill([project], skill), [project]);
  }
  assert.deepEqual(projectsUsingSkill([project], 'Git'), []);
});
