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

export async function DELETE(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid task cancellation details.' }, { status: 400 });
  }

  try {
    const requestBody = body as Record<string, unknown>;
    const companyId = Number(requestBody.company_id);
    const sampleId = requestBody.sample_id == null ? undefined : Number(requestBody.sample_id);
    if (
      !Number.isSafeInteger(companyId) ||
      companyId <= 0 ||
      (sampleId !== undefined && (!Number.isSafeInteger(sampleId) || sampleId <= 0))
    ) {
      return NextResponse.json({ error: 'Invalid task cancellation details.' }, { status: 400 });
    }

    const cancelTasks = db.transaction(() => {
      const company = db.prepare('SELECT id FROM companies WHERE id = ?').get(companyId);
      if (!company) return { error: 'Company not found.', status: 404 as const };

      if (sampleId !== undefined) {
        const sample = db.prepare(`
          SELECT id, status, is_honeypot, in_test_pool
          FROM samples
          WHERE id = ? AND company_id = ?
        `).get(sampleId, companyId) as
          | { id: number; status: string; is_honeypot: number; in_test_pool: number }
          | undefined;
        if (!sample) return { error: 'Task not found.', status: 404 as const };
        if (sample.status !== 'open' || sample.is_honeypot !== 0 || sample.in_test_pool !== 0) {
          return { error: 'Only unworked open enterprise tasks can be canceled.', status: 409 as const };
        }

        const result = db.prepare(`
          DELETE FROM samples
          WHERE id = ? AND company_id = ? AND status = 'open'
            AND is_honeypot = 0 AND in_test_pool = 0
            AND NOT EXISTS (
              SELECT 1 FROM assignments WHERE assignments.sample_id = samples.id
            )
        `).run(sampleId, companyId);
        if (result.changes === 0) {
          return { error: 'This task has assignments and can no longer be canceled.', status: 409 as const };
        }
        return { deleted: result.changes, refunded: 0 };
      }

      const result = db.prepare(`
        DELETE FROM samples
        WHERE company_id = ? AND status = 'open'
          AND is_honeypot = 0 AND in_test_pool = 0
          AND NOT EXISTS (
            SELECT 1 FROM assignments WHERE assignments.sample_id = samples.id
          )
      `).run(companyId);
      return { deleted: result.changes, refunded: 0 };
    });

    const result = cancelTasks();
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error('Enterprise task cancellation failed:', err);
    return NextResponse.json({ error: 'Could not cancel enterprise tasks.' }, { status: 500 });
  }
}
