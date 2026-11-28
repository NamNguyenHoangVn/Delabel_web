import { connection, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { UserRow } from '@/lib/db';
import { rankContributors } from '@/lib/leaderboard';

export async function GET() {
  await connection();
  const users = db.prepare('SELECT * FROM users').all() as UserRow[];
  const rankedUsers = rankContributors(users).slice(0, 100).map((user) => {
    const shortWallet = user.wallet_address.length > 8
      ? `${user.wallet_address.slice(0, 4)}...${user.wallet_address.slice(-4)}`
      : user.wallet_address;
    return {
      rank: user.rank,
      user_id: user.id,
      name: user.name,
      display: `${user.name} (${shortWallet})`,
      tier: user.tier,
      score: user.score,
      answered_count: user.answered_count,
      streak: user.streak,
      total_earned: user.total_earned,
    };
  });
  return NextResponse.json({ users: rankedUsers });
}
