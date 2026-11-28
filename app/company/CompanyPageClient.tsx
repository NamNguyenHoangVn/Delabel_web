'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { CompanyResultsResponse, CompanySample } from '@/types/delabel';

type BatchSample = { text: string; option_a: string; option_b: string };

const SLANG_BATCH: BatchSample[] = [
  {
    text: `How should an AI interpret the Vietnamese Gen Z phrase "xịn xò" when praising a new phone?`,
    option_a: 'The phone looks premium, stylish, or impressively good.',
    option_b: 'The phone is old and no longer works.',
  },
  {
    text: `A user says "chốt đơn" in an online shop chat. What do they mean?`,
    option_a: 'They are confirming the purchase and placing the order.',
    option_b: 'They are asking the seller to close the shop permanently.',
  },
  {
    text: `What does "lụi tim" usually express in a casual Vietnamese social post?`,
    option_a: 'Being emotionally touched or charmed.',
    option_b: 'Experiencing a serious heart injury.',
  },
  {
    text: `A Vietnamese friend says "nay tui hơi low mood." How should an assistant understand this?`,
    option_a: 'They feel a little down or emotionally low today.',
    option_b: 'Their phone battery is running low.',
  },
  {
    text: `What does "cày deadline" mean in Vietnamese student and workplace slang?`,
    option_a: 'Working intensely to finish a deadline.',
    option_b: 'Farming crops near an office building.',
  },
];

const CULTURE_BATCH: BatchSample[] = [
  {
    text: `Why might a Vietnamese family invite a guest to "ăn cơm" even outside the usual meal time?`,
    option_a: 'It is a warm gesture of hospitality and sharing a home-cooked meal.',
    option_b: 'It is a formal instruction to eat rice as quickly as possible.',
  },
  {
    text: `What is a respectful way for an AI to describe the Vietnamese custom of removing shoes before entering many homes?`,
    option_a: 'A common sign of cleanliness and respect for the household.',
    option_b: 'A legal requirement that applies to every building in Vietnam.',
  },
  {
    text: `What does "đi bão" commonly refer to after a major Vietnamese football victory?`,
    option_a: 'Fans celebrating together in the streets, often riding motorbikes.',
    option_b: 'Traveling to the coast to avoid a storm.',
  },
  {
    text: `How should an AI explain the role of a "phin" in Vietnamese coffee culture?`,
    option_a: 'A small drip filter used to brew coffee slowly, often served with condensed milk.',
    option_b: 'A type of ceramic bowl used only for serving soup.',
  },
  {
    text: `A visitor hears "dạ" in a conversation in Vietnam. What is the best general explanation?`,
    option_a: 'A polite conversational particle that can signal respect or acknowledgment.',
    option_b: 'A word that always means "no" in every context.',
  },
];

function statusLabel(sample: CompanySample) {
  if (sample.status === 'approved') return 'Approved';
  if (sample.status === 'flagged') return 'Flagged';
  if (sample.assignment_count) return `Consensus ${Math.min(sample.assignment_count, 3)}/3`;
  return 'Open';
}

