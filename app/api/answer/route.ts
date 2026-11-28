import { NextResponse } from 'next/server';
import { db, getUserById, getUserWithBalances } from '@/lib/db';
import type { UserRow } from '@/lib/db';
import { rankContributors } from '@/lib/leaderboard';
import { rewardUserForSample, slashAuditHolds, unlockAuditHolds } from '@/lib/solana';

const MIN_SUBMISSION_INTERVAL_MS = 400;
const SUBMISSION_WINDOW_MS = 30_000;
const MAX_SUBMISSIONS_PER_WINDOW = 25;
const submissionTimesByUser = new Map<number, number[]>();

function isRateLimited(userId: number): boolean {
  const now = Date.now();
  const recent = (submissionTimesByUser.get(userId) ?? [])
    .filter((timestamp) => now - timestamp < SUBMISSION_WINDOW_MS);
  const tooSoon = recent.length > 0 &&
    now - recent[recent.length - 1] < MIN_SUBMISSION_INTERVAL_MS;
  const tooMany = recent.length >= MAX_SUBMISSIONS_PER_WINDOW;

  if (recent.length > 0) submissionTimesByUser.set(userId, recent);
  else submissionTimesByUser.delete(userId);
  if (tooSoon || tooMany) return true;

  recent.push(now);
  submissionTimesByUser.set(userId, recent);
  return false;
}

function demoteTrustedUser(userId: number): void {
  slashAuditHolds(userId);
  db.prepare("DELETE FROM assignments WHERE user_id = ? AND kind = 'test'").run(userId);
  db.prepare(`
    UPDATE users
    SET tier = 'newbie', test_passed_at = NULL, solo_streak = 0, streak = 0
    WHERE id = ?
  `).run(userId);
}

async function recordAccurateSoloTask(userId: number): Promise<boolean> {
  db.prepare('UPDATE users SET solo_streak = solo_streak + 1 WHERE id = ?').run(userId);
  const user = db.prepare('SELECT solo_streak FROM users WHERE id = ?').get(userId) as
    | { solo_streak: number }
    | undefined;
  if (!user) throw new Error(`Could not load solo streak for user ${userId}.`);
  if (user.solo_streak % 3 !== 0) return false;
  await unlockAuditHolds(userId);
  return true;
}

interface SampleFull {
  id: number;
  company_id: number;
  mode: 'triple' | 'single' | null;
  is_honeypot: number;
  honeypot_answer: 'A' | 'B' | null;
  in_test_pool: number;
  status: 'open' | 'approved' | 'flagged';
  final_label: 'A' | 'B' | null;
  confidence: number | null;
}

function getRewardAmount(userId: number, answeredCountBefore?: number): number {
  const users = db.prepare('SELECT * FROM users').all() as UserRow[];
  const currentUser = rankContributors(users).find((user) => user.id === userId);
  return currentUser?.tier === 'trusted' &&
    currentUser.rank <= 3 &&
    (answeredCountBefore ?? currentUser.answered_count) > 0
    ? 0.0015
    : 0.001;
}

