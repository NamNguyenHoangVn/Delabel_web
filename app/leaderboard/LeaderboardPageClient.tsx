'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { LeaderboardRow } from '@/types/delabel';

export default function LeaderboardPageClient() {
  const router = useRouter();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [currentUserId] = useState<number | null>(() =>
    typeof window === 'undefined'
      ? null
      : (() => {
          const saved = localStorage.getItem('delabel_user_id');
          return saved ? Number(saved) : null;
        })()
  );
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await api.getLeaderboard();
      setRows(res.rows);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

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
    void Promise.resolve().then(() => {
      setAuthorized(true);
      void loadData();
    });
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, [loadData, router]);

  if (!authorized) return null;

  const renderRankBadge = (rank: number) => {
    if (rank === 1) return <span className="text-lg">🥇</span>;
    if (rank === 2) return <span className="text-lg">🥈</span>;
    if (rank === 3) return <span className="text-lg">🥉</span>;
    return <span className="text-xs font-bold text-slate-500">#{rank}</span>;
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-3 text-sm font-bold text-amber-900 shadow-sm">
        🏆 Top 3 contributors automatically earn 1.5× (0.0015 SOL per task)
      </div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Leaderboard</h1>
          <p className="text-xs text-slate-500">Ranked by reputation and completed tasks</p>
        </div>
        <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-1 rounded">Refreshes every 10s</span>
      </div>
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-12 text-sm text-slate-400">No leaderboard data yet.</div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const isMe = row.user_id === currentUserId;
            return (
              <div key={row.user_id} className={`p-3.5 rounded-xl border flex items-center justify-between transition ${isMe ? 'bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-300' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 text-center shrink-0">{renderRankBadge(row.rank)}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-slate-900 truncate">{row.display}</span>
                      {isMe && <span className="text-[10px] bg-indigo-600 text-white px-1.5 py-0.2 rounded">You</span>}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                      <span className={`uppercase font-semibold ${row.tier === 'trusted' ? 'text-emerald-600' : 'text-slate-500'}`}>{row.tier}</span>
                      <span>• Score {Math.round(row.score * 100)}%</span>
                      <span>• {row.answered_count} tasks</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-xs font-bold text-indigo-700">{row.total_earned.toFixed(3)} SOL</div>
                  <div className="text-[11px] text-orange-600 font-medium">🔥 {row.streak}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
