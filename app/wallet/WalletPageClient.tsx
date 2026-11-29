'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { TaskHistoryEntry, User } from '@/types/delabel';

function historyStatusClass(status: TaskHistoryEntry['payout_status']): string {
  switch (status) {
    case 'Unlocked':
      return 'bg-emerald-100 text-emerald-800';
    case 'Audit Hold':
      return 'bg-amber-100 text-amber-900';
    case 'Slashed':
      return 'bg-rose-100 text-rose-800';
    case 'Pending Consensus':
      return 'bg-sky-100 text-sky-800';
  }
}

export default function WalletPageClient() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<TaskHistoryEntry[]>([]);
  const [amount, setAmount] = useState('0.005');
  const [voucherCode, setVoucherCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [walletCopied, setWalletCopied] = useState(false);
  const [walletCopyError, setWalletCopyError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadUser = useCallback(async (uid: number) => {
    try {
      const res = await api.getUser(uid);
      setUser(res.user);
      setHistory(res.history);
    } catch {
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    const saved = localStorage.getItem('delabel_user_id');
    const userId = Number(saved);
    if (
      localStorage.getItem('delabel_role') !== 'contributor' ||
      !saved ||
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      router.replace('/');
      return;
    }
    void Promise.resolve().then(() => loadUser(userId));
  }, [loadUser, router]);

  if (!user) return <div className="py-12 text-center text-sm text-slate-400">Loading wallet…</div>;

  const available = Math.max(
    0,
    Number((user.unlocked_balance ?? user.total_earned - user.redeemed).toFixed(4))
  );
  const heldBalance = Math.max(0, Number((user.held_balance ?? 0).toFixed(4)));
  const reputation = Math.round(user.score * 100);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVoucherCode('');
    setCopied(false);
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Enter a valid SOL amount.');
      return;
    }
    if (numAmount > available) {
      setError('The requested amount exceeds your available balance.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.redeem(user.id, numAmount);
      setVoucherCode(res.voucher_code);
      setUser(res.user);
      localStorage.setItem('delabel_user', JSON.stringify(res.user));
      window.dispatchEvent(new Event('delabel-user-updated'));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not redeem your voucher.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(voucherCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyWallet = async () => {
    setWalletCopyError('');
    try {
      await navigator.clipboard.writeText(user.wallet_address);
      setWalletCopied(true);
      window.setTimeout(() => setWalletCopied(false), 2000);
    } catch {
      setWalletCopyError('Could not copy the address. Please copy it manually.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pt-6">
      <div className="grid grid-cols-1 gap-3">
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm">
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wider opacity-80">Available to Withdraw</div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/20 pt-3 text-xs opacity-90">
              <span>Total Earned: {user.total_earned.toFixed(4)} SOL</span>
              <span>Redeemed: {user.redeemed.toFixed(4)} SOL</span>
            </div>
          </div>
          <div className="shrink-0 whitespace-nowrap text-2xl font-bold">{available.toFixed(4)} SOL</div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950 shadow-sm">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-800">Audit Escrow Hold</div>
            <p className="mt-2 text-xs leading-relaxed text-amber-900">
              Unlocks automatically every 3 clean solo tasks. Slashed if audit/honeypot fails.
            </p>
          </div>
          <div className="shrink-0 whitespace-nowrap text-2xl font-bold">{heldBalance.toFixed(4)} SOL</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <div className="pr-4">
              <p className="text-2xl font-bold text-slate-900">{user.answered_count}</p>
              <p className="text-xs text-slate-500">Completed Tasks</p>
            </div>
            <div className="min-w-0 pl-4">
              <p className="text-2xl font-bold text-slate-900">{reputation}%</p>
              <p className="text-xs text-slate-500">Reputation Score</p>
              <span className={`mt-2 inline-flex max-w-full rounded-full px-2 py-1 text-[10px] font-semibold ${user.tier === 'trusted' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                {user.tier === 'trusted' ? 'Trusted • Safe ≥85%' : 'Newbie • ≥90% for Trusted'}
              </span>
            </div>
          </div>
        </div>
      </div>
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Task &amp; Earnings History</h2>
          <p className="mt-1 text-xs text-slate-500">Your 20 most recent labeling tasks and payout statuses.</p>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {history.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No task history yet.</p>
          ) : (
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Prompt</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Chosen Option</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Reward</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="max-w-[16rem] px-4 py-3">
                      <p className="line-clamp-2 font-medium text-slate-800">{item.prompt_text}</p>
                      <time className="mt-1 block text-[10px] text-slate-400" dateTime={item.created_at}>
                        {item.created_at}
                      </time>
                    </td>
                    <td className="px-4 py-3 text-slate-700">Option {item.chosen_label}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                      {item.amount_sol > 0 ? `${item.amount_sol.toFixed(4)} SOL` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${historyStatusClass(item.payout_status)}`}>
                        {item.payout_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
        <div className="text-xs text-slate-500">Reward wallet (Solana Devnet)</div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 break-all font-mono text-xs leading-relaxed text-slate-800">{user.wallet_address}</div>
          <button
            type="button"
            onClick={() => void handleCopyWallet()}
            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
          >
            {walletCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
        {walletCopyError && <p role="alert" className="text-xs text-rose-700">{walletCopyError}</p>}
      </div>
      <form onSubmit={handleRedeem} className="p-4 rounded-2xl border border-slate-200 space-y-4">
        <div>
          <h2 className="font-bold text-base text-slate-900">Redeem AI Credits</h2>
          <p className="text-xs text-slate-500">Convert your SOL rewards into AI model credits.</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
          {['0.002', '0.005', '0.01'].map((preset) => (
            <button key={preset} type="button" onClick={() => setAmount(preset)} className={`w-full py-2 rounded-lg text-xs sm:text-sm font-semibold border ${amount === preset ? 'bg-indigo-50 border-indigo-600 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}>
              {preset} SOL
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Or enter a custom SOL amount</label>
          <input type="number" step="0.001" min="0.001" max={available} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        {error && <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg">{error}</div>}
        <button type="submit" disabled={loading || available <= 0} className="w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50">
          {loading ? 'Processing…' : 'Redeem AI Credits'}
        </button>
      </form>
      {voucherCode && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
          <div className="text-xs font-semibold text-emerald-800">🎉 Redemption successful! Your AI Credits code:</div>
          <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-emerald-200">
            <span className="font-mono font-bold text-sm text-slate-900">{voucherCode}</span>
            <button onClick={handleCopy} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
