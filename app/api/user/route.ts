import { NextResponse } from 'next/server';
import { db, getUserWithBalances } from '@/lib/db';

type TaskHistoryRow = {
  id: number;
  prompt_text: string;
  chosen_label: 'A' | 'B';
  amount_sol: number;
  payout_status: 'Unlocked' | 'Audit Hold' | 'Pending Consensus' | 'Slashed';
  created_at: string;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = Number(searchParams.get('user_id'));
  if (!userId) return NextResponse.json({ error: 'user_id is required.' }, { status: 400 });
  const user = getUserWithBalances(userId);
  if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  const history = db.prepare(`
    SELECT
      a.id AS id,
      s.text AS prompt_text,
      a.answer AS chosen_label,
      COALESCE(p.amount, 0) AS amount_sol,
      CASE p.status
        WHEN 'unlocked' THEN 'Unlocked'
        WHEN 'audit_hold' THEN 'Audit Hold'
        WHEN 'slashed' THEN 'Slashed'
        ELSE 'Pending Consensus'
      END AS payout_status,
      a.created_at AS created_at
    FROM assignments a
    JOIN samples s ON s.id = a.sample_id
    LEFT JOIN payouts p ON p.user_id = a.user_id AND p.sample_id = a.sample_id
    WHERE a.user_id = ? AND a.kind != 'test'
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT 20
  `).all(userId) as TaskHistoryRow[];
  return NextResponse.json({ user, history });
}
