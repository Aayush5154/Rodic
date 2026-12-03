import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ClipboardCheck,
  HardHat,
  Layers,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorAlert, Field, inputClass } from '../components/ui';

const DEMO_ACCOUNTS = [
  { role: 'Contractor', email: 'contractor@rodic.demo', icon: HardHat },
  { role: 'Engineer', email: 'engineer1@rodic.demo', icon: ClipboardCheck },
  { role: 'Project Manager', email: 'pm@rodic.demo', icon: Briefcase },
  { role: 'Admin', email: 'admin@rodic.demo', icon: ShieldCheck },
];

const DEMO_PASSWORD = 'RodicDemo@123';

const PAVEMENT_LAYERS = [
  { name: 'BC', from: '#475569', to: '#334155', width: 232 },
  { name: 'DBM', from: '#57534e', to: '#44403c', width: 246 },
  { name: 'WMM', from: '#78716c', to: '#57534e', width: 258 },
  { name: 'GSB', from: '#a8a29e', to: '#78716c', width: 268 },
  { name: 'Subgrade', from: '#b45309', to: '#92400e', width: 276 },
  { name: 'Embankment', from: '#4d7c0f', to: '#3f6212', width: 284 },
];

function PavementStack() {
  return (
    <div className="relative mx-auto mt-10 w-full max-w-md select-none">
      <div className="relative h-[220px]" style={{ perspective: '1100px' }}>
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            transformStyle: 'preserve-3d',
            transform: 'translate(-50%, -50%) rotateX(58deg) rotateZ(-38deg)',
          }}
        >
          {PAVEMENT_LAYERS.map((layer, index) => (
            <div
              key={layer.name}
              className="absolute left-1/2 top-1/2 rounded border border-white/40"
              style={{
                width: layer.width,
                height: 46,
                marginLeft: -layer.width / 2,
                marginTop: -23,
                transform: `translateZ(${index * 18 + 12}px)`,
                background: `linear-gradient(135deg, ${layer.from}, ${layer.to})`,
                boxShadow: `0 ${8 + index * 2}px ${16 + index * 2}px rgba(15, 23, 42, 0.16)`,
              }}
            >
              <span className="absolute right-2 top-1 text-[9px] font-medium uppercase tracking-[0.12em] text-white/75">
                {layer.name}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-slate-500">
        Exploded pavement layer sequence
      </p>
    </div>
  );
}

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
    <div className="grid min-h-screen bg-[#f5f7fa] lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden border-r border-slate-200 bg-slate-50 px-12 py-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-grid-fade opacity-60" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-ink text-lg font-semibold text-white">
              R
            </div>
            <div>
              <p className="font-semibold text-ink">Rodic Infrastructure</p>
              <p className="text-xs text-slate-500">RFI workflow & progress monitoring</p>
            </div>
          </div>

          <h1 className="mt-12 max-w-lg text-balance text-3xl font-semibold leading-tight tracking-tight text-ink">
            Pavement RFI workflow with approved progress
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600">
            Enforce layer order along chainage, record inspection decisions, and report
            progress only from engineer-approved work.
          </p>

          <PavementStack />
        </div>

        <div className="relative mt-8 grid max-w-lg grid-cols-3 gap-3">
          {[
            { icon: Layers, value: '6', label: 'road layers' },
            { icon: TrendingUp, value: '20 km', label: 'per package' },
            { icon: ShieldCheck, value: '48 h', label: 'inspection wait' },
          ].map(({ icon: Icon, value, label }) => (
            <div key={label} className="rounded-lg border border-slate-200 bg-white p-3">
              <Icon className="h-4 w-4 text-slate-500" />
              <p className="mt-2 text-lg font-semibold text-ink">{value}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>

        <p className="relative mt-6 text-[11px] text-slate-500">
          Demo environment · Variant A per-stretch curing time enabled
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-lg font-semibold text-white">
              R
            </div>
            <div>
              <p className="font-semibold text-ink">Rodic Infrastructure</p>
              <p className="text-xs text-slate-500">RFI workflow & progress</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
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
                  placeholder="Enter your password"
                  required
                />
              </Field>

              <ErrorAlert error={error} title="Sign in failed" />

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Demo accounts
            </p>
            <div className="mt-3 divide-y divide-slate-100">
              {DEMO_ACCOUNTS.map((account) => {
                const Icon = account.icon;
                return (
                  <button
                    key={account.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(DEMO_PASSWORD);
                      signIn(account.email, DEMO_PASSWORD);
                    }}
                    className="flex w-full items-center gap-3 py-2 text-left text-sm transition hover:text-ink disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    <span className="shrink-0 font-medium text-slate-700">{account.role}</span>
                    <span className="ml-auto min-w-0 truncate text-[11px] text-slate-500 sm:text-xs">
                      {account.email}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
              All demo accounts use <span className="font-mono">{DEMO_PASSWORD}</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
