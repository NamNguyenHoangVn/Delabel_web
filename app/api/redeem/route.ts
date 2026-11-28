import { NextResponse } from 'next/server';
import { db, getUserWithBalances } from '@/lib/db';

function randomBlock() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userId = Number(body.user_id);
    const amount = Number(body.amount);
    if (!userId || isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid voucher redemption details.' }, { status: 400 });
    }
    const redeem = db.transaction(() => {
      const user = getUserWithBalances(userId);
      if (!user) return { error: 'User not found.', status: 404 as const };
      if (amount > user.unlocked_balance) {
        return { error: 'Insufficient available balance.', status: 400 as const };
      }
      db.prepare('UPDATE users SET redeemed = ROUND(redeemed + ?, 6) WHERE id = ?').run(amount, userId);
      const updatedUser = getUserWithBalances(userId);
      if (!updatedUser) throw new Error(`Could not reload user ${userId} after redemption.`);
      return { user: updatedUser };
    });
    const result = redeem();
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      voucher_code: `DELABEL-${randomBlock()}-${randomBlock()}`,
      user: result.user,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not redeem the voucher.' }, { status: 500 });
  }
}
