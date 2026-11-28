import { NextResponse } from 'next/server';
import { db, UserRow } from '@/lib/db';

export async function GET() {
  const users = db.prepare('SELECT * FROM users').all() as UserRow[];
  const ranked = users
    .map((u) => ({ ...u, rank_value: Math.pow(u.score, 3) * Math.log(1 + u.answered_count) }))
    .sort((a, b) => b.rank_value - a.rank_value || b.total_earned - a.total_earned)
    .slice(0, 20)
    .map((u, index) => {
      const shortWallet = u.wallet_address.length > 8
        ? `${u.wallet_address.slice(0, 4)}...${u.wallet_address.slice(-4)}`
        : u.wallet_address;
      return {
        rank: index + 1,
        user_id: u.id,
        display: `${u.name} (${shortWallet})`,
        tier: u.tier,
        score: u.score,
        answered_count: u.answered_count,
        streak: u.streak,
        total_earned: u.total_earned,
      };
    });
  return NextResponse.json({ rows: ranked });
}
