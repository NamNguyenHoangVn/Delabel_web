import { NextResponse } from 'next/server';
import { getUserWithBalances } from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = Number(searchParams.get('user_id'));
  if (!userId) return NextResponse.json({ error: 'user_id is required.' }, { status: 400 });
  const user = getUserWithBalances(userId);
  if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  return NextResponse.json({ user });
}
