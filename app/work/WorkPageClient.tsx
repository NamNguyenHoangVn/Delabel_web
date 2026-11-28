'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { AnswerResponse, Task, User } from '@/types/delabel';

type WorkToast = {
  type: 'paid' | 'held' | 'pending' | 'info' | 'error';
  text: string;
  tx?: string | null;
};

function formatSol(amount: number): string {
  return Number(amount.toFixed(6)).toString();
}

export default function WorkPageClient() {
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
  const [queuedTask, setQueuedTask] = useState<Task | null>(null);
  const [prefetchedForSampleId, setPrefetchedForSampleId] = useState<number | null>(null);
  const [availableTask, setAvailableTask] = useState<Task | null>(null);
  const [availableTaskCount, setAvailableTaskCount] = useState(0);
  const [phase, setPhase] = useState<'test' | 'work'>('work');
  const [remainingCount, setRemainingCount] = useState<number>();
  const [testProgress, setTestProgress] = useState<{ done: number; total: number }>();
  const [testResult, setTestResult] = useState<AnswerResponse['test_result'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [taskTransitioning, setTaskTransitioning] = useState(false);
  const [toast, setToast] = useState<WorkToast | null>(null);
  const [showReputationInfo, setShowReputationInfo] = useState(false);
  const pollInFlight = useRef(false);
  const pendingSampleIds = useRef(new Set<number>());
  const toastTimer = useRef<number | null>(null);

  const clearToast = useCallback(() => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback((nextToast: WorkToast) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(nextToast);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, nextToast.type === 'error' ? 3500 : 2200);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    if (!showReputationInfo) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowReputationInfo(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showReputationInfo]);

  const fetchNextTask = useCallback(async (uid: number) => {
    setLoading(true);
    setQueuedTask(null);
    setPrefetchedForSampleId(null);
    try {
      const res = await api.getTask(uid);
      setTask(res.task);
      setPhase(res.phase);
      setTestProgress(res.test_progress);
      setRemainingCount(res.remaining_count ?? res.remaining);
      setAvailableTask(null);
      setAvailableTaskCount(0);
      if (res.task === null) clearToast();
    } catch (err: unknown) {
      showToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not load the next task.' });
    } finally {
      setLoading(false);
    }
  }, [clearToast, showToast]);

  useEffect(() => {
    const saved = localStorage.getItem('delabel_user_id');
    const role = localStorage.getItem('delabel_role');
    const parsedId = Number(saved);
    if (role !== 'contributor' || !saved || !Number.isInteger(parsedId) || parsedId <= 0) {
      router.replace('/');
      return;
    }
    void Promise.resolve().then(() => fetchNextTask(parsedId));
  }, [router, fetchNextTask]);

  const checkForAvailableTask = useCallback(async () => {
    if (!userId || pollInFlight.current) return;
    pollInFlight.current = true;
    try {
      const res = await api.getTask(userId);
      if (res.phase === 'work' && res.task) {
        setAvailableTask(res.task);
        setAvailableTaskCount(Math.max(1, res.remaining_count ?? res.remaining ?? 1));
      }
    } catch (err) {
      console.error('Background task availability check failed:', err);
    } finally {
      pollInFlight.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (phase !== 'work' || loading || task || testResult || availableTask) return;

    const timer = window.setInterval(() => {
      void checkForAvailableTask();
    }, 3000);
    window.addEventListener('focus', checkForAvailableTask);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkForAvailableTask);
    };
  }, [phase, loading, task, testResult, availableTask, checkForAvailableTask]);

  useEffect(() => {
    const currentSampleId = task?.sample_id;
    if (phase !== 'work' || loading || !userId || !currentSampleId || testResult) return;

    let active = true;
    const excludedIds = [...new Set([currentSampleId, ...pendingSampleIds.current])];
    void api.getTask(userId, excludedIds).then((res) => {
      if (!active) return;
      const nextTask = res.phase === 'work' && res.task?.sample_id !== currentSampleId
        ? res.task
        : null;
      setQueuedTask(nextTask);
      setPrefetchedForSampleId(currentSampleId);
    }).catch((err: unknown) => {
      console.error('Could not pre-load the next task:', err);
      if (!active) return;
      setQueuedTask(null);
      setPrefetchedForSampleId(currentSampleId);
    });

    return () => {
      active = false;
    };
  }, [phase, loading, task?.sample_id, testResult, userId]);

  const handleAnswer = async (answer: 'A' | 'B') => {
    if (!userId || !task || submitting) return;
    const answeredPhase = phase;
    const answeredTask = task;
    const queuedTaskForAdvance = answeredPhase === 'work' &&
      prefetchedForSampleId === answeredTask.sample_id
      ? queuedTask
      : null;
    const previousRemainingCount = remainingCount;
    const countsAsOpenTask = answeredTask.kind === 'solo' ||
      answeredTask.kind === 'consensus' ||
      answeredTask.kind === undefined;

    setSubmitting(true);
    clearToast();
    if (answeredPhase === 'work') {
      pendingSampleIds.current.add(answeredTask.sample_id);
      if (queuedTaskForAdvance) {
        setTaskTransitioning(true);
        setTask(queuedTaskForAdvance);
        setQueuedTask(null);
        setPrefetchedForSampleId(null);
        if (countsAsOpenTask) {
          setRemainingCount((count) => count === undefined ? undefined : Math.max(0, count - 1));
        }
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => setTaskTransitioning(false));
        });
      }

      if (user?.tier === 'trusted' && (answeredTask.kind === 'solo' || answeredTask.kind === undefined)) {
        const nextStep = (user.streak % 3) + 1;
        showToast(nextStep === 3
          ? { type: 'paid', text: '🎉 Unlocked +0.003 SOL to Available Balance!' }
          : { type: 'held', text: '+0.001 SOL → Audit Escrow' });
      } else if (user?.tier === 'newbie') {
        showToast({ type: 'pending', text: 'Submitted to 3-Person Consensus' });
      }
    }

    try {
      const res = await api.submitAnswer(userId, answeredTask.sample_id, answer);
      pendingSampleIds.current.delete(answeredTask.sample_id);

      // The answer endpoint commits the assignment and returns the persisted user row.
      setUser(res.user);
      localStorage.setItem('delabel_user', JSON.stringify(res.user));
      window.dispatchEvent(new Event('delabel-user-updated'));

      if (res.test_result?.finished) {
        setTestResult(res.test_result);
        return;
      }

      if (answeredPhase === 'work') {
        let feedback: WorkToast;
        if (res.reward.status === 'held' && res.audit_escrow_unlocked) {
          const unlockedAmount = Math.max(
            0,
            (res.user.unlocked_balance ?? 0) - (user?.unlocked_balance ?? 0)
          );
          feedback = unlockedAmount > 0
            ? { type: 'paid', text: `🎉 Unlocked +${formatSol(unlockedAmount)} SOL to Available Balance!` }
            : { type: 'info', text: 'Audit Escrow batch checked; no held SOL was available to unlock.' };
        } else if (res.reward.status === 'held') {
          feedback = {
            type: 'held',
            text: `+${formatSol(res.reward.amount)} SOL → Audit Escrow`,
          };
        } else if (res.reward.status === 'paid') {
          const isOnChain = Boolean(res.reward.tx_signature && !res.reward.tx_signature.startsWith('mock_'));
          feedback = {
            type: 'paid',
            text: `+${formatSol(res.reward.amount)} SOL${isOnChain ? ' • Verified On-Chain' : ''}`,
            tx: res.reward.tx_signature,
          };
        } else if (res.reward.status === 'pending') {
          feedback = {
            type: 'pending',
            text: res.user.tier === 'newbie'
              ? 'Submitted to 3-Person Consensus'
              : 'Submitted for Trusted Review',
          };
        } else {
          feedback = { type: 'info', text: 'Answer recorded. No payout was issued for this response.' };
        }

        if (!queuedTaskForAdvance) await fetchNextTask(userId);
        showToast(feedback);
      } else {
        await fetchNextTask(userId);
      }
    } catch (err: unknown) {
      pendingSampleIds.current.delete(answeredTask.sample_id);
      if (queuedTaskForAdvance) {
        setTaskTransitioning(true);
        setTask(answeredTask);
        setQueuedTask(null);
        setPrefetchedForSampleId(null);
        setRemainingCount(previousRemainingCount);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => setTaskTransitioning(false));
        });
      }
      showToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not submit your answer.' });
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
      showToast({ type: 'error', text: err instanceof Error ? err.message : 'Could not reset the test.' });
      setLoading(false);
    }
  };

  const startPaidTasks = () => {
    setTestResult(null);
    clearToast();
    if (userId) void fetchNextTask(userId);
  };

  const startAvailableTasks = () => {
    if (!availableTask) return;
    setTask(availableTask);
    setQueuedTask(null);
    setPrefetchedForSampleId(null);
    setRemainingCount(availableTaskCount);
    setAvailableTask(null);
    setAvailableTaskCount(0);
  };

  if (testResult?.finished) {
    const unlockedTier = testResult.passed ? 'Trusted Verified' : 'Newbie Tier';
    const payoutRules = testResult.passed
      ? 'Trusted tasks receive instant single approval and a 0.001 SOL base reward. Top 3 contributors earn 0.0015 SOL per task.'
      : 'Newbie tasks use three-person consensus. Earn 0.001 SOL when at least 2 of 3 contributors agree.';

    return (
      <div className="mx-auto max-w-xl space-y-5 py-8 text-center">
        <div className={`rounded-2xl border p-7 ${testResult.passed ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
          <div className="mb-2 text-4xl">{testResult.passed ? '🎉' : '📝'}</div>
          <h2 className="text-xl font-bold">Qualification Test Complete</h2>
          <p className="mt-3 text-lg">
            Exact score: <strong>{testResult.correct}/{testResult.total}</strong>
          </p>
          <p className="mt-1 text-sm">
            Unlocked tier: <strong>{unlockedTier}</strong>
          </p>
          <p className="mt-3 text-sm leading-6">{payoutRules}</p>
        </div>
        <div className={`flex flex-col gap-3 ${testResult.passed ? '' : 'sm:flex-row'}`}>
          <button onClick={startPaidTasks} className="w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Start Paid Tasks
          </button>
          {!testResult.passed && (
            <button onClick={handleRetakeTest} className="w-full rounded-xl bg-amber-600 py-3.5 text-sm font-semibold text-white hover:bg-amber-700">
              Retake Qualification Test
            </button>
          )}
        </div>
      </div>
    );
  }

  const questionNumber = testProgress ? Math.min(testProgress.done + 1, testProgress.total) : 1;
  const heldBalance = user?.held_balance ?? 0;
  const batchProgress = user?.tier === 'trusted'
    ? (user.solo_streak ?? user.streak) % 3
    : 0;
  const modeBanner = phase === 'test'
    ? `Entry Qualification Test (Question ${questionNumber}/20) — Score 18/20+ to unlock Trusted Verified status & instant SOL payouts`
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-4">
      {user && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${user.tier === 'trusted' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
              {user.tier === 'trusted' ? 'Trusted Verified' : 'Newbie'}
            </span>
            <button
              type="button"
              onClick={() => setShowReputationInfo(true)}
              aria-haspopup="dialog"
              aria-expanded={showReputationInfo}
              className="text-xs font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-900"
            >
              Reputation: {Math.round(user.score * 100)}%
            </button>
          </div>
          <p className="shrink-0 text-right text-xs font-semibold text-slate-700">
            {user.tier === 'trusted'
              ? <>Audit Escrow: {heldBalance.toFixed(3)} SOL ({batchProgress}/3 to unlock)</>
              : <>Tasks Done: {user.answered_count} (2-of-3 consensus)</>}
          </p>
        </div>
      )}

      {showReputationInfo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => setShowReputationInfo(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reputation-dialog-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="reputation-dialog-title" className="text-lg font-bold text-slate-900">
                  Reputation &amp; quality checks
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Accuracy keeps labeling reliable and determines contributor tier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReputationInfo(false)}
                aria-label="Close reputation details"
                className="rounded-lg px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <ul className="space-y-3 text-sm leading-5 text-slate-700">
              <li><strong>Trusted threshold:</strong> score at least 90% on the 20-question qualification test.</li>
              <li><strong>Demotion:</strong> a reputation score below 85% demotes Trusted contributors to Newbie.</li>
              <li><strong>Honeypots:</strong> 10% of tasks are quality checks with known answers.</li>
              <li><strong>Random audits:</strong> 15% of Trusted solo labels are selected for review.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowReputationInfo(false)}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Close
            </button>
          </section>
        </div>
      )}

      {modeBanner && (
        <div className={`rounded-xl border px-4 py-3 text-sm font-semibold leading-6 ${phase === 'test' ? 'border-indigo-200 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-slate-50 text-slate-800'}`}>
          {modeBanner}
          {phase === 'test' && testProgress && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-200">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${(testProgress.done / testProgress.total) * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {phase === 'work' && task !== null && remainingCount !== undefined && (
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-500">
          <span>{remainingCount} available tasks remaining</span>
          <Link href="/" className="font-medium text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-indigo-700">
            End Session / Back to Dashboard
          </Link>
        </div>
      )}

      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`pointer-events-none fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${toast.type === 'paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : toast.type === 'held' ? 'border-amber-200 bg-amber-50 text-amber-900' : toast.type === 'pending' ? 'border-sky-200 bg-sky-50 text-sky-900' : toast.type === 'info' ? 'border-slate-200 bg-slate-50 text-slate-800' : 'border-rose-200 bg-rose-50 text-rose-900'}`}
        >
          <span>{toast.text}</span>
          {toast.type === 'paid' && toast.tx && (
            <span className="flex items-center gap-3">
              {toast.tx.startsWith('mock_') ? (
                <span className="text-xs font-medium text-slate-600">Demo payout · not on-chain</span>
              ) : (
                <a href={`https://explorer.solana.com/tx/${toast.tx}?cluster=devnet`} target="_blank" rel="noreferrer" className="pointer-events-auto underline">
                  View transaction ↗
                </a>
              )}
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-500">Loading your next task…</div>
      ) : !task ? (
        phase === 'work' ? (
          availableTask ? (
            <section className="space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-7 text-center shadow-sm">
              <div className="text-3xl">✨</div>
              <h2 className="text-xl font-bold text-indigo-950">
                New Tasks Available! ({availableTaskCount} tasks ready)
              </h2>
              <p className="text-sm text-indigo-800">A new enterprise batch is ready for labeling.</p>
              <button onClick={startAvailableTasks} className="w-full rounded-xl bg-indigo-700 py-3.5 text-sm font-bold text-white hover:bg-indigo-800">
                Click to Start Labeling
              </button>
            </section>
          ) : (
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-14 text-center">
              <div className="text-3xl">📭</div>
              <h2 className="text-lg font-bold text-slate-900">No Tasks Available Right Now</h2>
              <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
                Your earned SOL and progress are saved on-chain/database. Waiting for new enterprise batches...
              </p>
              <button
                type="button"
                onClick={() => void checkForAvailableTask()}
                className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              >
                Check for New Tasks
              </button>
            </section>
          )
        ) : (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-slate-900">Qualification question unavailable</h2>
            <p className="text-sm text-slate-600">Please try again shortly.</p>
            {userId && <button onClick={() => void fetchNextTask(userId)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Try again</button>}
          </section>
        )
      ) : (
        <section className={`space-y-4 transition-[opacity,transform] duration-150 ease-out ${taskTransitioning ? 'translate-y-1 opacity-0' : 'translate-y-0 opacity-100'}`}>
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
