'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { User } from '@/types/delabel';
import {
  clearDelabelSession,
  getDelabelRole,
  SESSION_CHANGE_EVENT,
  saveContributorSession,
  saveEnterpriseSession,
} from '@/lib/session';
import type { DelabelRole } from '@/lib/session';

const SESSION_VERIFY_TIMEOUT_MS = 10_000;

function getSavedContributor(): User | null {
  const savedUser = localStorage.getItem('delabel_user');
  if (!savedUser) return null;

  try {
    const user = JSON.parse(savedUser) as Partial<User>;
    if (typeof user.id !== 'number' || typeof user.name !== 'string' || !user.name.trim()) {
      return null;
    }
    return user as User;
  } catch (err) {
    console.error('Could not read the saved contributor profile:', err);
    return null;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [wallet, setWallet] = useState('');
  const [companyApiKey, setCompanyApiKey] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionRole, setSessionRole] = useState<DelabelRole | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [loadingEnterprise, setLoadingEnterprise] = useState(false);
  const [enterpriseEntryError, setEnterpriseEntryError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const savedRole = localStorage.getItem('delabel_role');
    const savedUserId = localStorage.getItem('delabel_user_id') || localStorage.getItem('user_id');
    const savedCompanyId = localStorage.getItem('delabel_company_id');
    if (!savedRole && !savedUserId && !savedCompanyId) return;

    void Promise.resolve().then(async () => {
      if (savedRole === 'contributor') setCurrentUser(getSavedContributor());
      setCheckingSession(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), SESSION_VERIFY_TIMEOUT_MS);
      try {
        if (savedRole === 'contributor' && savedUserId && !savedCompanyId) {
          const userId = Number(savedUserId);
          if (!Number.isInteger(userId) || userId <= 0) {
            throw new Error('Invalid contributor session.');
          }
          const res = await api.getMe(userId, controller.signal);
          saveContributorSession(res.user);
          setCurrentUser(res.user);
          setSessionRole('contributor');
        } else if (savedRole === 'enterprise' && savedCompanyId && !savedUserId) {
          const companyId = Number(savedCompanyId);
          if (!Number.isInteger(companyId) || companyId <= 0) {
            throw new Error('Invalid enterprise session.');
          }
          await api.getCompanyResults(companyId, controller.signal);
          setSessionRole('enterprise');
        } else {
          throw new Error('Invalid saved session.');
        }
      } catch {
        clearDelabelSession();
        setCurrentUser(null);
        setSessionRole(null);
        setError('Saved session could not be verified. Please sign in again.');
      } finally {
        window.clearTimeout(timeoutId);
        setCheckingSession(false);
      }
    });
  }, []);

  useEffect(() => {
    const syncSession = () => {
      const role = getDelabelRole();
      setSessionRole(role);
      setCheckingSession(false);
      setCurrentUser(role === 'contributor' ? getSavedContributor() : null);
    };
    window.addEventListener(SESSION_CHANGE_EVENT, syncSession);
    return () => window.removeEventListener(SESSION_CHANGE_EVENT, syncSession);
  }, []);

  const signInContributor = async (displayName: string, walletAddress: string) => {
    const res = await api.login(displayName, walletAddress);
    saveContributorSession(res.user);
    window.location.assign('/work');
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
    setLoadingDemo(true);
    setDemoError('');
    setError('');
    try {
      const res = await api.loginDemo();
      saveContributorSession(res.user);
      window.location.assign('/work');
    } catch (err: unknown) {
      setDemoError(err instanceof Error ? err.message : 'Could not start the demo contributor.');
    } finally {
      setLoadingDemo(false);
      setLoading(false);
    }
  };

  const handleEnterpriseApiKey = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const apiKey = companyApiKey.trim();
    if (!apiKey) {
      setError('Enter your Enterprise API key.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.loginCompanyWithApiKey(apiKey);
      saveEnterpriseSession(res.company.id);
      setCompanyApiKey('');
      setSessionRole('enterprise');
      setCheckingSession(false);
      setCurrentUser(null);
      window.location.assign('/company');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open the enterprise workspace.');
    } finally {
      setLoading(false);
    }
  };

  const handleEnterpriseEntry = async () => {
    setLoading(true);
    setLoadingEnterprise(true);
    setEnterpriseEntryError('');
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
      saveEnterpriseSession(companyId);
      setSessionRole('enterprise');
      setCheckingSession(false);
      setCurrentUser(null);
      window.location.assign('/company');
    } catch (err: unknown) {
      setEnterpriseEntryError(err instanceof Error ? err.message : 'Could not open the enterprise sandbox.');
    } finally {
      setLoadingEnterprise(false);
      setLoading(false);
    }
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

      {sessionRole === 'contributor' && currentUser && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm sm:flex-row sm:items-center">
          <p className="text-emerald-900">
            Signed in as <strong>{currentUser.name}</strong>
            {' · '}{currentUser.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
          </p>
          <button onClick={() => router.push('/work')} className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800">
            Continue working
          </button>
        </div>
      )}

      {sessionRole === 'enterprise' && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm sm:flex-row sm:items-center">
          <p className="text-violet-900">Signed in to the Enterprise Sandbox.</p>
          <button onClick={() => router.push('/company')} className="rounded-lg bg-violet-700 px-3 py-2 font-semibold text-white hover:bg-violet-800">
            Continue to Enterprise Dashboard
          </button>
        </div>
      )}

      {checkingSession ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
          Checking your session…
        </div>
      ) : !sessionRole ? (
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
            <button type="button" onClick={handleDemoContributor} disabled={loading} className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50">
              {loadingDemo ? 'Creating demo account...' : '1-Click Demo Contributor'}
            </button>
            {demoError && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {demoError}
              </div>
            )}
          </section>

          <section className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-600">For AI teams</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Start as AI Enterprise</h2>
              <p className="mt-1 text-sm text-slate-500">Fund a labeling pool, publish a batch, and track consensus live.</p>
            </div>
            <form onSubmit={handleEnterpriseApiKey} className="mt-4 space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Enterprise API Key</span>
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="e.g. dl_live_saigonai_98a2"
                  value={companyApiKey}
                  onChange={(event) => setCompanyApiKey(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </label>
              <button type="submit" disabled={loading} className="w-full rounded-lg border border-violet-200 bg-violet-50 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
                Continue with API Key
              </button>
            </form>
            <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wide text-slate-400">
              <span aria-hidden="true" className="h-px flex-1 bg-slate-200" />
              <span>OR TRY DEMO SANDBOX</span>
              <span aria-hidden="true" className="h-px flex-1 bg-slate-200" />
            </div>
            <div className="my-6 rounded-xl border border-violet-100 bg-white p-4">
              <div className="text-sm font-bold text-slate-900">SaigonAI Labs</div>
              <div className="mt-1 text-xs text-slate-500">Demo escrow pool · 10.0 SOL</div>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-violet-800">
                <span className="rounded-full bg-violet-50 px-2.5 py-1">No setup required</span>
                <span className="rounded-full bg-violet-50 px-2.5 py-1">Live verification</span>
              </div>
            </div>
            <button type="button" onClick={handleEnterpriseEntry} disabled={loading} className="mt-auto w-full rounded-lg bg-violet-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50">
              {loadingEnterprise ? 'Opening Enterprise Sandbox...' : 'Enter Enterprise Sandbox'}
            </button>
            {enterpriseEntryError && (
              <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {enterpriseEntryError}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
    </div>
  );
}
