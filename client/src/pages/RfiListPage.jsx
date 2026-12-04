import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { rfiApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
  inputClass,
  selectClass,
} from '../components/ui';
import { formatDate, formatRange } from '../utils/format';

const STATUS_OPTIONS = [
  'Draft',
  'Submitted',
  'Scheduled',
  'Inspected',
  'Approved',
  'Rejected',
  'Partly Approved',
];

export default function RfiListPage() {
  const { user } = useAuth();
  const { selectedId, layers } = useWorkspace();
  const [searchParams] = useSearchParams();
  const [layerId, setLayerId] = useState(searchParams.get('layerId') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    setLoading(true);
    setError(null);

    rfiApi
      .list({
        packageId: selectedId,
        layerId: layerId || undefined,
        status: status || undefined,
        search: search || undefined,
        page,
        limit: 20,
      })
      .then((response) => {
        if (active) setResult({ items: response.data, meta: response.meta });
      })
      .catch((requestError) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, layerId, status, search, page]);

  const pages = useMemo(() => result.meta?.pages || 0, [result.meta]);

  if (!selectedId) {
    return (
      <EmptyState
        title="No package selected"
        description="Ask an Admin to assign a package to your account."
      />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="RFI register"
        title="Requests for inspection"
        description="Contractors raise RFIs; engineers schedule, inspect, and decide. Only approved ranges count towards progress."
        actions={
          user.role === 'Contractor' ? (
            <Link to="/rfis/new">
              <Button variant="accent">New RFI</Button>
            </Link>
          ) : null
        }
      />

      <Card className="mb-6">
        <div className="grid gap-3 md:grid-cols-[1.2fr_1fr_1fr_auto]">
          <input
            className={inputClass}
            placeholder="Search number or description…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            aria-label="Search RFIs"
          />
          <select
            className={selectClass}
            value={layerId}
            onChange={(event) => {
              setLayerId(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by layer"
          >
            <option value="">All layers</option>
            {layers.map((layer) => (
              <option key={layer._id} value={layer._id}>
                {layer.order}. {layer.name}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setLayerId('');
              setStatus('');
              setPage(1);
            }}
          >
            Clear
          </Button>
        </div>
      </Card>

      <ErrorAlert error={error} title="Could not load RFIs" />

      <Card className="overflow-hidden p-0">
        {loading && result.items.length === 0 ? (
          <div className="p-8">
            <Spinner label="Loading RFIs…" />
          </div>
        ) : result.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No RFIs match these filters"
              description={
                user.role === 'Contractor'
                  ? 'Create an RFI to request an inspection.'
                  : 'Try clearing the layer or status filter.'
              }
              action={
                user.role === 'Contractor' ? (
                  <Link to="/rfis/new">
                    <Button variant="accent">New RFI</Button>
                  </Link>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="hidden overflow-x-auto sm:block">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">RFI</th>
                  <th className="hidden px-4 py-3 font-semibold md:table-cell">Layer</th>
                  <th className="px-4 py-3 font-semibold">Chainage</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="hidden px-4 py-3 font-semibold lg:table-cell">Created</th>
                  <th className="hidden px-4 py-3 font-semibold sm:table-cell">Decision</th>
                  <th className="px-4 py-3 font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.items.map((rfi) => (
                  <tr key={rfi._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/rfis/${rfi._id}`}
                        className="font-mono text-xs font-semibold text-ink hover:text-accent"
                      >
                        {rfi.number}
                      </Link>
                      {rfi.description && (
                        <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                          {rfi.description}
                        </p>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                      {rfi.layerId?.name || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {formatRange(rfi)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={rfi.status}>{rfi.status}</Badge>
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-slate-500 lg:table-cell">
                      {formatDate(rfi.createdAt)}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-slate-500 sm:table-cell">
                      {formatDate(rfi.decisionAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/rfis/${rfi._id}`}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.items.length > 0 && (
          <ul className="divide-y divide-slate-100 sm:hidden">
            {result.items.map((rfi) => (
              <li key={`m-${rfi._id}`}>
                <Link
                  to={`/rfis/${rfi._id}`}
                  className="flex items-start justify-between gap-3 px-4 py-3 transition hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-ink">{rfi.number}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {rfi.layerId?.name || '—'}
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-600">{formatRange(rfi)}</p>
                    {rfi.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {rfi.description}
                      </p>
                    )}
                  </div>
                  <Badge status={rfi.status} className="shrink-0">
                    {rfi.status}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span>
              Page {result.meta.page} of {pages} · {result.meta.total} RFIs
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= pages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
