'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { User } from '@/types/delabel';

function createBase58PublicKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let value = BigInt(0);
  for (const byte of bytes) value = (value << BigInt(8)) | BigInt(byte);

  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const base = BigInt(58);
  let encoded = '';
  while (value > BigInt(0)) {
    const remainder = Number(value % base);
    encoded = alphabet[remainder] + encoded;
    value /= base;
  }
  let leadingZeroes = 0;
  while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0) leadingZeroes++;
  return '1'.repeat(leadingZeroes) + encoded;
}

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [wallet, setWallet] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const savedId = localStorage.getItem('delabel_user_id');
    if (savedId) {
      api.getMe(Number(savedId))
        .then((res) => setCurrentUser(res.user))
        .catch(() => localStorage.removeItem('delabel_user_id'));
    }
  }, []);

  const signInContributor = async (displayName: string, walletAddress: string) => {
    const res = await api.login(displayName, walletAddress);
    localStorage.setItem('delabel_user_id', String(res.user.id));
    localStorage.setItem('delabel_user', JSON.stringify(res.user));
    window.dispatchEvent(new Event('delabel-user-updated'));
    router.push('/work');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanWallet = wallet.trim();
    if (!cleanName || !cleanWallet) {
      setError('Enter your display name and Solana wallet address.');
      return;
    }
    if (cleanWallet.length < 32 || cleanWallet.length > 44) {
      setError('Solana addresses must be 32–44 characters long.');
      return;
    }
    setLoading(true);
    try {
      await signInContributor(cleanName, cleanWallet);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoContributor = async () => {
    setLoading(true);
    setError('');
    try {
      const demoName = `Alex_${Math.floor(100 + Math.random() * 900)}`;
      const publicKey = createBase58PublicKey();
      await signInContributor(demoName, publicKey);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not start the demo contributor.');
    } finally {
      setLoading(false);
    }
  };

  const handleEnterpriseEntry = async () => {
    setLoading(true);
    setError('');
    try {
      let companyId = Number(localStorage.getItem('delabel_company_id')) || 1;
      try {
        await api.getCompanyResults(companyId);
      } catch {
        const created = await api.createCompany('SaigonAI Labs');
        companyId = created.company.id;
        localStorage.setItem('delabel_company_id', String(companyId));
        await api.fundCompany(companyId, 10);
      }
      localStorage.setItem('delabel_company_id', String(companyId));
      router.push('/company');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open the enterprise sandbox.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('delabel_user_id');
    localStorage.removeItem('delabel_user');
    setCurrentUser(null);
    window.dispatchEvent(new Event('delabel-user-updated'));
  };

  return (
    <div className="space-y-7 py-6">
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Human insight. Better AI.</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Teach AI to understand Vietnam.</h1>
        <p className="text-sm leading-6 text-slate-600 sm:text-base">
          A human-powered data labeling network with adaptive consensus and transparent Solana rewards.
        </p>
      </div>

      {currentUser && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm sm:flex-row sm:items-center">
          <p className="text-emerald-900">
            Signed in as <strong>{currentUser.name}</strong> · {currentUser.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
          </p>
          <div className="flex gap-2">
            <button onClick={() => router.push('/work')} className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800">
              Continue working
            </button>
            <button onClick={handleLogout} className="rounded-lg border border-emerald-300 bg-white px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-100">
              Sign out
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">For contributors</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Start as Contributor</h2>
            <p className="mt-1 text-sm text-slate-500">Label Vietnamese content, build your reputation, and earn SOL.</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Display name</span>
              <input type="text" placeholder="e.g. Alex Nguyen" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Solana wallet (Devnet)</span>
              <input type="text" placeholder="Paste a Phantom or Solflare address" value={wallet} onChange={(e) => setWallet(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </label>
            <button type="submit" disabled={loading} className="w-full rounded-lg border border-indigo-200 bg-indigo-50 py-2.5 text-sm font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50">
              Continue with my wallet
            </button>
          </form>
          <div className="relative py-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
            <span className="bg-white px-2">or try instantly</span>
          </div>
          <button onClick={handleDemoContributor} disabled={loading} className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50">
            1-Click Demo Contributor
          </button>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-600">For AI teams</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Start as AI Enterprise</h2>
            <p className="mt-1 text-sm text-slate-500">Fund a labeling pool, publish a batch, and track consensus live.</p>
          </div>
          <div className="my-6 rounded-xl border border-violet-100 bg-white p-4">
            <div className="text-sm font-bold text-slate-900">SaigonAI Labs</div>
            <div className="mt-1 text-xs text-slate-500">Demo escrow pool · 10.0 SOL</div>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-violet-800">
              <span className="rounded-full bg-violet-50 px-2.5 py-1">No setup required</span>
              <span className="rounded-full bg-violet-50 px-2.5 py-1">Live verification</span>
            </div>
          </div>
          <button onClick={handleEnterpriseEntry} disabled={loading} className="mt-auto w-full rounded-lg bg-violet-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50">
            Enter Enterprise Sandbox
          </button>
        </section>
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
    </div>
  );
}
