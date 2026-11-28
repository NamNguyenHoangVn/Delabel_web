import { NextResponse } from 'next/server';
import { db, getUserById } from '@/lib/db';

interface SampleRow {
  id: number;
  text: string;
  option_a: string;
  option_b: string;
  mode: string | null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = Number(searchParams.get('user_id'));
  if (!userId) return NextResponse.json({ error: 'user_id is required.' }, { status: 400 });
  const excludedIdsRaw = searchParams.getAll('exclude_sample_id');
  const excludedIds = [...new Set(excludedIdsRaw.map(Number))];
  if (
    excludedIdsRaw.length > 10 ||
    excludedIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) {
    return NextResponse.json({ error: 'Invalid excluded task IDs.' }, { status: 400 });
  }
  const excludeSql = excludedIds.length
    ? `AND id NOT IN (${excludedIds.map(() => '?').join(', ')})`
    : '';
  const excludeSqlForSample = excludedIds.length
    ? `AND s.id NOT IN (${excludedIds.map(() => '?').join(', ')})`
    : '';

  const user = getUserById(userId);
  if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

  const doneRow = db.prepare("SELECT COUNT(*) as cnt FROM assignments WHERE user_id = ? AND kind = 'test'").get(userId) as { cnt: number };
  const done = doneRow.cnt;

  if (user.test_passed_at === null && done < 20) {
    const testSample = db.prepare(`
      SELECT id, text, option_a, option_b FROM samples
      WHERE in_test_pool = 1
        AND id NOT IN (SELECT sample_id FROM assignments WHERE user_id = ? AND kind = 'test')
        ${excludeSql}
      ORDER BY RANDOM() LIMIT 1
    `).get(userId, ...excludedIds) as SampleRow | undefined;
    if (!testSample) {
      return NextResponse.json({
        task: null,
        remaining: 0,
        phase: 'test',
        test_progress: { done, total: 20 },
      });
    }
    return NextResponse.json({
      task: { sample_id: testSample.id, text: testSample.text, option_a: testSample.option_a, option_b: testSample.option_b, kind: 'test' },
      phase: 'test',
      test_progress: { done, total: 20 },
    });
  }

  const remainingCountRow = db.prepare(`
    SELECT COUNT(*) AS count
    FROM samples AS s
    WHERE s.is_honeypot = 0
      AND s.in_test_pool = 0
      AND s.status = 'open'
      AND NOT EXISTS (
        SELECT 1
        FROM assignments AS a
        WHERE a.sample_id = s.id AND a.user_id = ?
      )
  `).get(userId) as { count: number };
  const remainingCount = remainingCountRow.count;

  if (Math.random() < 0.1) {
    const hp = db.prepare(`
      SELECT id, text, option_a, option_b FROM samples
      WHERE is_honeypot = 1 AND in_test_pool = 0
        AND id NOT IN (SELECT sample_id FROM assignments WHERE user_id = ?)
        ${excludeSql}
      ORDER BY RANDOM() LIMIT 1
    `).get(userId, ...excludedIds) as SampleRow | undefined;
    if (hp) {
      return NextResponse.json({
        task: { sample_id: hp.id, text: hp.text, option_a: hp.option_a, option_b: hp.option_b, kind: 'honeypot' },
        phase: 'work',
        remaining_count: remainingCount,
      });
    }
  }

  if (user.tier === 'trusted') {
    const auditSample = db.prepare(`
      SELECT id, text, option_a, option_b FROM samples
      WHERE is_honeypot = 0 AND mode = 'single' AND status = 'approved'
        AND confidence IN (0.85, 0.5)
        AND id NOT IN (SELECT sample_id FROM assignments WHERE user_id = ?)
        ${excludeSql}
      ORDER BY id ASC LIMIT 1
    `).get(userId, ...excludedIds) as SampleRow | undefined;
    if (auditSample) {
      return NextResponse.json({
        task: { sample_id: auditSample.id, text: auditSample.text, option_a: auditSample.option_a, option_b: auditSample.option_b, kind: 'audit' },
        phase: 'work',
        remaining_count: remainingCount,
      });
    }

    const singleSample = db.prepare(`
      SELECT id, text, option_a, option_b, mode FROM samples
      WHERE is_honeypot = 0 AND status = 'open'
        AND (mode IS NULL OR mode = 'single')
        AND id NOT IN (SELECT sample_id FROM assignments)
        ${excludeSql}
      ORDER BY id ASC LIMIT 1
    `).get(...excludedIds) as SampleRow | undefined;
    if (singleSample) {
      if (!singleSample.mode) db.prepare("UPDATE samples SET mode = 'single' WHERE id = ?").run(singleSample.id);
      return NextResponse.json({
        task: { sample_id: singleSample.id, text: singleSample.text, option_a: singleSample.option_a, option_b: singleSample.option_b, kind: 'solo' },
        phase: 'work',
        remaining_count: remainingCount,
      });
    }
  }

  if (user.tier === 'newbie') {
    const tripleSample = db.prepare(`
      SELECT s.id, s.text, s.option_a, s.option_b, s.mode FROM samples s
      WHERE s.is_honeypot = 0 AND s.status = 'open'
        AND (s.mode IS NULL OR s.mode = 'triple')
        AND s.id NOT IN (SELECT sample_id FROM assignments WHERE user_id = ?)
        ${excludeSqlForSample}
        AND (SELECT COUNT(*) FROM assignments a WHERE a.sample_id = s.id AND a.kind = 'normal') < 3
      ORDER BY CASE WHEN s.mode = 'triple' THEN 0 ELSE 1 END, RANDOM()
      LIMIT 1
    `).get(userId, ...excludedIds) as SampleRow | undefined;
    if (tripleSample) {
      if (!tripleSample.mode) db.prepare("UPDATE samples SET mode = 'triple' WHERE id = ?").run(tripleSample.id);
      return NextResponse.json({
        task: { sample_id: tripleSample.id, text: tripleSample.text, option_a: tripleSample.option_a, option_b: tripleSample.option_b, kind: 'consensus' },
        phase: 'work',
        remaining_count: remainingCount,
      });
    }
  }

  return NextResponse.json({
    task: null,
    remaining: 0,
    phase: 'work',
    remaining_count: remainingCount,
  });
}
