import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { progressApi } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
} from '../components/ui';
import { formatDate, formatKm, formatRange } from '../utils/format';

export default function StuckPage() {
  const { selectedId } = useWorkspace();
  const [stuck, setStuck] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    setLoading(true);
    setError(null);

    progressApi
      .stuck(selectedId)
      .then((response) => {
        if (active) setStuck(response.data);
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
  }, [selectedId]);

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
        eyebrow="Attention needed"
        title="Stuck work and delayed inspections"
        description="A stretch is stuck when the layer below was approved over 30 days ago and the next layer has not started. An RFI is delayed after 48 hours without inspection."
      />

      <ErrorAlert error={error} title="Could not load stuck work" />

      {loading && !stuck ? (
        <div className="py-12">
          <Spinner label="Checking stuck stretches…" />
        </div>
      ) : stuck ? (
        <div className="space-y-6">
          <Card
            title="Stuck stretches"
            description={`${stuck.stuckStretches.length} stretch${
              stuck.stuckStretches.length === 1 ? '' : 'es'
            } with no next-layer work.`}
          >
            {stuck.stuckStretches.length === 0 ? (
              <EmptyState
                title="Nothing stuck"
                description="Every lower-layer approval older than 30 days has next-layer work."
              />
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="min-w-full divide-y divide-slate-100 text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-semibold">Lower layer</th>
                      <th className="hidden py-2 pr-4 font-semibold sm:table-cell">Next layer</th>
                      <th className="py-2 pr-4 font-semibold">Stretch</th>
                      <th className="py-2 pr-4 font-semibold">Length</th>
                      <th className="hidden py-2 pr-4 font-semibold lg:table-cell">Approved</th>
                      <th className="py-2 font-semibold">Waiting</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stuck.stuckStretches.map((stretch) => (
                      <tr key={`${stretch.layerId}-${stretch.fromM}-${stretch.toM}`}>
                        <td className="py-3 pr-4 font-medium text-ink">
                          {stretch.layerName}
                        </td>
                        <td className="hidden py-3 pr-4 text-slate-600 sm:table-cell">
                          {stretch.nextLayerName}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                          {formatRange(stretch)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-600">
                          {formatKm(stretch.lengthM)}
                        </td>
                        <td className="hidden py-3 pr-4 text-xs text-slate-500 lg:table-cell">
                          {formatDate(stretch.approvedAt)}
                        </td>
                        <td className="py-3">
                          <Badge tone="amber">{stretch.daysSinceApproval} days</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-slate-100 sm:hidden">
                {stuck.stuckStretches.map((stretch) => (
                  <li
                    key={`m-${stretch.layerId}-${stretch.fromM}-${stretch.toM}`}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {stretch.layerName} → {stretch.nextLayerName}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        {formatRange(stretch)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatKm(stretch.lengthM)} · approved {formatDate(stretch.approvedAt)}
                      </p>
                    </div>
                    <Badge tone="amber" className="shrink-0">
                      {stretch.daysSinceApproval} days
                    </Badge>
                  </li>
                ))}
              </ul>
              </>
            )}
          </Card>

          <Card
            title="Delayed inspections"
            description={`${stuck.delayedInspections.length} submitted RFI${
              stuck.delayedInspections.length === 1 ? '' : 's'
            } waiting more than 48 hours.`}
          >
            {stuck.delayedInspections.length === 0 ? (
              <EmptyState
                title="No delayed inspections"
                description="Every submitted RFI is inside the 48-hour inspection window."
              />
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="min-w-full divide-y divide-slate-100 text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-semibold">RFI</th>
                      <th className="hidden py-2 pr-4 font-semibold sm:table-cell">Layer</th>
                      <th className="py-2 pr-4 font-semibold">Stretch</th>
                      <th className="hidden py-2 pr-4 font-semibold lg:table-cell">Submitted</th>
                      <th className="py-2 pr-4 font-semibold">Waiting</th>
                      <th className="py-2 font-semibold" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stuck.delayedInspections.map((inspection) => (
                      <tr key={inspection.rfiId}>
                        <td className="py-3 pr-4">
                          <Link
                            to={`/rfis/${inspection.rfiId}`}
                            className="font-mono text-xs font-semibold text-ink hover:text-accent"
                          >
                            {inspection.number}
                          </Link>
                        </td>
                        <td className="hidden py-3 pr-4 text-slate-600 sm:table-cell">
                          {inspection.layerName}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                          {formatRange(inspection)}
                        </td>
                        <td className="hidden py-3 pr-4 text-xs text-slate-500 lg:table-cell">
                          {formatDate(inspection.submittedAt, { time: true })}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge tone="red">{inspection.hoursWaiting} h</Badge>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            to={`/rfis/${inspection.rfiId}`}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-slate-100 sm:hidden">
                {stuck.delayedInspections.map((inspection) => (
                  <li
                    key={`m-${inspection.rfiId}`}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/rfis/${inspection.rfiId}`}
                        className="font-mono text-xs font-semibold text-ink hover:text-accent"
                      >
                        {inspection.number}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">{inspection.layerName}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        {formatRange(inspection)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Submitted {formatDate(inspection.submittedAt, { time: true })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge tone="red">{inspection.hoursWaiting} h</Badge>
                      <Link
                        to={`/rfis/${inspection.rfiId}`}
                        className="mt-2 block text-xs font-semibold text-accent hover:underline"
                      >
                        Inspect
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
              </>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
