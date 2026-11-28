import { NextResponse } from 'next/server';
import { db, getUserById } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userId = Number(body.user_id);
    if (!userId) return NextResponse.json({ error: 'user_id is required.' }, { status: 400 });
    db.prepare("DELETE FROM assignments WHERE user_id = ? AND kind = 'test'").run(userId);
    db.prepare("UPDATE users SET tier = 'newbie', test_passed_at = NULL WHERE id = ?").run(userId);
    const user = getUserById(userId);
    if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    return NextResponse.json({ user });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not reset the qualification test.' }, { status: 500 });
  }
}
