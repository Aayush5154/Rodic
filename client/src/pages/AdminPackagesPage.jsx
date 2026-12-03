import { useEffect, useState } from 'react';
import { packageApi } from '../api/endpoints';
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
} from '../components/ui';
import { formatChainage } from '../utils/format';

export default function AdminPackagesPage() {
  const { user } = useAuth();
  const {
    packages,
    selectedId,
    selectedPackage,
    layers,
    selectPackage,
    refreshPackages,
  } = useWorkspace();
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [curing, setCuring] = useState({});
  const [newPackage, setNewPackage] = useState({ code: '', name: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!selectedPackage) return;
    setName(selectedPackage.name);
    setIsActive(selectedPackage.isActive);
    setCuring(
      Object.fromEntries(
        (selectedPackage.layers || []).map((layer) => [layer._id, String(layer.curingHours)]),
      ),
    );
  }, [selectedPackage]);

  if (user.role !== 'Admin') {
    return <EmptyState title="Admin only" description="Package setup is restricted to Admins." />;
  }

  async function savePackage(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await packageApi.update(selectedId, { name, isActive });
      await refreshPackages();
      setNotice('Package details saved.');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function saveCuring(layer) {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await packageApi.updateLayer(selectedId, layer._id, {
        curingHours: Number(curing[layer._id]),
      });
      await refreshPackages();
      setNotice(`${layer.name} curing hours saved.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function createPackage(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const response = await packageApi.create(newPackage);
      setNewPackage({ code: '', name: '' });
      await refreshPackages();
      selectPackage(response.data._id);
      setNotice('Package created with all six layers.');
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
        title="Packages and layers"
        description="Each package is a fixed 20 km stretch with six layers in construction order. Curing hours apply to the layer below."
      />

      <ErrorAlert error={error} title="Package update failed" />
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="Selected package" description={`${packages.length} package(s) available.`}>
            {!selectedPackage ? (
              <Spinner label="Loading package…" />
            ) : (
              <form className="space-y-4" onSubmit={savePackage}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Code">
                    <input className={inputClass} value={selectedPackage.code} disabled />
                  </Field>
                  <Field label="Length">
                    <input
                      className={inputClass}
                      value={`${formatChainage(0)} to ${formatChainage(selectedPackage.lengthM)}`}
                      disabled
                    />
                  </Field>
                </div>
                <Field label="Name">
                  <input
                    className={inputClass}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(event) => setIsActive(event.target.checked)}
                  />
                  Package is active
                </label>
                <Button type="submit" disabled={busy}>
                  Save package
                </Button>
              </form>
            )}
          </Card>

          <Card
            title="Layer curing configuration"
            description="Variant A: the next layer can be requested only after this many hours from approval of the layer below."
          >
            <div className="space-y-3">
              {layers.map((layer) => (
                <div
                  key={layer._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {layer.order}. {layer.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Waiting time applied when {layer.name} is the lower layer
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="8760"
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                      value={curing[layer._id] ?? '0'}
                      onChange={(event) =>
                        setCuring({ ...curing, [layer._id]: event.target.value })
                      }
                      aria-label={`${layer.name} curing hours`}
                    />
                    <span className="text-xs text-slate-500">hours</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => saveCuring(layer)}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Packages">
            <div className="space-y-2">
              {packages.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => selectPackage(item._id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${
                    item._id === selectedId
                      ? 'border-ink bg-ink text-white'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span>
                    <span className="font-mono text-xs font-semibold">{item.code}</span>
                    <span className="block text-xs opacity-70">{item.name}</span>
                  </span>
                  <Badge tone={item.isActive ? 'green' : 'slate'}>
                    {item.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </button>
              ))}
            </div>
          </Card>

          <Card title="Create package" description="A new package always starts with six layers and zero curing hours.">
            <form className="space-y-3" onSubmit={createPackage}>
              <Field label="Code">
                <input
                  className={inputClass}
                  value={newPackage.code}
                  onChange={(event) =>
                    setNewPackage({ ...newPackage, code: event.target.value })
                  }
                  placeholder="PKG-2"
                />
              </Field>
              <Field label="Name">
                <input
                  className={inputClass}
                  value={newPackage.name}
                  onChange={(event) =>
                    setNewPackage({ ...newPackage, name: event.target.value })
                  }
                  placeholder="Package 2"
                />
              </Field>
              <Button type="submit" variant="accent" disabled={busy}>
                Create package
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
