import { Suspense, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Route,
  Users,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { cn, selectClass, Spinner } from './ui';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/rfis', label: 'RFIs', icon: ClipboardList },
  { to: '/strip', label: 'Chainage strip', icon: Route },
  { to: '/stuck', label: 'Stuck work', icon: AlertTriangle },
  {
    to: '/plans',
    label: 'Monthly plan',
    icon: CalendarDays,
    roles: ['Project Manager', 'Admin'],
  },
  { to: '/admin/packages', label: 'Packages', icon: Package, roles: ['Admin'] },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['Admin'] },
  { to: '/admin/audit', label: 'Audit log', icon: FileText, roles: ['Admin'] },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white">
        <Route className="h-5 w-5" strokeWidth={2} />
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
        (item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition',
                  isActive
                    ? 'bg-slate-100 text-ink'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn('h-4 w-4 shrink-0', isActive ? 'text-ink' : 'text-slate-400')}
                    strokeWidth={2}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        },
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
    return <p className="text-xs text-amber-700">No package assigned.</p>;
  }

  return (
    <label className={cn('block', compact ? 'min-w-0' : '')}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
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

function UserCard({ user, onLogout }) {
  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
          {initials || 'R'}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <p className="truncate text-[11px] text-slate-500">{user.role}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onLogout}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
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
    <div className="min-h-screen bg-[#f5f7fa]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <Brand />
        <div className="mt-6 rounded-lg border border-slate-200 p-3">
          <PackageSelector />
        </div>
        <div className="mt-6 flex-1 overflow-y-auto pr-1">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Workspace
          </p>
          <NavItems user={user} />
        </div>
        <div className="mt-4">
          <UserCard user={user} onLogout={handleLogout} />
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Brand />
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? 'Close' : 'Menu'}
            </button>
          </div>
          <div className="border-t border-slate-100 px-4 py-2">
            <PackageSelector compact />
          </div>
          {mobileOpen && (
            <div className="max-h-[calc(100dvh-8rem)] space-y-4 overflow-y-auto border-t border-slate-100 px-4 py-4">
              <NavItems user={user} onNavigate={() => setMobileOpen(false)} />
              <UserCard user={user} onLogout={handleLogout} />
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense
            fallback={
              <div className="py-16">
                <Spinner label="Loading page…" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
