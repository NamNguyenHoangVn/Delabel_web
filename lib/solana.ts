import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { db, getUserById } from './db';

const DEVNET_RPC = 'https://api.devnet.solana.com';

export async function sendReward(
  walletAddress: string,
  amountSol: number
): Promise<{ signature: string | null; status: 'paid' | 'failed' | 'mock' }> {
  const mode = process.env.PAYOUT_MODE || 'mock';

  if (mode !== 'devnet') {
    const fakeSig = `mock_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    return { signature: fakeSig, status: 'mock' };
  }

  try {
    const secretStr = process.env.TREASURY_SECRET;
    if (!secretStr) throw new Error('Missing TREASURY_SECRET environment variable.');

    const secretArray = Uint8Array.from(JSON.parse(secretStr));
    const treasury = await Keypair.fromSecretKey(secretArray);
    const toPubkey = new PublicKey(walletAddress);
    const connection = new Connection(DEVNET_RPC, 'confirmed');
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: treasury.publicKey,
        toPubkey,
        lamports: Math.round(amountSol * LAMPORTS_PER_SOL),
      })
    );
    const signature = await sendAndConfirmTransaction(connection, tx, [treasury], {
      commitment: 'confirmed',
    });
    return { signature, status: 'paid' };
  } catch (err) {
    console.error('[Solana payout error]:', err);
    return { signature: null, status: 'failed' };
  }
}

export async function rewardUserForSample(
  userId: number,
  walletAddress: string,
  sampleId: number,
  companyId: number,
  amountSol = 0.001,
  deductCompanyBalance = true,
  payoutStatus: 'audit_hold' | 'unlocked' = 'unlocked'
): Promise<{ status: 'paid' | 'held' | 'none'; amount: number; tx_signature: string | null }> {
  const payoutId = db.transaction(() => {
    if (deductCompanyBalance) {
      const company = db
        .prepare('SELECT balance, escrow_balance FROM companies WHERE id = ?')
        .get(companyId) as { balance: number; escrow_balance: number } | undefined;

      if (!company || company.balance < amountSol || company.escrow_balance < amountSol) {
        return null;
      }

      db.prepare(`
        UPDATE companies
        SET balance = ROUND(balance - ?, 6),
            escrow_balance = ROUND(escrow_balance - ?, 6)
        WHERE id = ?
      `).run(amountSol, amountSol, companyId);
    }

    db.prepare('UPDATE users SET total_earned = ROUND(total_earned + ?, 6) WHERE id = ?').run(amountSol, userId);
    const insertRes = db
      .prepare('INSERT INTO payouts (user_id, sample_id, amount, tx_signature, status) VALUES (?, ?, ?, NULL, ?)')
      .run(userId, sampleId, amountSol, payoutStatus);
    return Number(insertRes.lastInsertRowid);
  })();

  if (!payoutId) return { status: 'none', amount: 0, tx_signature: null };
  if (payoutStatus === 'audit_hold') {
    return { status: 'held', amount: amountSol, tx_signature: null };
  }

  const result = await sendReward(walletAddress, amountSol);
  db.prepare('UPDATE payouts SET tx_signature = ? WHERE id = ?').run(result.signature, payoutId);

  return {
    status: 'paid',
    amount: amountSol,
    tx_signature: result.signature,
  };
}

export async function unlockAuditHolds(userId: number): Promise<number> {
  const user = getUserById(userId);
  if (!user) throw new Error(`Cannot unlock audit escrow for missing user ${userId}.`);

  const holds = db.prepare(`
    SELECT id, amount
    FROM payouts
    WHERE user_id = ? AND status = 'audit_hold'
    ORDER BY id
  `).all(userId) as Array<{ id: number; amount: number }>;
  const total = Number(holds.reduce((sum, hold) => sum + hold.amount, 0).toFixed(6));

  db.transaction(() => {
    db.prepare("UPDATE payouts SET status = 'unlocked' WHERE user_id = ? AND status = 'audit_hold'").run(userId);
    db.prepare('UPDATE users SET solo_streak = 0 WHERE id = ?').run(userId);
  })();

  for (const hold of holds) {
    const result = await sendReward(user.wallet_address, hold.amount);
    db.prepare('UPDATE payouts SET tx_signature = ? WHERE id = ?').run(result.signature, hold.id);
  }

  return total;
}

export function slashAuditHolds(userId: number): number {
  const holds = db.prepare(`
    SELECT p.amount, s.company_id
    FROM payouts AS p
    LEFT JOIN samples AS s ON s.id = p.sample_id
    WHERE p.user_id = ? AND p.status = 'audit_hold'
  `).all(userId) as Array<{ amount: number; company_id: number | null }>;
  const refunds = new Map<number, number>();
  for (const hold of holds) {
    if (hold.company_id === null) continue;
    refunds.set(hold.company_id, (refunds.get(hold.company_id) ?? 0) + hold.amount);
  }
  const total = Number(holds.reduce((sum, hold) => sum + hold.amount, 0).toFixed(6));

  db.transaction(() => {
    db.prepare("UPDATE payouts SET status = 'slashed' WHERE user_id = ? AND status = 'audit_hold'").run(userId);
    for (const [companyId, amount] of refunds) {
      const refund = Number(amount.toFixed(6));
      db.prepare(`
        UPDATE companies
        SET balance = ROUND(balance + ?, 6),
            escrow_balance = ROUND(escrow_balance + ?, 6)
        WHERE id = ?
      `).run(refund, refund, companyId);
    }
    db.prepare(`
      UPDATE users
      SET total_earned = ROUND(MAX(0, total_earned - ?), 6),
          tier = 'newbie',
          streak = 0,
          solo_streak = 0,
          test_passed_at = NULL
      WHERE id = ?
    `).run(total, userId);
  })();

  return total;
}
