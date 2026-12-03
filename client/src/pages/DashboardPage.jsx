import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { progressApi } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Badge,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
  StatCard,
  cn,
} from '../components/ui';
import {
  daysLabel,
  formatDate,
  formatKm,
  formatPercent,
  formatRange,
} from '../utils/format';

export default function DashboardPage() {
  const { selectedId, selectedPackage, loading: workspaceLoading } = useWorkspace();
  const [progress, setProgress] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [stuck, setStuck] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeLayer, setActiveLayer] = useState('');

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      progressApi.package(selectedId),
      progressApi.monthly(selectedId),
      progressApi.stuck(selectedId),
    ])
      .then(([progressResponse, monthlyResponse, stuckResponse]) => {
        if (!active) return;
        setProgress(progressResponse.data);
        setMonthly(monthlyResponse.data);
        setStuck(stuckResponse.data);
        const withPlan = monthlyResponse.data.layers.find((layer) =>
          layer.series.some((point) => point.cumulativePlannedM > 0),
        );
        setActiveLayer(withPlan?.name || monthlyResponse.data.layers[0]?.name || '');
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

  const activeMonthly = useMemo(
    () => monthly?.layers.find((layer) => layer.name === activeLayer) || null,
    [monthly, activeLayer],
  );

  const totals = useMemo(() => {
    if (!progress) return null;
    const complete = progress.layers.filter((layer) => layer.progressPercent >= 100).length;
    const maxBehind = monthly
      ? Math.max(0, ...monthly.layers.map((layer) => layer.daysBehind))
      : 0;
    return {
      approvedKm: progress.totals.approvedLayerKm,
      complete,
      maxBehind,
      stuckCount: stuck?.stuckStretches.length || 0,
      delayedCount: stuck?.delayedInspections.length || 0,
    };
  }, [progress, monthly, stuck]);

  if (workspaceLoading) return <Spinner label="Loading package…" />;

  if (!selectedId) {
    return (
      <EmptyState
        title="No package assigned"
        description="Ask an Admin to assign a package to your account before using the dashboard."
      />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Progress monitoring"
        title={selectedPackage ? `${selectedPackage.code} · ${selectedPackage.name}` : 'Dashboard'}
        description="Actual progress comes only from engineer-approved chainage. Submitted, scheduled, inspected, rejected, and draft work is excluded."
        actions={
          <Link
            to="/rfis"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Open RFI register
          </Link>
        }
      />

      <ErrorAlert error={error} title="Could not load progress" />

      {loading && !progress && (
        <div className="py-12">
          <Spinner label="Calculating approved progress…" />
        </div>
      )}

      {progress && totals && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Approved layer-metres"
              value={`${totals.approvedKm.toFixed(3)} km`}
              detail={`Across ${progress.layers.length} layers`}
            />
            <StatCard
              label="Layers complete"
              value={`${totals.complete} / ${progress.layers.length}`}
              detail="100% of the 20 km package"
              tone="green"
            />
            <StatCard
              label="Worst days behind"
              value={totals.maxBehind ? `${totals.maxBehind} days` : 'On track'}
              detail="Earliest missed monthly target"
              tone={totals.maxBehind ? 'red' : 'green'}
            />
            <StatCard
              label="Stuck stretches"
              value={totals.stuckCount}
              detail="Lower layer approved 30+ days ago"
              tone={totals.stuckCount ? 'amber' : 'green'}
            />
            <StatCard
              label="Delayed inspections"
              value={totals.delayedCount}
              detail="Submitted more than 48 hours ago"
              tone={totals.delayedCount ? 'red' : 'green'}
            />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card
              title="Planned versus actual cumulative progress"
              description="Monthly plan loaded by the Project Manager against approved chainage."
              actions={
                <select
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium"
                  value={activeLayer}
                  onChange={(event) => setActiveLayer(event.target.value)}
                >
                  {monthly?.layers.map((layer) => (
                    <option key={layer.name} value={layer.name}>
                      {layer.name}
                    </option>
                  ))}
                </select>
              }
            >
              {!activeMonthly || activeMonthly.series.length === 0 ? (
                <EmptyState
                  title="No monthly plan yet"
                  description="A Project Manager can load planned kilometres per layer."
                />
              ) : (
                <>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={activeMonthly.series}
                        margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={{ stroke: '#cbd5e1' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                          unit=" km"
                        />
                        <Tooltip
                          formatter={(value, name) => [
                            `${Number(value).toFixed(3)} km`,
                            name,
                          ]}
                          labelStyle={{ fontSize: 12 }}
                          contentStyle={{ borderRadius: 10, fontSize: 12 }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Line
                          type="monotone"
                          dataKey="cumulativePlannedKm"
                          name="Planned"
                          stroke="#94a3b8"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="cumulativeActualKm"
                          name="Actual approved"
                          stroke="#0f766e"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <Badge tone={activeMonthly.daysBehind ? 'red' : 'green'}>
                      {daysLabel(activeMonthly.daysBehind)}
                    </Badge>
                    <span>
                      Approved {formatKm(activeMonthly.approvedM)} · Plan shortfall{' '}
                      {formatKm(activeMonthly.behindByM)}
                    </span>
                  </div>
                </>
              )}
            </Card>

            <Card title="Layer progress" description="Approved length and curing configuration.">
              <div className="space-y-4">
                {progress.layers.map((layer) => {
                  const monthlyLayer = monthly?.layers.find(
                    (item) => item.name === layer.name,
                  );
                  return (
                    <div key={layer.layerId}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-ink">
                          {layer.order}. {layer.name}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatKm(layer.approvedM)} · {formatPercent(layer.progressPercent)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            layer.progressPercent >= 100 ? 'bg-emerald-500' : 'bg-ink',
                          )}
                          style={{ width: `${Math.min(100, layer.progressPercent)}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Curing {layer.curingHours} h</span>
                        <span>
                          {monthlyLayer?.daysBehind
                            ? `${monthlyLayer.daysBehind} days behind`
                            : 'On track'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card
              title="Stuck stretches"
              description="Lower layer approved over 30 days ago with no next-layer work."
              actions={
                <Link to="/stuck" className="text-xs font-semibold text-accent hover:underline">
                  View all
                </Link>
              }
            >
              {stuck?.stuckStretches.length ? (
                <div className="space-y-2">
                  {stuck.stuckStretches.slice(0, 4).map((stretch) => (
                    <div
                      key={`${stretch.layerId}-${stretch.fromM}-${stretch.toM}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {stretch.layerName} → {stretch.nextLayerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatRange(stretch)} · {stretch.daysSinceApproval} days since approval
                        </p>
                      </div>
                      <Badge tone="amber">{formatKm(stretch.lengthM)}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No stuck stretches"
                  description="Every old approval has next-layer work covering it."
                />
              )}
            </Card>

            <Card
              title="Delayed inspections"
              description="Submitted RFIs waiting more than 48 hours for an inspection."
              actions={
                <Link to="/stuck" className="text-xs font-semibold text-accent hover:underline">
                  View all
                </Link>
              }
            >
              {stuck?.delayedInspections.length ? (
                <div className="space-y-2">
                  {stuck.delayedInspections.slice(0, 4).map((inspection) => (
                    <Link
                      key={inspection.rfiId}
                      to={`/rfis/${inspection.rfiId}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 hover:border-slate-300"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">{inspection.number}</p>
                        <p className="text-xs text-slate-500">
                          {inspection.layerName} · {formatRange(inspection)}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge tone="red">{inspection.hoursWaiting} h</Badge>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDate(inspection.submittedAt, { time: true })}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No delayed inspections"
                  description="All submitted RFIs are inside the 48-hour window."
                />
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
