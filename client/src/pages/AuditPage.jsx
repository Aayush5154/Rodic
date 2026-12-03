import { useEffect, useState } from 'react';
import { auditApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
  selectClass,
} from '../components/ui';
import { formatDate } from '../utils/format';

const ACTIONS = [
  'RFI_CREATED',
  'RFI_UPDATED',
  'RFI_SUBMITTED',
  'INSPECTION_SCHEDULED',
  'INSPECTION_COMPLETED',
  'RFI_APPROVED',
  'RFI_REJECTED',
  'RFI_PARTLY_APPROVED',
  'RFI_REVISION_CREATED',
  'CURING_CONFIGURATION_CHANGED',
  'MONTHLY_PLAN_UPDATED',
  'PACKAGE_CREATED',
  'PACKAGE_UPDATED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_PACKAGES_ASSIGNED',
];

export default function AuditPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    auditApi
      .list({ page, limit: 50, action: action || undefined })
      .then((response) => {
        if (!active) return;
        setLogs(response.data);
        setMeta(response.meta);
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
  }, [page, action]);

  if (user.role !== 'Admin') {
    return <EmptyState title="Admin only" description="The audit trail is restricted to Admins." />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Audit trail"
        description="Every change records who, what, old value, new value, and when. Entries are append-only."
      />

      <ErrorAlert error={error} title="Could not load the audit trail" />

      <Card
        title="Audit entries"
        description={meta ? `${meta.total} entries.` : undefined}
        actions={
          <select
            className={selectClass}
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All actions</option>
            {ACTIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        }
      >
        {loading && logs.length === 0 ? (
          <Spinner label="Loading audit entries…" />
        ) : logs.length === 0 ? (
          <EmptyState title="No audit entries" description="No entries match this filter." />
        ) : (
          <>
            <div className="space-y-2">
              {logs.map((entry) => (
                <details
                  key={entry._id}
                  className="rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2"
                >
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{entry.action}</Badge>
                      <span className="text-slate-600">
                        {entry.userId?.name || 'Unknown user'}
                        {entry.userRole ? ` · ${entry.userRole}` : ''}
                      </span>
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatDate(entry.timestamp, { time: true })}
                    </span>
                  </summary>
                  <div className="mt-2 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                    <p>
                      Entity: <span className="font-mono">{entry.entityType}</span>
                      <span className="block font-mono text-[11px]">{entry.entityId}</span>
                    </p>
                    <div>
                      <p className="font-semibold text-slate-500">Old value</p>
                      <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-white p-2 text-[11px]">
                        {JSON.stringify(entry.oldValue, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-500">New value</p>
                      <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-white p-2 text-[11px]">
                        {JSON.stringify(entry.newValue, null, 2)}
                      </pre>
                    </div>
                  </div>
                </details>
              ))}
            </div>

            {meta && meta.pages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  Page {meta.page} of {meta.pages}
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
                    disabled={page >= meta.pages || loading}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
