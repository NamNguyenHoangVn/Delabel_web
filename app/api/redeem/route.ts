import { NextResponse } from 'next/server';
import { db, getUserById } from '@/lib/db';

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
    const user = getUserById(userId);
    if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const available = Number((user.total_earned - user.redeemed).toFixed(6));
    if (amount > available) return NextResponse.json({ error: 'Insufficient available balance.' }, { status: 400 });
    db.prepare('UPDATE users SET redeemed = ROUND(redeemed + ?, 6) WHERE id = ?').run(amount, userId);
    return NextResponse.json({
      voucher_code: `DELABEL-${randomBlock()}-${randomBlock()}`,
      user: getUserById(userId),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not redeem the voucher.' }, { status: 500 });
  }
}
