'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { User } from '@/types/delabel';
import { clearDelabelSession, getDelabelRole, SESSION_CHANGE_EVENT } from '@/lib/session';
import type { DelabelRole } from '@/lib/session';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<DelabelRole | null>(null);
  const isCompanyPage = pathname === '/company';
  const isContributorPage = pathname === '/work' || pathname === '/leaderboard' || pathname === '/wallet';

  const loadUser = useCallback(async () => {
    const savedId = localStorage.getItem('delabel_user_id');
    if (!savedId) {
      setUser(null);
      return;
    }
    try {
      const res = await api.getMe(Number(savedId));
      setUser(res.user);
      localStorage.setItem('delabel_user', JSON.stringify(res.user));
    } catch {
      clearDelabelSession();
      setUser(null);
      setRole(null);
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    const syncSession = () => {
      const currentRole = getDelabelRole();
      const userId = Number(localStorage.getItem('delabel_user_id'));
      const companyId = Number(localStorage.getItem('delabel_company_id'));
      const hasContributorSession = Number.isInteger(userId) && userId > 0;
      const hasEnterpriseSession = Number.isInteger(companyId) && companyId > 0;
      if (
        (currentRole === 'contributor' && !hasContributorSession) ||
        (currentRole === 'enterprise' && !hasEnterpriseSession)
      ) {
        clearDelabelSession();
        setRole(null);
        setUser(null);
        return;
      }
      setRole(currentRole);
      if (currentRole === 'contributor') {
        const snapshot = localStorage.getItem('delabel_user');
        if (snapshot) {
          try {
            setUser(JSON.parse(snapshot) as User);
          } catch (err) {
            console.error('Could not read the saved user profile:', err);
            setUser(null);
          }
        }
        void loadUser();
      } else {
        setUser(null);
      }
    };
    syncSession();
    window.addEventListener(SESSION_CHANGE_EVENT, syncSession);
    window.addEventListener('delabel-user-updated', syncSession);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener(SESSION_CHANGE_EVENT, syncSession);
      window.removeEventListener('delabel-user-updated', syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, [loadUser, pathname]);

  useEffect(() => {
    const currentRole = getDelabelRole();
    const userId = Number(localStorage.getItem('delabel_user_id'));
    const companyId = Number(localStorage.getItem('delabel_company_id'));
    const hasUserId = Number.isInteger(userId) && userId > 0;
    const hasCompanyId = Number.isInteger(companyId) && companyId > 0;
    if (isContributorPage && (currentRole !== 'contributor' || !hasUserId)) {
      router.replace('/');
    } else if (isCompanyPage && (currentRole !== 'enterprise' || !hasCompanyId)) {
      router.replace('/');
    }
  }, [isCompanyPage, isContributorPage, pathname, router]);

  const savedUserId = typeof window === 'undefined' ? null : localStorage.getItem('delabel_user_id');
  const savedCompanyId = typeof window === 'undefined' ? null : localStorage.getItem('delabel_company_id');
  const hasValidUserId = savedUserId !== null && Number.isInteger(Number(savedUserId)) && Number(savedUserId) > 0;
  const hasValidCompanyId = savedCompanyId !== null && Number.isInteger(Number(savedCompanyId)) && Number(savedCompanyId) > 0;
  const unlockedBalance = user?.unlocked_balance ?? 0;
  const heldBalance = user?.held_balance ?? 0;
  const hasRouteSession =
    (!isContributorPage || (role === 'contributor' && hasValidUserId)) &&
    (!isCompanyPage || (role === 'enterprise' && hasValidCompanyId));

  const signOut = () => {
    clearDelabelSession();
    setUser(null);
    setRole(null);
    router.replace('/');
  };

  if ((isContributorPage || isCompanyPage) && !hasRouteSession) return null;

  if (isCompanyPage || role === 'enterprise') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b bg-white px-6 py-3 flex items-center justify-between">
          <div className="font-bold text-lg text-indigo-600">
            DeLabel <span className="text-xs font-normal text-slate-500">Enterprise Portal</span>
          </div>
          {role === 'enterprise' && (
            <button type="button" onClick={signOut} className="text-sm font-semibold text-indigo-600 hover:underline">
              Sign Out
            </button>
          )}
        </header>
        <main className="max-w-5xl mx-auto flex-1 p-6">{children}</main>
        {role === 'enterprise' && (
          <nav className="fixed bottom-0 left-1/2 w-full max-w-5xl -translate-x-1/2 border-t border-slate-200 bg-white px-4 py-2">
            <Link href="/company" className={`block rounded-lg px-3 py-1.5 text-center text-sm font-medium ${isCompanyPage ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              Enterprise Dashboard
            </Link>
          </nav>
        )}
      </div>
    );
  }

  const navItems = [
    { href: '/work', label: 'Work' },
    { href: '/leaderboard', label: 'Leaderboard' },
    { href: '/wallet', label: 'Wallet' },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      <div className={`w-full ${pathname === '/' ? 'max-w-3xl' : 'max-w-md'} bg-white min-h-screen flex flex-col shadow-sm border-x border-slate-200`}>
        <header className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <Link href="/" className="font-extrabold text-lg tracking-tight text-indigo-600">
              DeLabel
              {process.env.NEXT_PUBLIC_MOCK === '1' && (
                <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">MOCK</span>
              )}
            </Link>
            {role === 'contributor' && user ? (
              <div className="flex flex-wrap items-center justify-end gap-2 text-[10px]">
                <span className="font-semibold text-slate-800">{user.name}</span>
                <span className={`px-2 py-0.5 rounded-full font-semibold ${user.tier === 'trusted' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                  {user.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
                </span>
                <span className="font-medium text-slate-700">Score {Math.round(user.score * 100)}%</span>
                <span className="text-orange-600 font-semibold">Streak 🔥{user.streak}</span>
                <span className="bg-indigo-50 text-indigo-700 font-semibold px-2 py-0.5 rounded">{unlockedBalance.toFixed(3)} SOL</span>
                {heldBalance > 0 && (
                  <span
                    title={`${heldBalance.toFixed(3)} SOL held in Audit Escrow`}
                    className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"
                  >
                    Audit Escrow {heldBalance.toFixed(3)} SOL
                  </span>
                )}
              </div>
            ) : !role ? (
              <span className="text-xs text-slate-400">Not signed in</span>
            ) : null}
            {role && (
              <button type="button" onClick={signOut} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Sign Out
              </button>
            )}
          </div>
        </header>
        <main className="flex-1 p-4 pb-24">{children}</main>
        {role === 'contributor' && (
          <nav className={`fixed bottom-0 left-1/2 w-full ${pathname === '/' ? 'max-w-3xl' : 'max-w-md'} -translate-x-1/2 bg-white border-t border-slate-200 px-2 py-2 flex items-center justify-around`}>
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
