import { NextResponse } from 'next/server';
import { db, UserRow } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const wallet_address = String(body.wallet_address || '').trim();
    if (!name || !wallet_address) {
      return NextResponse.json({ error: 'Name and wallet_address are required.' }, { status: 400 });
    }
    let user = db.prepare('SELECT * FROM users WHERE wallet_address = ?').get(wallet_address) as UserRow | undefined;
    if (!user) {
      const info = db.prepare(`
        INSERT INTO users (name, wallet_address, tier, score, answered_count, streak, total_earned, redeemed)
        VALUES (?, ?, 'newbie', 0, 0, 0, 0, 0)
      `).run(name, wallet_address);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid)) as UserRow;
    } else if (user.name !== name) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, user.id);
      user.name = name;
    }
    return NextResponse.json({ user });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Sign-in failed.' }, { status: 500 });
  }
}
