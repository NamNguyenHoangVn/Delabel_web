import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

type Company = { id: number; name: string; balance: number };

function getOrCreateCompany(name: string, initialBalance: number): Company {
  const findCompany = db.prepare('SELECT id, name, balance FROM companies WHERE name = ? ORDER BY id LIMIT 1');
  const insertCompany = db.prepare('INSERT INTO companies (name, balance, escrow_balance) VALUES (?, ?, ?)');

  const getOrCreate = db.transaction(() => {
    let company = findCompany.get(name) as Company | undefined;
    if (!company) {
      const result = insertCompany.run(name, initialBalance, initialBalance);
      company = findCompany.get(name) as Company | undefined;
      if (!company || company.id !== Number(result.lastInsertRowid)) {
        throw new Error('Could not load the created enterprise workspace.');
      }
    }
    return company;
  });

  return getOrCreate();
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const apiKey =
    body && typeof body === 'object' && 'api_key' in body && typeof body.api_key === 'string'
      ? body.api_key.trim()
      : '';
  if (!/^dl_live_[A-Za-z0-9][A-Za-z0-9_-]{0,87}$/.test(apiKey)) {
    return NextResponse.json({ error: 'Enter a valid Enterprise API key.' }, { status: 400 });
  }

  try {
    const company = apiKey === 'dl_live_saigonai_demo'
      ? getOrCreateCompany('SaigonAI Labs', 10)
      : getOrCreateCompany(
          `API Key Workspace ${createHash('sha256').update(apiKey).digest('hex')}`,
          0
        );
    return NextResponse.json({ company });
  } catch (err) {
    console.error('Enterprise API key login failed:', err);
    return NextResponse.json({ error: 'Could not open the enterprise workspace.' }, { status: 500 });
  }
}
