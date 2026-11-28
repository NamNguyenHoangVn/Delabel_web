'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { AnswerResponse, Task, User } from '@/types/delabel';

export default function WorkPage() {
  const router = useRouter();
  const [userId] = useState<number | null>(() =>
    typeof window === 'undefined'
      ? null
      : (() => {
          const saved = localStorage.getItem('delabel_user_id');
          return saved ? Number(saved) : null;
        })()
  );
  const [user, setUser] = useState<User | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [phase, setPhase] = useState<'test' | 'work'>('work');
  const [remainingCount, setRemainingCount] = useState<number>();
  const [testProgress, setTestProgress] = useState<{ done: number; total: number }>();
  const [testResult, setTestResult] = useState<AnswerResponse['test_result'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'paid' | 'pending' | 'error'; text: string; tx?: string | null } | null>(null);

  const fetchNextTask = useCallback(async (uid: number) => {
    setLoading(true);
    try {
      const res = await api.getTask(uid);
      setTask(res.task);
      setPhase(res.phase);
      setTestProgress(res.test_progress);
      setRemainingCount(res.remaining_count);
      if (res.task === null) setToast(null);
    } catch (err: unknown) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not load the next task.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('delabel_user_id');
    if (!saved) {
      router.replace('/');
      return;
    }
    const uid = Number(saved);
    void Promise.resolve().then(() => fetchNextTask(uid));
  }, [router, fetchNextTask]);

  const handleAnswer = async (answer: 'A' | 'B') => {
    if (!userId || !task || submitting) return;
    setSubmitting(true);
    setToast(null);
    try {
      const res = await api.submitAnswer(userId, task.sample_id, answer);
      const currentUser = await api.getUser(userId);
      setUser(currentUser);
      localStorage.setItem('delabel_user', JSON.stringify(currentUser));
      window.dispatchEvent(new Event('delabel-user-updated'));
      if (res.test_result?.finished) {
        setTestResult(res.test_result);
        setSubmitting(false);
        return;
      }
      if (res.reward.status === 'paid') {
        setToast({ type: 'paid', text: `+${res.reward.amount} SOL`, tx: res.reward.tx_signature });
      } else if (res.reward.status === 'pending') {
        setToast({ type: 'pending', text: 'Waiting for 2/3 consensus' });
      }
      await fetchNextTask(userId);
    } catch (err: unknown) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not submit your answer.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetakeTest = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await api.resetTest(userId);
      setUser(res.user);
      localStorage.setItem('delabel_user', JSON.stringify(res.user));
      setTestResult(null);
      window.dispatchEvent(new Event('delabel-user-updated'));
      await fetchNextTask(userId);
    } catch (err: unknown) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not reset the test.' });
      setLoading(false);
    }
  };

  const continueAsNewbie = () => {
    setTestResult(null);
    if (userId) void fetchNextTask(userId);
  };

  if (testResult?.finished) {
    return (
      <div className="mx-auto max-w-xl space-y-5 py-8 text-center">
        <div className={`rounded-2xl border p-7 ${testResult.passed ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
          <div className="mb-2 text-4xl">{testResult.passed ? '🎉' : '📝'}</div>
          <h2 className="text-xl font-bold">{testResult.passed ? 'Trusted Verified unlocked' : 'Qualification not passed yet'}</h2>
          <p className="mt-2 text-sm">
            You scored <strong>{testResult.correct}/{testResult.total}</strong>. You need at least 18/20 to qualify.
          </p>
          <p className="mt-2 text-xs opacity-80">
            {testResult.passed
              ? 'You can now label tasks with instant single-approval rewards.'
              : 'Retake the qualification test any time, or continue earning as a Newbie.'}
          </p>
        </div>
        {testResult.passed ? (
          <button onClick={continueAsNewbie} className="w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Start earning SOL →
          </button>
        ) : (
          <div className="space-y-3">
            <button onClick={handleRetakeTest} className="w-full rounded-xl bg-amber-600 py-3.5 text-sm font-semibold text-white hover:bg-amber-700">
              Retake Qualification Test
            </button>
            <button onClick={continueAsNewbie} className="w-full rounded-xl bg-slate-800 py-3.5 text-sm font-semibold text-white hover:bg-slate-900">
              Continue as Newbie (3-Person Consensus)
            </button>
          </div>
        )}
      </div>
    );
  }

  const questionNumber = testProgress ? Math.min(testProgress.done + 1, testProgress.total) : 1;
  const modeBanner = phase === 'test'
    ? `Entry Qualification Test (Question ${questionNumber}/20) — Score 18/20+ to unlock Trusted Verified status & instant SOL payouts`
    : user?.tier === 'trusted'
      ? 'Trusted Verified Tier • Instant Single-Approval (0.001 SOL/task • 15% random audit)'
      : 'Newbie Tier • 3-Person Consensus (Earn 0.001 SOL when 2/3 labelers match)';

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-4">
      {user && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${user.tier === 'trusted' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
              {user.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
            </span>
            <span className="text-xs font-semibold text-slate-700">Score {Math.round(user.score * 100)}%</span>
            <span className="text-xs font-semibold text-orange-700">🔥 {user.streak}</span>
          </div>
          <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800">
            {user.total_earned.toFixed(3)} SOL
          </span>
        </div>
      )}

      <div className={`rounded-xl border px-4 py-3 text-sm font-semibold leading-6 ${phase === 'test' ? 'border-indigo-200 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-slate-50 text-slate-800'}`}>
        {modeBanner}
        {phase === 'test' && testProgress && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-200">
            <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${(testProgress.done / testProgress.total) * 100}%` }} />
          </div>
        )}
      </div>

      {phase === 'work' && task !== null && remainingCount !== undefined && (
        <div className="text-right text-xs font-semibold text-slate-500">
          {remainingCount} available tasks remaining
        </div>
      )}

      {toast && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${toast.type === 'paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : toast.type === 'pending' ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
          <span>{toast.text}</span>
          {toast.type === 'paid' && toast.tx && (
            <span className="flex items-center gap-3">
              {toast.tx.startsWith('mock_') ? (
                <span className="text-xs font-medium text-slate-600">Demo payout · not on-chain</span>
              ) : (
                <>
                  <span className="text-xs font-bold text-emerald-800">Verified On-Chain</span>
                  <a href={`https://explorer.solana.com/tx/${toast.tx}?cluster=devnet`} target="_blank" rel="noreferrer" className="underline">
                    View transaction ↗
                  </a>
                </>
              )}
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-500">Loading your next task…</div>
      ) : !task ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 py-16 text-center">
          <div className="text-3xl">📭</div>
          <p className="font-semibold text-slate-800">No tasks available right now</p>
          <p className="text-xs text-slate-500">Check back soon for a new labeling batch.</p>
        </div>
      ) : (
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <span className="mb-3 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Prompt #{task.sample_id}</span>
            <p className="text-lg font-semibold leading-8 text-slate-950 sm:text-xl">{task.text}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button disabled={submitting} onClick={() => handleAnswer('A')} className="min-h-28 rounded-2xl border-2 border-indigo-300 bg-indigo-50 p-5 text-left transition hover:border-indigo-600 hover:bg-indigo-100 disabled:opacity-50">
              <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 font-bold text-white">A</span>
              <span className="block text-sm font-semibold leading-6 text-slate-900">{task.option_a}</span>
            </button>
            <button disabled={submitting} onClick={() => handleAnswer('B')} className="min-h-28 rounded-2xl border-2 border-violet-300 bg-violet-50 p-5 text-left transition hover:border-violet-600 hover:bg-violet-100 disabled:opacity-50">
              <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-700 font-bold text-white">B</span>
              <span className="block text-sm font-semibold leading-6 text-slate-900">{task.option_b}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