function applyScoreUpdate(userId: number, isCorrect: boolean) {
  const u = getUserById(userId);
  if (!u) return;
  const newScore = Number((0.9 * u.score + 0.1 * (isCorrect ? 1 : 0)).toFixed(4));
  const newStreak = isCorrect ? u.streak + 1 : 0;
  if (newScore < 0.85 && u.tier === 'trusted') {
    slashAuditHolds(userId);
    db.prepare("DELETE FROM assignments WHERE user_id = ? AND kind = 'test'").run(userId);
    db.prepare("UPDATE users SET score = ?, streak = ?, tier = 'newbie', test_passed_at = NULL WHERE id = ?").run(newScore, newStreak, userId);
  } else {
    db.prepare('UPDATE users SET score = ?, streak = ? WHERE id = ?').run(newScore, newStreak, userId);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400 });
    }
    const userId = Number(body.user_id);
    const sampleId = Number(body.sample_id);
    const answer = body.answer as 'A' | 'B';
    if (!userId || !sampleId || (answer !== 'A' && answer !== 'B')) {
      return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400 });
    }
    const user = getUserById(userId);
    const sample = db.prepare('SELECT * FROM samples WHERE id = ?').get(sampleId) as SampleFull | undefined;
    if (!user || !sample) return NextResponse.json({ error: 'User or sample not found.' }, { status: 404 });
    const answeredCountBefore = user.answered_count;
    if (isRateLimited(userId)) {
      return NextResponse.json(
        { error: 'Submission rate limit exceeded. Please read each item carefully.' },
        { status: 429 }
      );
    }

    if (sample.in_test_pool === 1 && !user.test_passed_at) {
      const isCorrect = answer === sample.honeypot_answer ? 1 : 0;
      db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind, is_correct) VALUES (?, ?, ?, 'test', ?)").run(sampleId, userId, answer, isCorrect);
      const stats = db.prepare("SELECT COUNT(*) as total, SUM(is_correct) as correct FROM assignments WHERE user_id = ? AND kind = 'test'").get(userId) as { total: number; correct: number | null };
      const total = stats.total;
      const correct = stats.correct ?? 0;
      if (total >= 20) {
        const passed = correct >= 18;
        const initScore = Number((correct / 20).toFixed(4));
        if (passed) {
          db.prepare("UPDATE users SET tier = 'trusted', score = ?, test_passed_at = datetime('now') WHERE id = ?").run(initScore, userId);
        } else {
          db.prepare("UPDATE users SET tier = 'newbie', score = ? WHERE id = ?").run(initScore, userId);
        }
        return NextResponse.json({
          accepted: true,
          reward: { status: 'none', amount: 0, tx_signature: null },
          user: getUserWithBalances(userId),
          test_result: { finished: true, correct, total: 20, passed },
        });
      }
      return NextResponse.json({
        accepted: true,
        reward: { status: 'none', amount: 0, tx_signature: null },
        user: getUserWithBalances(userId),
        test_result: { finished: false, correct, total: 20, passed: false },
      });
    }

    db.prepare('UPDATE users SET answered_count = answered_count + 1 WHERE id = ?').run(userId);

    if (sample.is_honeypot === 1) {
      const isCorrect = answer === sample.honeypot_answer;
      db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind, is_correct) VALUES (?, ?, ?, 'honeypot', ?)").run(sampleId, userId, answer, isCorrect ? 1 : 0);
      applyScoreUpdate(userId, isCorrect);
      if (!isCorrect && user.tier === 'trusted') demoteTrustedUser(userId);
      const rewardAmount = getRewardAmount(userId, answeredCountBefore);
      const reward = isCorrect
        ? await rewardUserForSample(
            userId,
            user.wallet_address,
            sampleId,
            sample.company_id,
            rewardAmount,
            false,
            'unlocked'
          )
        : { status: 'none' as const, amount: 0, tx_signature: null };
      return NextResponse.json({ accepted: true, reward, user: getUserWithBalances(userId) });
    }

    if (sample.mode === 'single' && sample.status === 'approved') {
      const prevAssignments = db.prepare('SELECT * FROM assignments WHERE sample_id = ? ORDER BY id ASC').all(sampleId) as Array<{ id: number; user_id: number; answer: 'A' | 'B'; kind: string }>;
      if (prevAssignments.length === 1) {
        const first = prevAssignments[0];
        const matched = first.answer === answer;
        db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind, is_correct) VALUES (?, ?, ?, 'audit', ?)").run(sampleId, userId, answer, matched ? 1 : 0);
        if (matched) {
          db.prepare('UPDATE samples SET confidence = 1.0 WHERE id = ?').run(sampleId);
          db.prepare('UPDATE assignments SET is_correct = 1 WHERE id = ?').run(first.id);
          applyScoreUpdate(first.user_id, true);
          applyScoreUpdate(userId, true);
          const firstUser = getUserById(first.user_id);
          const auditEscrowUnlocked = firstUser?.tier === 'trusted';
          if (auditEscrowUnlocked) await unlockAuditHolds(first.user_id);
          const reward = await rewardUserForSample(
            userId,
            user.wallet_address,
            sampleId,
            sample.company_id,
            getRewardAmount(userId, answeredCountBefore)
          );
          return NextResponse.json({
            accepted: true,
            reward,
            user: getUserWithBalances(userId),
            audit_escrow_unlocked: auditEscrowUnlocked,
          });
        }
        db.prepare("UPDATE samples SET status = 'flagged', confidence = 0.5 WHERE id = ?").run(sampleId);
        db.prepare('UPDATE assignments SET is_correct = 0 WHERE id = ?').run(first.id);
        const firstUser = getUserById(first.user_id);
        applyScoreUpdate(first.user_id, false);
        if (firstUser?.tier === 'trusted') demoteTrustedUser(first.user_id);
        return NextResponse.json({
          accepted: true,
          reward: { status: 'pending', amount: 0, tx_signature: null },
          user: getUserWithBalances(userId),
        });
      }
      if (prevAssignments.length === 2) {
        db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind, is_correct) VALUES (?, ?, ?, 'arbitration', 1)").run(sampleId, userId, answer);
        const allThree = [...prevAssignments, { user_id: userId, answer }];
        const countA = allThree.filter((x) => x.answer === 'A').length;
        const majorityLabel: 'A' | 'B' = countA >= 2 ? 'A' : 'B';
        db.prepare('UPDATE samples SET final_label = ?, confidence = 0.67 WHERE id = ?').run(majorityLabel, sampleId);
        const originalContributor = prevAssignments[0];
        const originalUser = getUserById(originalContributor.user_id);
        for (const item of allThree) applyScoreUpdate(item.user_id, item.answer === majorityLabel);
        let auditEscrowUnlocked = false;
        if (originalUser?.tier === 'trusted') {
          if (originalContributor.answer === majorityLabel) {
            auditEscrowUnlocked = getUserById(originalContributor.user_id)?.tier === 'trusted';
            if (auditEscrowUnlocked) await unlockAuditHolds(originalContributor.user_id);
          } else {
            demoteTrustedUser(originalContributor.user_id);
          }
        }
        const reward = await rewardUserForSample(
          userId,
          user.wallet_address,
          sampleId,
          sample.company_id,
          getRewardAmount(userId, answeredCountBefore)
        );
        return NextResponse.json({
          accepted: true,
          reward,
          user: getUserWithBalances(userId),
          audit_escrow_unlocked: auditEscrowUnlocked,
        });
      }
    }

    if (sample.mode === 'single' || user.tier === 'trusted') {
      const isTrustedSolo = user.tier === 'trusted';
      const auditProb = Number(process.env.DEMO_AUDIT_PROB ?? 0.15);
      const needsAudit = isTrustedSolo && Math.random() < auditProb;
      db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind, is_correct) VALUES (?, ?, ?, 'normal', 1)").run(sampleId, userId, answer);
      db.prepare("UPDATE samples SET mode = 'single', status = 'approved', final_label = ?, confidence = ? WHERE id = ?").run(answer, needsAudit ? 0.85 : 1.0, sampleId);
      db.prepare('UPDATE users SET streak = streak + 1 WHERE id = ?').run(userId);
      const reward = await rewardUserForSample(
        userId,
        user.wallet_address,
        sampleId,
        sample.company_id,
        getRewardAmount(userId, answeredCountBefore),
        true,
        isTrustedSolo ? 'audit_hold' : 'unlocked'
      );
      const auditEscrowUnlocked = isTrustedSolo && !needsAudit
        ? await recordAccurateSoloTask(userId)
        : false;
      return NextResponse.json({
        accepted: true,
        reward,
        user: getUserWithBalances(userId),
        audit_escrow_unlocked: auditEscrowUnlocked,
      });
    }

    db.prepare("INSERT INTO assignments (sample_id, user_id, answer, kind) VALUES (?, ?, ?, 'normal')").run(sampleId, userId, answer);
    const tripleVotes = db.prepare("SELECT * FROM assignments WHERE sample_id = ? AND kind = 'normal'").all(sampleId) as Array<{ id: number; user_id: number; answer: 'A' | 'B' }>;
    if (tripleVotes.length < 3) {
      db.prepare('UPDATE users SET streak = streak + 1 WHERE id = ?').run(userId);
      return NextResponse.json({
        accepted: true,
        reward: { status: 'pending', amount: 0, tx_signature: null },
        user: getUserWithBalances(userId),
      });
    }

    const votesA = tripleVotes.filter((v) => v.answer === 'A');
    const votesB = tripleVotes.filter((v) => v.answer === 'B');
    const majorityVotes = votesA.length >= 2 ? votesA : votesB.length >= 2 ? votesB : [];
    if (majorityVotes.length >= 2) {
      const finalLabel: 'A' | 'B' = votesA.length >= 2 ? 'A' : 'B';
      const confidence = Number((majorityVotes.length / 3).toFixed(2));
      db.prepare("UPDATE samples SET mode = 'triple', status = 'approved', final_label = ?, confidence = ? WHERE id = ?").run(finalLabel, confidence, sampleId);
      let currentUserReward: { status: 'paid' | 'held' | 'none'; amount: number; tx_signature: string | null } = { status: 'none', amount: 0, tx_signature: null };
      for (const vote of tripleVotes) {
        const isMajority = vote.answer === finalLabel;
        db.prepare('UPDATE assignments SET is_correct = ? WHERE id = ?').run(isMajority ? 1 : 0, vote.id);
        if (isMajority) {
          db.prepare('UPDATE users SET streak = streak + 1 WHERE id = ?').run(vote.user_id);
          const voter = getUserById(vote.user_id);
          if (voter) {
            const rw = await rewardUserForSample(
              voter.id,
              voter.wallet_address,
              sampleId,
              sample.company_id,
              getRewardAmount(voter.id, voter.id === userId ? answeredCountBefore : undefined)
            );
            if (voter.id === userId) currentUserReward = rw;
          }
        } else {
          db.prepare('UPDATE users SET streak = 0 WHERE id = ?').run(vote.user_id);
        }
      }
      return NextResponse.json({ accepted: true, reward: currentUserReward, user: getUserWithBalances(userId) });
    }

    db.prepare("UPDATE samples SET status = 'flagged' WHERE id = ?").run(sampleId);
    return NextResponse.json({
      accepted: true,
      reward: { status: 'none', amount: 0, tx_signature: null },
      user: getUserWithBalances(userId),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Could not process the answer.' }, { status: 500 });
  }
}
