import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const companyId = Number(body.company_id);
    const amount = Number(body.amount);
    if (!companyId || isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid funding amount.' }, { status: 400 });
    }
    const company = db.prepare('SELECT id FROM companies WHERE id = ?').get(companyId);
    if (!company) return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
    db.prepare(`
      UPDATE companies
      SET balance = ROUND(balance + ?, 6),
          escrow_balance = ROUND(escrow_balance + ?, 6)
      WHERE id = ?
    `).run(amount, amount, companyId);
    const updated = db.prepare('SELECT balance FROM companies WHERE id = ?').get(companyId) as { balance: number };
    return NextResponse.json({ balance: updated.balance });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not fund the company pool.' }, { status: 500 });
  }
}
