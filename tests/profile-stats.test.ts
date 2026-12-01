import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseLeetCodeResponse } from '../src/lib/profile-stats/leetcode';
import { parseCodeforcesData, getCodeforcesRankColor } from '../src/lib/profile-stats/codeforces';
import { parseCodeChefHtml } from '../src/lib/profile-stats/codechef';
import { computeLongestStreak, parseGitHubPrSearch } from '../src/lib/profile-stats/github';
import { formatFreshnessLabel } from '../src/lib/profile-stats/format';
import { PROFILE_ACCOUNTS, resolveProfileAccounts } from '../src/config/profiles';

test('LeetCode parser extracts total solved and latest badge', () => {
  const parsed = parseLeetCodeResponse({
    data: {
      matchedUser: {
        submitStatsGlobal: {
          acSubmissionNum: [
            { difficulty: 'All', count: 201 },
            { difficulty: 'Easy', count: 100 },
          ],
        },
        badges: [
          { displayName: 'Old Badge', icon: '/static/old.png', creationDate: '2025-01-01' },
          {
            displayName: '50 Days Badge 2026',
            icon: 'https://assets.leetcode.com/50.png',
            creationDate: '2026-07-09',
          },
        ],
      },
    },
  });

  assert.equal(parsed.totalSolved, 201);
  assert.deepEqual(parsed.recentBadge, {
    name: '50 Days Badge 2026',
    icon: 'https://assets.leetcode.com/50.png',
  });
});

test('LeetCode parser throws when user is missing', () => {
  assert.throws(() => parseLeetCodeResponse({ data: { matchedUser: null } }));
});

test('Codeforces parser deduplicates OK problems and reads rank color', () => {
  const parsed = parseCodeforcesData(
    { status: 'OK', result: [{ rating: 904, maxRating: 904, rank: 'newbie' }] },
    { status: 'OK', result: [{ contestId: 1 }, { contestId: 2 }, { contestId: 3 }] },
    {
      status: 'OK',
      result: [
        { verdict: 'OK', problem: { contestId: 100, index: 'A' } },
        { verdict: 'OK', problem: { contestId: 100, index: 'A' } }, // duplicate AC
        { verdict: 'WRONG_ANSWER', problem: { contestId: 100, index: 'B' } },
        { verdict: 'OK', problem: { contestId: 101, index: 'C' } },
      ],
    }
  );

  assert.equal(parsed.rating, 904);
  assert.equal(parsed.maxRating, 904);
  assert.equal(parsed.contestsGiven, 3);
  assert.equal(parsed.problemsSolved, 2);
  assert.equal(getCodeforcesRankColor('expert'), '#3B82F6');
});

test('Codeforces parser throws when user is missing', () => {
  assert.throws(() =>
    parseCodeforcesData({ status: 'OK', result: [] }, { status: 'OK', result: [] }, { status: 'OK', result: [] })
  );
});

test('CodeChef parser parses saved HTML fixture accurately', () => {
  const fixturePath = path.resolve(process.cwd(), 'tests/fixtures/codechef-profile.html');
  const html = fs.readFileSync(fixturePath, 'utf8');
  const parsed = parseCodeChefHtml(html);

  assert.equal(parsed.rating, 1162);
  assert.equal(parsed.division, 'Div 4');
  assert.equal(parsed.highestRating, 1162);
  assert.equal(parsed.contestsParticipated, 14);
});

test('CodeChef parser throws on invalid markup', () => {
  assert.throws(() => parseCodeChefHtml('<html><body>No rating</body></html>'));
});

test('GitHub streak calculator computes longest consecutive active days', () => {
  const res = computeLongestStreak([
    {
      contributionDays: [
        { date: '2026-01-01', contributionCount: 2 },
        { date: '2026-01-02', contributionCount: 5 },
        { date: '2026-01-03', contributionCount: 0 },
      ],
    },
    {
      contributionDays: [
        { date: '2026-01-04', contributionCount: 1 },
        { date: '2026-01-05', contributionCount: 3 },
        { date: '2026-01-06', contributionCount: 4 },
        { date: '2026-01-07', contributionCount: 2 },
      ],
    },
  ]);

  assert.equal(res.longestStreak, 4);
  assert.equal(res.periodStart, '2026-01-01');
  assert.equal(res.periodEnd, '2026-01-07');
  assert.equal(computeLongestStreak([]).longestStreak, 0);
});

test('GitHub PR search parser maps statuses and caps at 6 items', () => {
  const items = Array.from({ length: 8 }, (_, idx) => ({
    number: 100 + idx,
    title: `PR ${idx}`,
    state: idx === 0 ? 'open' : 'closed',
    created_at: '2026-11-26T10:00:00Z',
    html_url: `https://github.com/org/repo/pull/${100 + idx}`,
    repository_url: 'https://api.github.com/repos/org/repo',
    pull_request: { merged_at: idx === 1 ? '2026-11-26T11:00:00Z' : null },
  }));

  const parsed = parseGitHubPrSearch({ total_count: 22, items }, { total_count: 6 });
  assert.equal(parsed.prsRaised, 22);
  assert.equal(parsed.prsMerged, 6);
  assert.equal(parsed.recentPrs.length, 6);
  assert.equal(parsed.recentPrs[0].status, 'open');
  assert.equal(parsed.recentPrs[1].status, 'merged');
  assert.equal(parsed.recentPrs[2].status, 'closed');
});

test('formatFreshnessLabel formats fresh vs stale timestamps', () => {
  const now = new Date('2026-12-01T12:00:00Z').getTime();
  assert.equal(
    formatFreshnessLabel('2026-12-01T11:48:00Z', false, now),
    'Updated 12 min ago'
  );
  assert.match(formatFreshnessLabel('2026-12-01T11:48:00Z', true, now), /^as of /);
  assert.equal(formatFreshnessLabel(null, false, now), 'Snapshot unavailable');
});

test('resolveProfileAccounts prefers Supabase profile URLs over defaults', () => {
  const defaults = resolveProfileAccounts(null);
  assert.equal(defaults.github.handle, PROFILE_ACCOUNTS.github.handle);

  const custom = resolveProfileAccounts({
    id: '1',
    name: 'Kiran',
    title: '',
    bio: '',
    githubUrl: 'https://github.com/CustomGH',
    leetcodeUrl: 'https://leetcode.com/u/CustomLC/',
    codeforcesUrl: '',
    codechefUrl: '',
  });
  assert.equal(custom.github.handle, 'CustomGH');
  assert.equal(custom.leetcode.handle, 'CustomLC');
  assert.equal(custom.codeforces.handle, PROFILE_ACCOUNTS.codeforces.handle);
});
