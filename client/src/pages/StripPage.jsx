import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { progressApi, rfiApi } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
  cn,
} from '../components/ui';
import {
  STRIP_STYLES,
  formatChainage,
  formatRange,
} from '../utils/format';

export default function StripPage() {
  const { selectedId, selectedPackage } = useWorkspace();
  const [strip, setStrip] = useState(null);
  const [rfis, setRfis] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    setSelected(null);

    Promise.all([
      progressApi.strip(selectedId),
      rfiApi.list({ packageId: selectedId, limit: 100 }),
    ])
      .then(([stripResponse, rfiResponse]) => {
        if (!active) return;
        setStrip(stripResponse.data);
        setRfis(rfiResponse.data);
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

  const rfiById = useMemo(
    () => new Map(rfis.map((rfi) => [rfi._id, rfi])),
    [rfis],
  );

  const selectedRfis = useMemo(() => {
    if (!selected) return [];
    return selected.segment.rfiIds
      .map((id) => rfiById.get(id))
      .filter(Boolean);
  }, [selected, rfiById]);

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
        eyebrow="Chainage strip"
        title="Layer status along the road"
        description="Each row covers 0+000 to 20+000. Click any stretch to list the RFIs that occupy it."
        actions={
          <Link
            to="/rfis"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Open RFI register
          </Link>
        }
      />

      <ErrorAlert error={error} title="Could not load the strip" />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          {Object.entries(STRIP_STYLES).map(([key, style]) => (
            <span key={key} className="inline-flex items-center gap-2">
              <span className={cn('h-3 w-6 rounded-sm', style.className)} />
              {style.label}
            </span>
          ))}
        </div>
      </Card>

      {loading && !strip ? (
        <div className="py-12">
          <Spinner label="Building the chainage strip…" />
        </div>
      ) : strip ? (
        <Card className="p-0">
          <div className="border-b border-slate-100 px-5 py-3">
            <div className="flex justify-between text-[11px] font-medium text-slate-400">
              <span>{formatChainage(0)}</span>
              <span>{formatChainage(strip.package.lengthM / 2)}</span>
              <span>{formatChainage(strip.package.lengthM)}</span>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {strip.layers.map((layer) => (
              <div key={layer.layerId} className="px-5 py-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-ink">
                    {layer.order}. {layer.name}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {layer.segments.length} segments
                  </p>
                </div>
                <div className="flex h-9 w-full overflow-hidden rounded-lg ring-1 ring-slate-200">
                  {layer.segments.map((segment) => {
                    const style = STRIP_STYLES[segment.status] || STRIP_STYLES.not_started;
                    const width = (segment.lengthM / strip.package.lengthM) * 100;
                    const isSelected =
                      selected?.layer.layerId === layer.layerId &&
                      selected?.segment.fromM === segment.fromM &&
                      selected?.segment.toM === segment.toM;
                    return (
                      <button
                        key={`${layer.layerId}-${segment.fromM}-${segment.toM}`}
                        type="button"
                        title={`${style.label}: ${formatRange(segment)}`}
                        onClick={() => setSelected({ layer, segment })}
                        className={cn(
                          'relative h-full border-r border-white/60 transition last:border-r-0 hover:brightness-95 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink',
                          style.className,
                          isSelected && 'ring-2 ring-inset ring-ink',
                        )}
                        style={{ width: `${width}%` }}
                      >
                        {width > 6 && (
                          <span className="absolute inset-0 flex items-center justify-center overflow-hidden px-1 text-[10px] font-medium text-white/90">
                            {formatChainage(segment.fromM)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {selected && (
        <Card
          className="mt-6"
          title={`${selected.layer.name} · ${formatRange(selected.segment)}`}
          description={`${STRIP_STYLES[selected.segment.status]?.label} · ${selected.segment.lengthM} m`}
          actions={
            <Link
              to={`/rfis?layerId=${selected.layer.layerId}`}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Filter register by layer
            </Link>
          }
        >
          {selectedRfis.length === 0 ? (
            <EmptyState
              title="No RFIs in this stretch"
              description="This stretch is not covered by a visible RFI, so it is not started."
            />
          ) : (
            <div className="space-y-2">
              {selectedRfis.map((rfi) => (
                <Link
                  key={rfi._id}
                  to={`/rfis/${rfi._id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 hover:border-slate-300"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-ink">{rfi.number}</p>
                    <p className="text-xs text-slate-500">{formatRange(rfi)}</p>
                  </div>
                  <Badge status={rfi.status}>{rfi.status}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      {selectedPackage && (
        <p className="mt-4 text-xs text-slate-400">
          {selectedPackage.code} · {selectedPackage.name} · package length{' '}
          {formatChainage(selectedPackage.lengthM)}
        </p>
      )}
    </div>
  );
}
