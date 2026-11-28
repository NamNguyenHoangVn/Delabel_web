import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const companyId = Number(body.company_id);
    const samples = body.samples;
    if (!companyId || !Array.isArray(samples) || samples.length === 0) {
      return NextResponse.json({ error: 'Invalid task list.' }, { status: 400 });
    }
    const insertStmt = db.prepare(`
      INSERT INTO samples (company_id, text, option_a, option_b, mode, is_honeypot, in_test_pool, status)
      VALUES (?, ?, ?, ?, NULL, 0, 0, 'open')
    `);
    const insertMany = db.transaction((items: Array<{ text: string; option_a: string; option_b: string }>) => {
      let count = 0;
      for (const item of items) {
        const text = String(item.text || '').trim();
        const a = String(item.option_a || '').trim();
        const b = String(item.option_b || '').trim();
        if (text && a && b) {
          insertStmt.run(companyId, text, a, b);
          count++;
        }
      }
      return count;
    });
    return NextResponse.json({ inserted: insertMany(samples) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not publish the tasks.' }, { status: 500 });
  }
}
