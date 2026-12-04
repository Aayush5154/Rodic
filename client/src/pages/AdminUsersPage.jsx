import { useCallback, useEffect, useMemo, useState } from 'react';
import { userApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Field,
  PageHeader,
  Spinner,
  inputClass,
  selectClass,
} from '../components/ui';
import { formatDate } from '../utils/format';

const ROLES = ['Admin', 'Contractor', 'Engineer', 'Project Manager'];

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'Contractor',
  assignedPackages: [],
};

export default function AdminUsersPage() {
  const { user } = useAuth();
  const { packages } = useWorkspace();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await userApi.list({ limit: 100 });
      setUsers(response.data);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const packageById = useMemo(
    () => new Map(packages.map((item) => [item._id, item])),
    [packages],
  );

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.email.toLowerCase().includes(term) ||
        item.role.toLowerCase().includes(term),
    );
  }, [users, search]);

  if (user.role !== 'Admin') {
    return <EmptyState title="Admin only" description="User management is restricted to Admins." />;
  }

  function togglePackage(packageId) {
    setForm((current) => ({
      ...current,
      assignedPackages: current.assignedPackages.includes(packageId)
        ? current.assignedPackages.filter((id) => id !== packageId)
        : [...current.assignedPackages, packageId],
    }));
  }

  async function createUser(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await userApi.create(form);
      setForm(EMPTY_FORM);
      setNotice('User created.');
      await load();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function updateUser(userId, body) {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await userApi.update(userId, body);
      setNotice('User updated.');
      await load();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Users and package access"
        description="Create accounts, set roles, and choose which packages each user can access."
      />

      <ErrorAlert error={error} title="User update failed" />
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card
          title="Users"
          description={`${users.length} account(s).`}
          actions={
            <input
              className={inputClass}
              placeholder="Search users…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        >
          {loading && users.length === 0 ? (
            <Spinner label="Loading users…" />
          ) : (
            <div className="hidden overflow-x-auto sm:block">
              <table className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">User</th>
                    <th className="py-2 pr-4 font-semibold">Role</th>
                    <th className="py-2 pr-4 font-semibold">Packages</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-ink">{item.name}</p>
                        <p className="text-xs text-slate-500">{item.email}</p>
                        <p className="text-[11px] text-slate-400">
                          Created {formatDate(item.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          value={item.role}
                          disabled={busy || item.id === user.id}
                          onChange={(event) =>
                            updateUser(item.id, { role: event.target.value })
                          }
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {(item.assignedPackages || []).length === 0 ? (
                            <span className="text-xs text-slate-400">None</span>
                          ) : (
                            item.assignedPackages.map((packageId) => (
                              <Badge key={packageId} tone="blue">
                                {packageById.get(packageId)?.code || '—'}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={item.isActive ? 'green' : 'slate'}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant={item.isActive ? 'ghost' : 'secondary'}
                          disabled={busy || item.id === user.id}
                          onClick={() => updateUser(item.id, { isActive: !item.isActive })}
                        >
                          {item.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredUsers.length > 0 && (
            <ul className="divide-y divide-slate-100 sm:hidden">
              {filteredUsers.map((item) => (
                <li key={`m-${item.id}`} className="space-y-3 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="truncate text-xs text-slate-500">{item.email}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Created {formatDate(item.createdAt)}
                      </p>
                    </div>
                    <Badge tone={item.isActive ? 'green' : 'slate'} className="shrink-0">
                      {item.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {(item.assignedPackages || []).length === 0 ? (
                      <span className="text-xs text-slate-400">No packages</span>
                    ) : (
                      item.assignedPackages.map((packageId) => (
                        <Badge key={packageId} tone="blue">
                          {packageById.get(packageId)?.code || '—'}
                        </Badge>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      value={item.role}
                      disabled={busy || item.id === user.id}
                      onChange={(event) => updateUser(item.id, { role: event.target.value })}
                      aria-label={`Role for ${item.name}`}
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant={item.isActive ? 'ghost' : 'secondary'}
                      disabled={busy || item.id === user.id}
                      onClick={() => updateUser(item.id, { isActive: !item.isActive })}
                    >
                      {item.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Create user" description="Password must be at least 8 characters.">
          <form className="space-y-3" onSubmit={createUser}>
            <Field label="Name">
              <input
                className={inputClass}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                className={inputClass}
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                minLength={8}
                required
              />
            </Field>
            <Field label="Role">
              <select
                className={selectClass}
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assigned packages">
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                {packages.length === 0 ? (
                  <p className="text-xs text-slate-400">No packages yet.</p>
                ) : (
                  packages.map((item) => (
                    <label key={item._id} className="flex items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={form.assignedPackages.includes(item._id)}
                        onChange={() => togglePackage(item._id)}
                      />
                      {item.code} · {item.name}
                    </label>
                  ))
                )}
              </div>
            </Field>
            <Button type="submit" variant="accent" disabled={busy}>
              Create user
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
