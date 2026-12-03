import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { rfiApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Button,
  Card,
  ErrorAlert,
  Field,
  PageHeader,
  inputClass,
  selectClass,
  textareaClass,
} from '../components/ui';
import { formatChainage, parseChainage } from '../utils/format';

export default function NewRfiPage() {
  const { user } = useAuth();
  const { selectedPackage, layers, selectedId } = useWorkspace();
  const navigate = useNavigate();
  const [layerId, setLayerId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user.role !== 'Contractor') {
    return (
      <Card title="Contractor only">
        <p className="text-sm text-slate-600">
          Only a Contractor can raise an RFI. Engineers inspect and decide, while the
          Project Manager loads the monthly plan.
        </p>
      </Card>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    const nextErrors = {};

    if (!layerId) nextErrors.layerId = 'Select a layer.';

    let fromM;
    let toM;
    try {
      fromM = parseChainage(from);
    } catch (parseError) {
      nextErrors.from = parseError.message;
    }
    try {
      toM = parseChainage(to);
    } catch (parseError) {
      nextErrors.to = parseError.message;
    }

    if (fromM !== undefined && toM !== undefined) {
      if (fromM >= toM) nextErrors.to = 'End chainage must be greater than start.';
      if (selectedPackage && toM > selectedPackage.lengthM) {
        nextErrors.to = `Chainage cannot exceed ${formatChainage(selectedPackage.lengthM)}.`;
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await rfiApi.create({
        packageId: selectedId,
        layerId,
        fromM,
        toM,
        description,
      });
      navigate(`/rfis/${response.data._id}`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="New request"
        title="Raise an RFI"
        description={
          selectedPackage
            ? `Package ${selectedPackage.code} runs from 0+000 to ${formatChainage(
                selectedPackage.lengthM,
              )}. The layer below must be approved and cured over the whole range.`
            : 'Select a package first.'
        }
        actions={
          <Link to="/rfis">
            <Button variant="secondary">Back to register</Button>
          </Link>
        }
      />

      <Card>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <Field label="Layer" htmlFor="layer" error={fieldErrors.layerId}>
            <select
              id="layer"
              className={selectClass}
              value={layerId}
              onChange={(event) => setLayerId(event.target.value)}
            >
              <option value="">Select a layer…</option>
              {layers.map((layer) => (
                <option key={layer._id} value={layer._id}>
                  {layer.order}. {layer.name} (curing {layer.curingHours} h)
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="From chainage"
              htmlFor="from"
              hint="km+m, for example 12+300"
              error={fieldErrors.from}
            >
              <input
                id="from"
                className={inputClass}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                placeholder="10+000"
              />
            </Field>
            <Field
              label="To chainage"
              htmlFor="to"
              hint="Exclusive end, for example 10+500"
              error={fieldErrors.to}
            >
              <input
                id="to"
                className={inputClass}
                value={to}
                onChange={(event) => setTo(event.target.value)}
                placeholder="10+500"
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="description" hint="Optional, up to 2000 characters.">
            <textarea
              id="description"
              className={textareaClass}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the work completed and what should be inspected."
            />
          </Field>

          <ErrorAlert error={error} title="Could not create the RFI" />

          <div className="flex justify-end gap-2">
            <Link to="/rfis">
              <Button variant="secondary">Cancel</Button>
            </Link>
            <Button type="submit" variant="accent" disabled={submitting}>
              {submitting ? 'Creating…' : 'Create draft'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
