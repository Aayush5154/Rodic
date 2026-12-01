import { useCallback, useEffect, useState } from 'react';
import { getReadiness } from './api/health';

export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      setHealth(await getReadiness());
    } catch (requestError) {
      setHealth(null);
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-lg font-bold text-white">
              R
            </div>
            <div>
              <p className="font-semibold tracking-tight">Rodic Infrastructure</p>
              <p className="text-xs text-slate-500">RFI workflow and progress monitoring</p>
            </div>
          </div>
          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
            Phase 1
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-20">
        <div className="max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-accent">
            Foundation ready
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            Approved work. Measurable progress.
          </h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            The application infrastructure is running. RFI workflows, layer validations,
            and progress dashboards will be added in their planned phases.
          </p>
        </div>

        <section className="mt-12 grid gap-5 md:grid-cols-3" aria-label="System status">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Frontend</p>
            <p className="mt-2 text-xl font-semibold">React application</p>
            <p className="mt-2 text-sm text-emerald-700">Serving successfully</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Backend</p>
            <p className="mt-2 text-xl font-semibold">Express API</p>
            <p className={`mt-2 text-sm ${health ? 'text-emerald-700' : 'text-slate-500'}`}>
              {loading ? 'Checking readiness…' : health ? 'Connected' : 'Unavailable'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Database</p>
            <p className="mt-2 text-xl font-semibold">MongoDB replica set</p>
            <p className={`mt-2 text-sm ${health ? 'text-emerald-700' : 'text-slate-500'}`}>
              {health ? `${health.replicaSet} has a primary` : 'Checking connection…'}
            </p>
          </div>
        </section>

        <div className="mt-6 flex min-h-12 items-center gap-4" aria-live="polite">
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button
            type="button"
            onClick={checkHealth}
            disabled={loading}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60"
          >
            {loading ? 'Checking…' : 'Check system health'}
          </button>
        </div>
      </main>
    </div>
  );
}
