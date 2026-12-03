import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { selectClass, cn } from './ui';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/rfis', label: 'RFIs' },
  { to: '/strip', label: 'Chainage strip' },
  { to: '/stuck', label: 'Stuck work' },
  {
    to: '/plans',
    label: 'Monthly plan',
    roles: ['Project Manager', 'Admin'],
  },
  { to: '/admin/packages', label: 'Packages', roles: ['Admin'] },
  { to: '/admin/users', label: 'Users', roles: ['Admin'] },
  { to: '/admin/audit', label: 'Audit log', roles: ['Admin'] },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-lg font-bold text-white">
        R
      </div>
      <div>
        <p className="text-sm font-semibold tracking-tight text-ink">Rodic Infrastructure</p>
        <p className="text-[11px] text-slate-500">RFI workflow & progress</p>
      </div>
    </div>
  );
}

function NavItems({ user, onNavigate }) {
  return (
    <nav className="space-y-1">
      {NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role)).map(
        (item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                isActive
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-ink',
              )
            }
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
            {item.label}
          </NavLink>
        ),
      )}
    </nav>
  );
}

function PackageSelector({ compact = false }) {
  const { packages, selectedId, selectPackage, loading } = useWorkspace();

  if (loading && packages.length === 0) {
    return <p className="text-xs text-slate-400">Loading packages…</p>;
  }

  if (packages.length === 0) {
    return <p className="text-xs text-amber-600">No package assigned.</p>;
  }

  return (
    <label className={cn('block', compact ? 'min-w-0' : '')}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        Package
      </span>
      <select
        className={cn(selectClass, compact ? 'py-1.5 text-xs' : '')}
        value={selectedId}
        onChange={(event) => selectPackage(event.target.value)}
      >
        {packages.map((item) => (
          <option key={item._id} value={item._id}>
            {item.code} · {item.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <Brand />
        <div className="mt-6">
          <PackageSelector />
        </div>
        <div className="mt-6 flex-1 overflow-y-auto">
          <NavItems user={user} />
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <p className="text-xs text-slate-500">{user.role}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 text-xs font-semibold text-slate-500 hover:text-red-600"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Brand />
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? 'Close' : 'Menu'}
            </button>
          </div>
          <div className="border-t border-slate-100 px-4 py-2">
            <PackageSelector compact />
          </div>
          {mobileOpen && (
            <div className="border-t border-slate-100 px-4 py-4">
              <NavItems user={user} onNavigate={() => setMobileOpen(false)} />
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{user.name}</p>
                  <p className="text-xs text-slate-500">{user.role}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-semibold text-slate-500 hover:text-red-600"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
