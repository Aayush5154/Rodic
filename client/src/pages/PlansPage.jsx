import { useCallback, useEffect, useMemo, useState } from 'react';
import { packageApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  PageHeader,
  Spinner,
  inputClass,
} from '../components/ui';
import { formatKm } from '../utils/format';

function defaultMonths() {
  const now = new Date();
  return Array.from({ length: 3 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

export default function PlansPage() {
  const { user } = useAuth();
  const { selectedId, selectedPackage, layers } = useWorkspace();
  const [months, setMonths] = useState([]);
  const [values, setValues] = useState({});
  const [newMonth, setNewMonth] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!selectedId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await packageApi.plans(selectedId);
      const planMonths = [...new Set(response.data.map((plan) => plan.month))].sort();
      const nextMonths = planMonths.length > 0 ? planMonths : defaultMonths();
      const nextValues = {};
      for (const layer of layers) {
        nextValues[layer._id] = {};
        for (const month of nextMonths) {
          const plan = response.data.find(
            (item) => item.layerId === layer._id && item.month === month,
          );
          nextValues[layer._id][month] = plan ? String(plan.plannedM) : '';
        }
      }
      setMonths(nextMonths);
      setValues(nextValues);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [selectedId, layers]);

  useEffect(() => {
    load();
  }, [load]);

  const layerTotals = useMemo(() => {
    const totals = {};
    for (const layer of layers) {
      totals[layer._id] = months.reduce(
        (total, month) => total + (Number(values[layer._id]?.[month]) || 0),
        0,
      );
    }
    return totals;
  }, [layers, months, values]);

  if (!['Project Manager', 'Admin'].includes(user.role)) {
    return (
      <EmptyState
        title="Project Manager or Admin only"
        description="Only a Project Manager or Admin can load the monthly plan."
      />
    );
  }

  if (!selectedId) {
    return (
      <EmptyState
        title="No package selected"
        description="Ask an Admin to assign a package to your account."
      />
    );
  }

  function setCell(layerId, month, value) {
    setValues((current) => ({
      ...current,
      [layerId]: {
        ...current[layerId],
        [month]: value,
      },
    }));
  }

  function addMonth() {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(newMonth)) {
      setError(new Error('Choose a valid month.'));
      return;
    }
    setError(null);
    if (!months.includes(newMonth)) {
      setMonths([...months, newMonth].sort());
      setValues((current) => {
        const next = { ...current };
        for (const layer of layers) {
          next[layer._id] = { ...next[layer._id], [newMonth]: '' };
        }
        return next;
      });
    }
    setNewMonth('');
  }

  async function save() {
    setSaving(true);
    setError(null);
    setNotice('');
    const plans = [];
    for (const month of months) {
      for (const layer of layers) {
        const raw = values[layer._id]?.[month];
        if (raw !== '' && raw !== undefined && raw !== null) {
          plans.push({ layerId: layer._id, month, plannedM: Number(raw) });
        }
      }
    }

    if (plans.length === 0) {
      setError(new Error('Enter at least one monthly target.'));
      setSaving(false);
      return;
    }

    try {
      await packageApi.updatePlans(selectedId, plans);
      setNotice(`Saved ${plans.length} monthly target${plans.length === 1 ? '' : 's'}.`);
      await load();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Planning"
        title="Monthly plan"
        description={
          selectedPackage
            ? `Load planned metres per layer for ${selectedPackage.code}. These targets drive the planned-versus-actual dashboard and days-behind calculation.`
            : 'Load planned metres per layer.'
        }
        actions={
          <Button variant="accent" onClick={save} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save plan'}
          </Button>
        }
      />

      <ErrorAlert error={error} title="Could not save the plan" />
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <Card
        title="Planned metres by layer and month"
        description="Values are integer metres. Set 0 to clear an existing target. Missing cells are left unchanged."
        actions={
          <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto sm:flex-nowrap">
            <input
              type="month"
              className={`${inputClass} w-full sm:w-40`}
              value={newMonth}
              onChange={(event) => setNewMonth(event.target.value)}
              aria-label="Add month"
            />
            <Button variant="secondary" size="sm" onClick={addMonth}>
              Add month
            </Button>
          </div>
        }
      >
        {loading ? (
          <Spinner label="Loading monthly plan…" />
        ) : months.length === 0 ? (
          <EmptyState title="No months configured" description="Add a month to begin." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="sticky left-0 bg-white py-2 pr-4 font-semibold">Layer</th>
                  {months.map((month) => (
                    <th key={month} className="min-w-[110px] py-2 pr-3 font-semibold">
                      {month}
                    </th>
                  ))}
                  <th className="py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {layers.map((layer) => (
                  <tr key={layer._id}>
                    <td className="sticky left-0 bg-white py-2 pr-4 font-medium text-ink">
                      {layer.order}. {layer.name}
                    </td>
                    {months.map((month) => (
                      <td key={month} className="py-2 pr-3">
                        <input
                          type="number"
                          min="0"
                          max="20000"
                          step="1"
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
                          value={values[layer._id]?.[month] ?? ''}
                          onChange={(event) => setCell(layer._id, month, event.target.value)}
                          aria-label={`${layer.name} ${month} planned metres`}
                          placeholder="—"
                        />
                      </td>
                    ))}
                    <td className="py-2 text-right text-xs font-medium text-slate-600">
                      {formatKm(layerTotals[layer._id] || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