export default function CompanyPageClient() {
  const router = useRouter();
  const [companyId, setCompanyId] = useState(1);
  const [authorized, setAuthorized] = useState(false);
  const [fundAmount, setFundAmount] = useState('1');
  const [rawInput, setRawInput] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [data, setData] = useState<CompanyResultsResponse | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const loadResults = useCallback(async (id: number) => {
    try {
      const results = await api.getCompanyResults(id);
      setData(results);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load enterprise data.');
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('delabel_company_id');
    const savedId = Number(saved);
    if (
      localStorage.getItem('delabel_role') !== 'enterprise' ||
      !saved ||
      !Number.isInteger(savedId) ||
      savedId <= 0
    ) {
      router.replace('/');
      return;
    }
    void Promise.resolve().then(() => {
      setCompanyId(savedId);
      setAuthorized(true);
    });
  }, [router]);

  useEffect(() => {
    if (!authorized) return;
    void Promise.resolve().then(() => loadResults(companyId));
    const timer = setInterval(() => loadResults(companyId), 10000);
    return () => clearInterval(timer);
  }, [authorized, companyId, loadResults]);

  if (!authorized) return null;

  const handleTopUp = async (amount: number) => {
    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.fundCompany(companyId, amount);
      setStatusMsg(`Added ${amount.toFixed(1)} SOL to the escrow pool.`);
      await loadResults(companyId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not top up the escrow pool.');
    } finally {
      setLoading(false);
    }
  };

  const publishBatch = async (samples: BatchSample[], batchName: string) => {
    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const result = await api.uploadSamples(companyId, samples);
      setStatusMsg(`${batchName} published: ${result.inserted} tasks added.`);
      await loadResults(companyId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish the labeling batch.');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const parsed: unknown = JSON.parse(rawInput);
      if (!Array.isArray(parsed)) throw new Error('Custom data must be a JSON array.');
      const samples = parsed as BatchSample[];
      if (samples.some((sample) =>
        typeof sample?.text !== 'string' ||
        typeof sample?.option_a !== 'string' ||
        typeof sample?.option_b !== 'string'
      )) {
        throw new Error('Each task must include text, option_a, and option_b strings.');
      }
      const result = await api.uploadSamples(companyId, samples);
      setStatusMsg(`Published ${result.inserted} custom tasks.`);
      setRawInput('');
      await loadResults(companyId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON payload.');
    } finally {
      setLoading(false);
    }
  };

  const exportApproved = () => {
    const approved = (data?.samples ?? [])
      .filter((sample) => sample.status === 'approved')
      .map((sample) => ({
        id: sample.id,
        prompt: sample.text,
        final_label: sample.final_label,
        confidence: sample.confidence,
      }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(approved, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'delabel-approved-labels.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const cancelOpenTasks = async (sampleId?: number) => {
    const confirmation = sampleId === undefined
      ? 'Cancel all unworked open tasks? Tasks with assignments will remain untouched.'
      : 'Cancel this unworked open task? Tasks with assignments cannot be canceled.';
    if (!window.confirm(confirmation)) return;

    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const result = await api.cancelCompanyTasks(companyId, sampleId);
      if (result.deleted === 0) {
        setStatusMsg('No unworked open tasks were available to cancel. Assigned tasks were left untouched.');
      } else {
        const refundMessage = result.refunded > 0
          ? ` ${result.refunded.toFixed(3)} SOL returned to the escrow pool.`
          : ' No funds were reserved for unworked tasks, so the pool is unchanged.';
        setStatusMsg(`${result.deleted} open task${result.deleted === 1 ? '' : 's'} canceled.${refundMessage}`);
      }
      await loadResults(companyId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not cancel open tasks.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 py-2">
      <header className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Enterprise workspace</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">SaigonAI Labs</h1>
        <p className="text-sm text-slate-600">Launch Vietnamese labeling batches and monitor human consensus in real time.</p>
      </header>

      {statusMsg && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">{errorMsg}</div>}

      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-700 to-violet-800 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-100">Escrow pool · Company #{companyId}</p>
            <div className="mt-2 text-4xl font-extrabold">{(data?.balance ?? 0).toFixed(3)} <span className="text-xl">SOL</span></div>
            <p className="mt-2 text-sm text-indigo-100">Secure task rewards are paid from this company pool.</p>
          </div>
          <div className="flex gap-2">
            {[1, 5].map((amount) => (
              <button key={amount} onClick={() => handleTopUp(amount)} disabled={loading} className="rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/20 disabled:opacity-50">
                +{amount} SOL
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); const amount = Number(fundAmount); if (Number.isFinite(amount) && amount > 0) void handleTopUp(amount); }} className="mt-5 flex max-w-sm gap-2 border-t border-white/20 pt-4">
          <input type="number" min="0.001" step="0.1" value={fundAmount} onChange={(event) => setFundAmount(event.target.value)} aria-label="Custom SOL amount" className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-indigo-200 focus:outline-none focus:ring-2 focus:ring-white" />
          <button type="submit" disabled={loading} className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-indigo-800 hover:bg-indigo-50 disabled:opacity-50">Custom top-up</button>
        </form>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Launch labeling batch</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">Publish a ready-to-label set</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <button onClick={() => publishBatch(SLANG_BATCH, 'Vietnamese Slang Batch')} disabled={loading} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-violet-400 hover:shadow-md disabled:opacity-50">
            <span className="mb-3 block text-2xl">💬</span>
            <span className="block font-bold text-slate-900">Publish Vietnamese Slang Batch (5 tasks)</span>
            <span className="mt-1 block text-xs leading-5 text-slate-500">Decode Gen Z language, e-commerce slang, and everyday expressions.</span>
          </button>
          <button onClick={() => publishBatch(CULTURE_BATCH, 'Local Culture & Context Batch')} disabled={loading} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-violet-400 hover:shadow-md disabled:opacity-50">
            <span className="mb-3 block text-2xl">🏮</span>
            <span className="block font-bold text-slate-900">Publish Local Culture &amp; Context Batch (5 tasks)</span>
            <span className="mt-1 block text-xs leading-5 text-slate-500">Capture the customs, hospitality, and regional context behind Vietnamese conversations.</span>
          </button>
        </div>

        <details open={advancedOpen} onToggle={(event) => setAdvancedOpen(event.currentTarget.open)} className="rounded-xl border border-slate-200 bg-white">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800">Advanced: Paste Custom JSON</summary>
          <form onSubmit={handleCustomUpload} className="space-y-3 border-t border-slate-100 p-4">
            <p className="text-xs text-slate-500">Provide a JSON array with <code>text</code>, <code>option_a</code>, and <code>option_b</code> for each task.</p>
            <textarea required rows={6} placeholder='[{"text":"Prompt...","option_a":"Option A","option_b":"Option B"}]' value={rawInput} onChange={(event) => setRawInput(event.target.value)} className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-violet-500" />
            <div className="flex justify-end">
              <button type="submit" disabled={loading || !rawInput.trim()} className="rounded-lg bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">Publish custom tasks</button>
            </div>
          </form>
        </details>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Live verification tracker</p>
            <h2 className="mt-1 text-xl font-bold text-slate-950">Labeling progress</h2>
            <p className="mt-1 text-xs text-slate-500">Refreshes automatically every 10 seconds.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void cancelOpenTasks()} disabled={loading || (data?.stats.open ?? 0) === 0} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50">
              Cancel Open Tasks
            </button>
            <button type="button" onClick={exportApproved} disabled={!data?.samples.some((sample) => sample.status === 'approved')} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Export Approved JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4"><div className="text-xs text-slate-500">Total tasks</div><div className="mt-1 text-2xl font-bold text-slate-950">{data?.stats.total ?? 0}</div></div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-xs text-emerald-800">Approved</div><div className="mt-1 text-2xl font-bold text-emerald-950">{data?.stats.approved ?? 0}</div></div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4"><div className="text-xs text-sky-800">Open</div><div className="mt-1 text-2xl font-bold text-sky-950">{data?.stats.open ?? 0}</div></div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Prompt</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Final label</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.samples.map((sample) => (
                  <tr key={sample.id} className="align-top hover:bg-slate-50">
                    <td className="max-w-lg px-4 py-3 font-medium leading-6 text-slate-800">{sample.text}</td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-600">
                      {sample.mode === 'triple' ? 'Triple Consensus' : sample.mode === 'single' ? 'Trusted Instant' : 'Not assigned'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${sample.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : sample.status === 'flagged' ? 'bg-rose-100 text-rose-800' : sample.assignment_count ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>
                        {statusLabel(sample)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-indigo-800">{sample.final_label ?? '—'}</td>
                    <td className="px-4 py-3">
                      {sample.status === 'open' && sample.assignment_count === 0 && (
                        <button
                          type="button"
                          onClick={() => void cancelOpenTasks(sample.id)}
                          disabled={loading}
                          aria-label={`Cancel task ${sample.id}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="1.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h12m-10 0 .7 10h6.6L14 6M8 6V4h4v2m-3 3v4m2-4v4" />
                          </svg>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {data?.samples.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No labeling tasks yet. Publish a batch to get started.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
