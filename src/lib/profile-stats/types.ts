export type PlatformKey = 'leetcode' | 'codeforces' | 'codechef' | 'github' | 'opensource';

export interface LeetCodeStats {
  totalSolved: number;
  recentBadge: {
    name: string;
    icon: string;
  } | null;
}

export interface CodeforcesStats {
  rating: number;
  maxRating: number;
  rank: string;
  problemsSolved: number;
  contestsGiven: number;
}

export interface CodeChefStats {
  rating: number;
  division: string;
  highestRating: number;
  contestsParticipated: number;
}

export interface GitHubStats {
  totalContributions: number;
  longestStreak: number;
  periodStart: string;
  periodEnd: string;
}

export interface ExternalPullRequest {
  repo: string;
  title: string;
  number: number;
  status: 'merged' | 'open' | 'closed';
  date: string;
  url: string;
}

export interface OpenSourceStats {
  prsRaised: number;
  prsMerged: number;
  recentPrs: ExternalPullRequest[];
}

export interface PlatformResult<T> {
  data: T | null;
  updatedAt: string | null;
  isStale: boolean;
  error?: string;
}

export interface ProfileStatsPayload {
  leetcode: PlatformResult<LeetCodeStats>;
  codeforces: PlatformResult<CodeforcesStats>;
  codechef: PlatformResult<CodeChefStats>;
  github: PlatformResult<GitHubStats>;
  opensource: PlatformResult<OpenSourceStats>;
  generatedAt: string;
}
