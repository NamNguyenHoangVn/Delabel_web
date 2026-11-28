import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Company name is required.' }, { status: 400 });
    const res = db.prepare('INSERT INTO companies (name, balance) VALUES (?, 0)').run(name);
    const company = db.prepare('SELECT id, name, balance FROM companies WHERE id = ?').get(Number(res.lastInsertRowid));
    return NextResponse.json({ company });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not create the company.' }, { status: 500 });
  }
}
