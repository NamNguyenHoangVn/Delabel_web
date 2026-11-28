import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { db } from './db';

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
  deductCompanyBalance = true
): Promise<{ status: 'paid' | 'none'; amount: number; tx_signature: string | null }> {
  if (deductCompanyBalance) {
    const company = db
      .prepare('SELECT balance FROM companies WHERE id = ?')
      .get(companyId) as { balance: number } | undefined;

    if (!company || company.balance < amountSol) {
      return { status: 'none', amount: 0, tx_signature: null };
    }

    db.prepare('UPDATE companies SET balance = ROUND(balance - ?, 6) WHERE id = ?').run(amountSol, companyId);
  }

  db.prepare('UPDATE users SET total_earned = ROUND(total_earned + ?, 6) WHERE id = ?').run(amountSol, userId);

  const insertRes = db
    .prepare('INSERT INTO payouts (user_id, sample_id, amount, tx_signature, status) VALUES (?, ?, ?, NULL, ?)')
    .run(userId, sampleId, amountSol, 'mock');
  const payoutId = Number(insertRes.lastInsertRowid);

  const result = await sendReward(walletAddress, amountSol);
  db.prepare('UPDATE payouts SET tx_signature = ?, status = ? WHERE id = ?').run(result.signature, result.status, payoutId);

  return {
    status: 'paid',
    amount: amountSol,
    tx_signature: result.signature,
  };
}
