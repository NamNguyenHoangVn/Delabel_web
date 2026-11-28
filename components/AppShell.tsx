'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { User } from '@/types/delabel';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const isCompanyPage = pathname?.startsWith('/company');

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
      localStorage.removeItem('delabel_user_id');
      localStorage.removeItem('delabel_user');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadUser);
    const handleUpdate = () => {
      const snapshot = localStorage.getItem('delabel_user');
      if (snapshot) {
        try {
          setUser(JSON.parse(snapshot) as User);
          return;
        } catch (err) {
          console.error('Could not read the saved user profile:', err);
        }
      }
      void loadUser();
    };
    window.addEventListener('delabel-user-updated', handleUpdate);
    return () => window.removeEventListener('delabel-user-updated', handleUpdate);
  }, [loadUser, pathname]);

  if (isCompanyPage) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b bg-white px-6 py-3 flex items-center justify-between">
          <div className="font-bold text-lg text-indigo-600">
            DeLabel <span className="text-xs font-normal text-slate-500">Enterprise Portal</span>
          </div>
          <Link href="/" className="text-sm font-semibold text-indigo-600 hover:underline">
            Switch Role
          </Link>
        </header>
        <main className="max-w-5xl mx-auto p-6">{children}</main>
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
            {user ? (
              <div className="flex flex-wrap items-center justify-end gap-2 text-[10px]">
                <span className={`px-2 py-0.5 rounded-full font-semibold ${user.tier === 'trusted' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                  {user.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
                </span>
                <span className="font-medium text-slate-700">Score {Math.round(user.score * 100)}%</span>
                <span className="text-orange-600 font-semibold">Streak 🔥{user.streak}</span>
                <span className="bg-indigo-50 text-indigo-700 font-semibold px-2 py-0.5 rounded">{user.total_earned.toFixed(3)} SOL</span>
              </div>
            ) : (
              <span className="text-xs text-slate-400">Not signed in</span>
            )}
            <Link href="/company" className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Switch Role
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 pb-24">{children}</main>
        <nav className={`fixed bottom-0 left-1/2 w-full ${pathname === '/' ? 'max-w-3xl' : 'max-w-md'} -translate-x-1/2 bg-white border-t border-slate-200 px-2 py-2 flex items-center justify-around`}>
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                {item.label}
              </Link>
            );
          })}
          <Link href="/company" className="text-xs text-slate-400 hover:text-indigo-600 underline px-2">Enterprise</Link>
        </nav>
      </div>
    </div>
  );
}
