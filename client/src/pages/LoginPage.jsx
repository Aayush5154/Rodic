import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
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

const HIGHLIGHTS = [
  'Only engineer-approved chainage counts as progress',
  'Layer order and curing rules enforced on the server',
  'Every inspection decision written to an audit trail',
];

const HERO_STATS = [
  { icon: Layers, value: '6', label: 'road layers' },
  { icon: TrendingUp, value: '20 km', label: 'per package' },
  { icon: ShieldCheck, value: '48 h', label: 'inspection wait' },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-lg font-semibold text-white shadow-sm">
        R
      </div>
      <div>
        <p className="font-semibold tracking-tight text-ink">Rodic Infrastructure</p>
        <p className="text-xs text-slate-500">RFI workflow &amp; progress monitoring</p>
      </div>
    </div>
  );
}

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
              <span className="absolute right-2 top-1 text-[9px] font-medium uppercase tracking-[0.12em] text-white/80">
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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeDemo, setActiveDemo] = useState('');

  useEffect(() => {
    if (!loading && user) {
      navigate(location.state?.from || '/', { replace: true });
    }
  }, [loading, user, navigate, location.state]);

  if (!loading && user) {
    return <Navigate to={location.state?.from || '/'} replace />;
  }

  async function signIn(nextEmail = email, nextPassword = password, demoEmail = '') {
    setSubmitting(true);
    setActiveDemo(demoEmail);
    setError(null);
    try {
      await login(nextEmail, nextPassword);
      navigate(location.state?.from || '/', { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
      setActiveDemo('');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    signIn();
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa] lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="relative hidden overflow-hidden border-r border-slate-200 bg-gradient-to-br from-white via-slate-50 to-amber-50/70 px-10 py-10 lg:flex lg:flex-col lg:justify-between xl:px-14">
        <div className="pointer-events-none absolute inset-0 bg-grid-fade opacity-50" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-emerald-100/60 blur-3xl" />

        <div className="relative">
          <Brand />

          <p className="mt-12 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 shadow-sm backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Approved progress only
          </p>

          <h1 className="mt-4 max-w-lg text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-ink">
            Pavement RFI workflow with approved progress
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">
            Enforce layer order along chainage, record inspection decisions, and report
            progress only from engineer-approved work.
          </p>

          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-600">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  strokeWidth={2}
                />
                {item}
              </li>
            ))}
          </ul>

          <PavementStack />
        </div>

        <div className="relative mt-10 grid max-w-lg grid-cols-3 gap-3">
          {HERO_STATS.map(({ icon: Icon, value, label }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200/80 bg-white/80 p-3 shadow-soft backdrop-blur"
            >
              <Icon className="h-4 w-4 text-slate-500" strokeWidth={2} />
              <p className="mt-2 text-lg font-semibold tracking-tight text-ink">{value}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>

        <p className="relative mt-6 text-[11px] text-slate-500">
          Demo environment · Variant A per-stretch curing time enabled
        </p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-lg font-semibold text-white">
              R
            </div>
            <div>
              <p className="font-semibold tracking-tight text-ink">Rodic Infrastructure</p>
              <p className="text-xs text-slate-500">RFI workflow &amp; progress</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lift sm:p-8">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure workspace access
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign in to raise RFIs, record inspections, and follow approved progress.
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
                  placeholder="you@rodic.demo"
                  required
                />
              </Field>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className={`${inputClass} pr-11`}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <ErrorAlert error={error} title="Sign in failed" />

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && !activeDemo ? 'Signing in…' : 'Sign in'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="mt-7 flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Demo roles
              </span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-400">
              One click signs in with the seeded demo data.
            </p>

            <div className="mt-4 space-y-1.5">
              {DEMO_ACCOUNTS.map((account) => {
                const Icon = account.icon;
                const isActive = activeDemo === account.email;

                return (
                  <button
                    key={account.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => signIn(account.email, DEMO_PASSWORD, account.email)}
                    className="group flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:opacity-50"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-ink group-hover:text-white">
                      <Icon className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-ink">
                        {account.role}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500">
                        {isActive ? 'Signing in…' : account.email}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-slate-500" />
                  </button>
                );
              })}
            </div>

            <p className="mt-5 flex items-center justify-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
              Demo password
              <span className="font-mono text-slate-700">{DEMO_PASSWORD}</span>
            </p>
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Rodic Infrastructure · RFI workflow &amp; progress monitoring
          </p>
        </div>
      </main>
    </div>
  );
}
