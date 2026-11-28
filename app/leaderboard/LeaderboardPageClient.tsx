'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { LeaderboardRow } from '@/types/delabel';

type ContributorFilter = 'all' | 'trusted';

export default function LeaderboardPageClient() {
  const router = useRouter();
  const [users, setUsers] = useState<LeaderboardRow[]>([]);
  const [filter, setFilter] = useState<ContributorFilter>('all');
  const [visibleCount, setVisibleCount] = useState(15);
  const [currentUserId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = localStorage.getItem('user_id') || localStorage.getItem('delabel_user_id');
    const userId = saved ? Number(saved) : null;
    return userId && Number.isInteger(userId) && userId > 0 ? userId : null;
  });
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await api.getLeaderboard();
      setUsers(res.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('user_id') || localStorage.getItem('delabel_user_id');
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
    void Promise.resolve().then(() => {
      setAuthorized(true);
      void loadData();
    });
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, [loadData, router]);

  const currentUser = users.find((user) => user.user_id === currentUserId);
  const filteredUsers = filter === 'trusted'
    ? users.filter((user) => user.tier === 'trusted')
    : users;
  const visibleUsers = filteredUsers.slice(0, visibleCount);

  if (!authorized) return null;

  const renderRankBadge = (rank: number) => {
    if (rank === 1) return <span className="text-lg">🥇</span>;
    if (rank === 2) return <span className="text-lg">🥈</span>;
    if (rank === 3) return <span className="text-lg">🥉</span>;
    return <span className="text-xs font-bold text-slate-500">#{rank}</span>;
  };

  const renderRow = (row: LeaderboardRow) => {
    const isMe = row.user_id === currentUserId;
    const tierLabel = row.tier === 'trusted' ? 'Trusted Verified' : 'Newbie';

    if (row.rank >= 4) {
      return (
        <div
          key={row.user_id}
          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
            isMe ? 'border-indigo-300 bg-indigo-50/80 ring-1 ring-indigo-300' : 'border-slate-200 bg-white'
          }`}
        >
          <span className="w-7 shrink-0 text-center font-bold text-slate-500">#{row.rank}</span>
          <span className="min-w-0 flex-1 truncate font-semibold text-slate-900">{row.name}</span>
          {isMe && <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] text-white">You</span>}
          <span className="hidden shrink-0 text-[10px] font-semibold text-emerald-700 sm:inline">{tierLabel}</span>
          <span className="shrink-0 text-slate-600">{Math.round(row.score * 100)}%</span>
          <span className="shrink-0 text-slate-500">{row.answered_count} tasks</span>
        </div>
      );
    }

    return (
      <div
        key={row.user_id}
        className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
          isMe ? 'border-indigo-300 bg-indigo-50/80 ring-1 ring-indigo-300' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-7 shrink-0 text-center">{renderRankBadge(row.rank)}</div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-slate-900">{row.display}</span>
              {isMe && <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] text-white">You</span>}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
              <span className={`font-semibold uppercase ${row.tier === 'trusted' ? 'text-emerald-600' : 'text-slate-500'}`}>
                {tierLabel}
              </span>
              <span>• Score {Math.round(row.score * 100)}%</span>
              <span>• {row.answered_count} tasks</span>
            </div>
          </div>
        </div>
        <div className="ml-2 shrink-0 text-right">
          <div className="text-xs font-bold text-indigo-700">{row.total_earned.toFixed(3)} SOL</div>
          <div className="text-[11px] font-medium text-orange-600">🔥 {row.streak}</div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-3 text-sm font-bold text-amber-900 shadow-sm">
        🏆 Top 3 contributors automatically earn 1.5× (0.0015 SOL per task)
      </div>

      <section className="rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-3 shadow-sm">
        <div className="text-xs font-bold uppercase tracking-wide text-indigo-700">Your Rank</div>
        {currentUser ? (
          <p className="mt-1 text-sm font-semibold text-slate-900">
            #{currentUser.rank} • {currentUser.name} • {currentUser.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'} • Score {Math.round(currentUser.score * 100)}% • {currentUser.answered_count} tasks
          </p>
        ) : (
          <p className="mt-1 text-sm text-slate-600">
            {loading ? 'Finding your rank…' : 'Your account is not in the returned top 100 yet.'}
          </p>
        )}
      </section>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Leaderboard</h1>
          <p className="text-xs text-slate-500">Ranked by reputation and completed tasks</p>
        </div>
        <span className="rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-400">Refreshes every 10s</span>
      </div>

      <div className="flex gap-2" role="group" aria-label="Filter contributors">
        <button
          type="button"
          aria-pressed={filter === 'all'}
          onClick={() => {
            setFilter('all');
            setVisibleCount(15);
          }}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
            filter === 'all' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          All Contributors
        </button>
        <button
          type="button"
          aria-pressed={filter === 'trusted'}
          onClick={() => {
            setFilter('trusted');
            setVisibleCount(15);
          }}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
            filter === 'trusted' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          Trusted Verified
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : users.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-400">No leaderboard data yet.</div>
      ) : filteredUsers.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-400">No trusted contributors yet.</div>
      ) : (
        <div className="space-y-2">
          {visibleUsers.map(renderRow)}
          {visibleUsers.length < filteredUsers.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + 20)}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              Show More (+20)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
