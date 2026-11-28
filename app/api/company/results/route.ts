import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const companyId = Number(searchParams.get('company_id') || 1);
  const company = db.prepare('SELECT id, balance FROM companies WHERE id = ?').get(companyId) as
    | { id: number; balance: number }
    | undefined;
  if (!company) return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
  const samples = db.prepare(`
    SELECT s.id, s.text, s.mode, s.status, s.final_label, s.confidence,
      (SELECT COUNT(*) FROM assignments AS a WHERE a.sample_id = s.id AND a.kind = 'normal') AS assignment_count
    FROM samples AS s
    WHERE company_id = ? AND is_honeypot = 0
    ORDER BY id DESC
  `).all(companyId) as Array<{
    id: number;
    text: string;
    mode: 'triple' | 'single' | null;
    status: 'open' | 'approved' | 'flagged';
    final_label: 'A' | 'B' | null;
    confidence: number | null;
    assignment_count: number;
  }>;
  const stats = {
    total: samples.length,
    approved: samples.filter((s) => s.status === 'approved').length,
    open: samples.filter((s) => s.status === 'open').length,
    flagged: samples.filter((s) => s.status === 'flagged').length,
  };
  return NextResponse.json({ balance: company.balance, stats, samples });
}
