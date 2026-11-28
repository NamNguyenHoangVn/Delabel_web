import type { UserRow } from '@/lib/db';

export type RankedContributor = UserRow & { rank: number };

export function rankContributors(users: UserRow[]): RankedContributor[] {
  return users
    .map((user) => ({
      user,
      rankScore: Math.pow(user.score, 3) * Math.log(1 + user.answered_count),
    }))
    .sort((a, b) =>
      b.rankScore - a.rankScore ||
      b.user.answered_count - a.user.answered_count ||
      Number(b.user.tier === 'trusted') - Number(a.user.tier === 'trusted') ||
      b.user.score - a.user.score ||
      b.user.id - a.user.id
    )
    .map(({ user }, index) => ({ ...user, rank: index + 1 }));
}
