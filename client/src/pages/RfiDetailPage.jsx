import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { rfiApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Button,
  Card,
  ErrorAlert,
  Field,
  PageHeader,
  Spinner,
  inputClass,
  selectClass,
  textareaClass,
} from '../components/ui';
import {
  formatChainage,
  formatDate,
  formatRange,
  parseChainage,
} from '../utils/format';

function localDateTimeValue(date) {
  const offset = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function ActionPanel({ rfi, onChanged }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({
    layerId: rfi.layerId?._id || '',
    from: formatChainage(rfi.fromM),
    to: formatChainage(rfi.toM),
    description: rfi.description || '',
  });
  const [scheduledFor, setScheduledFor] = useState(
    localDateTimeValue(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  );
  const [remarks, setRemarks] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [partials, setPartials] = useState([
    { from: formatChainage(rfi.fromM), to: formatChainage(rfi.toM) },
  ]);
  const [revision, setRevision] = useState({
    from: formatChainage(rfi.rejectedRanges?.[0]?.fromM ?? rfi.fromM),
    to: formatChainage(rfi.rejectedRanges?.[0]?.toM ?? rfi.toM),
    description: '',
  });

  const { layers } = useWorkspace();

  useEffect(() => {
    setError(null);
    setNotice('');
    setEdit({
      layerId: rfi.layerId?._id || '',
      from: formatChainage(rfi.fromM),
      to: formatChainage(rfi.toM),
      description: rfi.description || '',
    });
    setPartials([{ from: formatChainage(rfi.fromM), to: formatChainage(rfi.toM) }]);
    setRevision({
      from: formatChainage(rfi.rejectedRanges?.[0]?.fromM ?? rfi.fromM),
      to: formatChainage(rfi.rejectedRanges?.[0]?.toM ?? rfi.toM),
      description: '',
    });
    setRemarks('');
    setRejectReason('');
    setEditOpen(false);
  }, [rfi._id, rfi.version, rfi.status, rfi.fromM, rfi.toM, rfi.layerId, rfi.description, rfi.rejectedRanges]);

  async function run(action, successMessage) {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await action();
      setNotice(successMessage);
      await onChanged();
      return result;
    } catch (requestError) {
      setError(requestError);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const isOwner = rfi.createdBy?._id === user.id || rfi.createdBy === user.id;
  const canContractorAct = user.role === 'Contractor' && isOwner;

  async function saveDraft(event) {
    event.preventDefault();
    let fromM;
    let toM;
    try {
      fromM = parseChainage(edit.from);
      toM = parseChainage(edit.to);
      if (fromM >= toM) throw new Error('End chainage must be greater than start.');
    } catch (parseError) {
      setError(parseError);
      return;
    }

    const result = await run(
      () =>
        rfiApi.update(rfi._id, {
          expectedVersion: rfi.version,
          layerId: edit.layerId,
          fromM,
          toM,
          description: edit.description,
        }),
      'Draft updated.',
    );
    if (result) setEditOpen(false);
  }

  async function createRevision(event) {
    event.preventDefault();
    let fromM;
    let toM;
    try {
      fromM = parseChainage(revision.from);
      toM = parseChainage(revision.to);
      if (fromM >= toM) throw new Error('End chainage must be greater than start.');
    } catch (parseError) {
      setError(parseError);
      return;
    }

    const result = await run(
      () =>
        rfiApi.createRevision(rfi._id, {
          fromM,
          toM,
          description: revision.description || undefined,
        }),
      'Revision created.',
    );
    if (result?.data?._id) navigate(`/rfis/${result.data._id}`);
  }

  async function partialApprove(event) {
    event.preventDefault();
    let ranges;
    try {
      ranges = partials.map((row) => {
        const fromM = parseChainage(row.from);
        const toM = parseChainage(row.to);
        if (fromM >= toM) throw new Error('Each approved range must end after it starts.');
        return { fromM, toM };
      });
    } catch (parseError) {
      setError(parseError);
      return;
    }

    const result = await run(
      () => rfiApi.partialApprove(rfi._id, rfi.version, ranges, remarks),
      'Partial approval recorded and revisions created for rejected stretches.',
    );
    if (result) setPartials([{ from: formatChainage(rfi.fromM), to: formatChainage(rfi.toM) }]);
  }

  return (
    <Card title="Actions" description="Available actions depend on your role and the RFI status.">
      {error && (
        <div className="mb-4">
          <ErrorAlert error={error} title="Action failed" />
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {canContractorAct && rfi.status === 'Draft' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditOpen((open) => !open)}>
              {editOpen ? 'Close editor' : 'Edit draft'}
            </Button>
            <Button
              variant="accent"
              disabled={busy}
              onClick={() => run(() => rfiApi.submit(rfi._id, rfi.version), 'RFI submitted.')}
            >
              Submit for inspection
            </Button>
          </div>

          {editOpen && (
            <form className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4" onSubmit={saveDraft}>
              <Field label="Layer">
                <select
                  className={selectClass}
                  value={edit.layerId}
                  onChange={(event) => setEdit({ ...edit, layerId: event.target.value })}
                >
                  {layers.map((layer) => (
                    <option key={layer._id} value={layer._id}>
                      {layer.order}. {layer.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="From chainage">
                  <input
                    className={inputClass}
                    value={edit.from}
                    onChange={(event) => setEdit({ ...edit, from: event.target.value })}
                  />
                </Field>
                <Field label="To chainage">
                  <input
                    className={inputClass}
                    value={edit.to}
                    onChange={(event) => setEdit({ ...edit, to: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Description">
                <textarea
                  className={textareaClass}
                  value={edit.description}
                  onChange={(event) => setEdit({ ...edit, description: event.target.value })}
                />
              </Field>
              <Button type="submit" disabled={busy}>
                Save draft
              </Button>
            </form>
          )}
        </div>
      )}

      {canContractorAct && rfi.status === 'Rejected' && (
        <form className="space-y-3" onSubmit={createRevision}>
          <p className="text-sm text-slate-600">
            Correct the rejected work and raise a revision. The revision keeps the same
            base number and adds an R suffix.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From chainage">
              <input
                className={inputClass}
                value={revision.from}
                onChange={(event) => setRevision({ ...revision, from: event.target.value })}
              />
            </Field>
            <Field label="To chainage">
              <input
                className={inputClass}
                value={revision.to}
                onChange={(event) => setRevision({ ...revision, to: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              className={textareaClass}
              value={revision.description}
              onChange={(event) =>
                setRevision({ ...revision, description: event.target.value })
              }
              placeholder="What was corrected?"
            />
          </Field>
          <Button type="submit" variant="accent" disabled={busy}>
            Create revision
          </Button>
        </form>
      )}

      {user.role === 'Engineer' && rfi.status === 'Submitted' && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const date = new Date(scheduledFor);
            if (Number.isNaN(date.getTime())) {
              setError(new Error('Choose a valid inspection date and time.'));
              return;
            }
            run(
              () => rfiApi.schedule(rfi._id, rfi.version, date.toISOString()),
              'Inspection scheduled.',
            );
          }}
        >
          <Field label="Inspection date and time" hint="Must be in the future.">
            <input
              type="datetime-local"
              className={inputClass}
              value={scheduledFor}
              onChange={(event) => setScheduledFor(event.target.value)}
            />
          </Field>
          <Button type="submit" disabled={busy}>
            Schedule inspection
          </Button>
        </form>
      )}

      {user.role === 'Engineer' && rfi.status === 'Scheduled' && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => rfiApi.inspect(rfi._id, rfi.version, remarks),
              'Inspection recorded.',
            );
          }}
        >
          <Field label="Inspection remarks">
            <textarea
              className={textareaClass}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Measurements, tests, and observations."
            />
          </Field>
          <Button type="submit" disabled={busy}>
            Complete inspection
          </Button>
        </form>
      )}

      {user.role === 'Engineer' && rfi.status === 'Inspected' && (
        <div className="space-y-5">
          <Field label="Decision remarks">
            <textarea
              className={textareaClass}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Optional for approval; required for rejection."
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                run(
                  () => rfiApi.approve(rfi._id, rfi.version, remarks),
                  'RFI fully approved.',
                )
              }
            >
              Approve full range
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!rejectReason.trim()) {
                  setError(new Error('A rejection reason is required.'));
                  return;
                }
                run(
                  () => rfiApi.reject(rfi._id, rfi.version, rejectReason),
                  'RFI rejected. The contractor can raise a revision.',
                );
              }}
            >
              Reject
            </Button>
          </div>

          <Field label="Rejection reason" hint="Required when rejecting the full range.">
            <input
              className={inputClass}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="For example: density test failed."
            />
          </Field>

          <form
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            onSubmit={partialApprove}
          >
            <div>
              <p className="text-sm font-semibold text-ink">Partial approval</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Approve the acceptable stretches. Every remaining stretch becomes a Draft
                revision automatically.
              </p>
            </div>
            {partials.map((row, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  className={inputClass}
                  value={row.from}
                  onChange={(event) => {
                    const next = [...partials];
                    next[index] = { ...next[index], from: event.target.value };
                    setPartials(next);
                  }}
                  aria-label={`Approved range ${index + 1} start`}
                />
                <input
                  className={inputClass}
                  value={row.to}
                  onChange={(event) => {
                    const next = [...partials];
                    next[index] = { ...next[index], to: event.target.value };
                    setPartials(next);
                  }}
                  aria-label={`Approved range ${index + 1} end`}
                />
                <Button
                  variant="ghost"
                  disabled={partials.length === 1}
                  onClick={() => setPartials(partials.filter((_, rowIndex) => rowIndex !== index))}
                >
                  Remove
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setPartials([
                    ...partials,
                    {
                      from: formatChainage(rfi.fromM),
                      to: formatChainage(rfi.toM),
                    },
                  ])
                }
              >
                Add approved range
              </Button>
              <Button type="submit" variant="accent" size="sm" disabled={busy}>
                Save partial approval
              </Button>
            </div>
          </form>
        </div>
      )}

      {!(
        (canContractorAct && ['Draft', 'Rejected'].includes(rfi.status)) ||
        (user.role === 'Engineer' &&
          ['Submitted', 'Scheduled', 'Inspected'].includes(rfi.status))
      ) && (
        <p className="text-sm text-slate-500">
          No action is available for {user.role} while the RFI is {rfi.status}.
        </p>
      )}
    </Card>
  );
}

function RangeList({ title, ranges, tone = 'slate', revisionLinks = false }) {
  if (!ranges?.length) return null;

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</p>
      <div className="mt-2 space-y-2">
        {ranges.map((range) => (
          <div
            key={`${range.fromM}-${range.toM}-${range.revisionRfiId || ''}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm"
          >
            <span className="font-mono text-xs text-slate-700">{formatRange(range)}</span>
            <div className="flex items-center gap-2">
              {range.approvedAt && (
                <span className="text-[11px] text-slate-400">
                  {formatDate(range.approvedAt, { time: true })}
                </span>
              )}
              {revisionLinks && range.revisionRfiId && (
                <Link
                  to={`/rfis/${range.revisionRfiId._id || range.revisionRfiId}`}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {range.revisionRfiId.number || 'Open revision'}
                </Link>
              )}
              <Badge tone={tone}>{range.toM - range.fromM} m</Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function RfiDetailPage() {
  const { id } = useParams();
  const [rfi, setRfi] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [rfiResponse, revisionResponse, auditResponse] = await Promise.all([
        rfiApi.get(id),
        rfiApi.revisions(id),
        rfiApi.audit(id),
      ]);
      setRfi(rfiResponse.data);
      setRevisions(revisionResponse.data);
      setAudit(auditResponse.data);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  if (loading && !rfi) return <Spinner label="Loading RFI…" />;
  if (error && !rfi) {
    return (
      <div>
        <PageHeader title="RFI not found" />
        <ErrorAlert error={error} title="Could not load this RFI" />
        <Link to="/rfis" className="mt-4 inline-block text-sm font-semibold text-accent">
          Back to register
        </Link>
      </div>
    );
  }
  if (!rfi) return null;

  return (
    <div>
      <PageHeader
        eyebrow={rfi.packageId?.code || 'RFI'}
        title={rfi.number}
        description={`${rfi.layerId?.name || 'Layer'} · ${formatRange(rfi)}`}
        actions={
          <>
            <Badge status={rfi.status}>{rfi.status}</Badge>
            <Link to="/rfis">
              <Button variant="secondary">Back to register</Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorAlert error={error} title="Some data could not be refreshed" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          <Card title="Request">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Package
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  {rfi.packageId?.code} · {rfi.packageId?.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Layer
                </dt>
                <dd className="mt-1 text-sm text-ink">{rfi.layerId?.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Chainage
                </dt>
                <dd className="mt-1 font-mono text-xs text-ink">{formatRange(rfi)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Version
                </dt>
                <dd className="mt-1 text-sm text-ink">{rfi.version}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Created by
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  {rfi.createdBy?.name || '—'}
                  <span className="block text-xs text-slate-400">
                    {formatDate(rfi.createdAt, { time: true })}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Scheduled for
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  {rfi.scheduledFor ? formatDate(rfi.scheduledFor, { time: true }) : '—'}
                </dd>
              </div>
            </dl>

            {rfi.description && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                  {rfi.description}
                </p>
              </div>
            )}

            {(rfi.inspectionRemarks || rfi.decisionRemarks) && (
              <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                {rfi.inspectionRemarks && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Inspection remarks
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{rfi.inspectionRemarks}</p>
                  </div>
                )}
                {rfi.decisionRemarks && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Decision remarks
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{rfi.decisionRemarks}</p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <RangeList title="Approved ranges" ranges={rfi.approvedRanges} tone="green" />
              <RangeList
                title="Rejected ranges"
                ranges={rfi.rejectedRanges}
                tone="red"
                revisionLinks
              />
            </div>
          </Card>

          <Card
            title="Revisions"
            description="Each rejected stretch becomes a Draft revision under the same base number."
          >
            {revisions.length === 0 ? (
              <p className="text-sm text-slate-500">No revisions.</p>
            ) : (
              <div className="space-y-2">
                {revisions.map((revision) => (
                  <Link
                    key={revision._id}
                    to={`/rfis/${revision._id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 hover:border-slate-300"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-ink">
                        {revision.number}
                      </p>
                      <p className="text-xs text-slate-500">{formatRange(revision)}</p>
                    </div>
                    <Badge status={revision.status}>{revision.status}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card title="Audit trail" description="Append-only history for the RFI and its revisions.">
            {audit.length === 0 ? (
              <p className="text-sm text-slate-500">No audit entries.</p>
            ) : (
              <ol className="space-y-3">
                {audit.map((entry) => (
                  <li key={entry._id} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-slate-300" />
                    <div className="min-w-0">
                      <p className="text-sm text-ink">
                        <span className="font-semibold">{entry.action}</span>
                        {entry.userId?.name ? ` · ${entry.userId.name}` : ''}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(entry.timestamp, { time: true })}
                        {entry.newValue?.status ? ` · ${entry.newValue.status}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <ActionPanel rfi={rfi} onChanged={load} />

          <Card title="Workflow timestamps">
            <dl className="space-y-3 text-sm">
              {[
                ['Submitted', rfi.submittedAt, rfi.submittedBy],
                ['Scheduled', rfi.scheduledAt, rfi.scheduledBy],
                ['Inspected', rfi.inspectedAt, rfi.inspectedBy],
                ['Decision', rfi.decisionAt, rfi.decisionBy],
              ].map(([label, timestamp, actor]) => (
                <div key={label} className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="text-right text-xs text-slate-600">
                    {timestamp ? formatDate(timestamp, { time: true }) : '—'}
                    {actor?.name && (
                      <span className="block text-[11px] text-slate-400">{actor.name}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
