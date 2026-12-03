import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorAlert, Field, inputClass } from '../components/ui';

const DEMO_ACCOUNTS = [
  { role: 'Contractor', email: 'contractor@rodic.demo' },
  { role: 'Engineer', email: 'engineer1@rodic.demo' },
  { role: 'Project Manager', email: 'pm@rodic.demo' },
  { role: 'Admin', email: 'admin@rodic.demo' },
];

const DEMO_PASSWORD = 'RodicDemo@123';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      navigate(location.state?.from || '/', { replace: true });
    }
  }, [loading, user, navigate, location.state]);

  if (!loading && user) {
    return <Navigate to={location.state?.from || '/'} replace />;
  }

  async function signIn(nextEmail = email, nextPassword = password) {
    setSubmitting(true);
    setError(null);
    try {
      await login(nextEmail, nextPassword);
      navigate(location.state?.from || '/', { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    signIn();
  }

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="relative hidden overflow-hidden bg-ink px-12 py-16 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-lg font-bold text-ink">
              R
            </div>
            <div>
              <p className="font-semibold">Rodic Infrastructure</p>
              <p className="text-xs text-slate-300">RFI workflow & progress monitoring</p>
            </div>
          </div>

          <h1 className="mt-16 max-w-xl text-4xl font-semibold leading-tight tracking-tight">
            Approved RFIs are the only source of progress.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-slate-300">
            Enforce layer order along chainage, split partial approvals into revisions,
            and watch planned versus actual progress for every package.
          </p>

          <div className="mt-10 grid max-w-lg gap-3 sm:grid-cols-3">
            {[
              ['6', 'road layers'],
              ['20 km', 'per package'],
              ['48 h', 'inspection wait'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xl font-semibold">{value}</p>
                <p className="mt-1 text-xs text-slate-300">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          Demo environment · Variant A curing time enabled
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-lg font-bold text-white">
              R
            </div>
            <div>
              <p className="font-semibold text-ink">Rodic Infrastructure</p>
              <p className="text-xs text-slate-500">RFI workflow & progress</p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">
            Use a demo account or your assigned credentials.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <Field label="Email" htmlFor="email">
              <input
                id="email"
                type="email"
                autoComplete="username"
                className={inputClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="contractor@rodic.demo"
                required
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>

            <ErrorAlert error={error} title="Sign in failed" />

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Demo accounts
            </p>
            <div className="mt-3 grid gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(DEMO_PASSWORD);
                    signIn(account.email, DEMO_PASSWORD);
                  }}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                >
                  <span className="font-medium text-ink">{account.role}</span>
                  <span className="text-xs text-slate-500">{account.email}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">
              All demo accounts use <span className="font-mono">{DEMO_PASSWORD}</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
