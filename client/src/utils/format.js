export function formatChainage(metres) {
  if (!Number.isInteger(metres) || metres < 0) return '—';
  return `${Math.floor(metres / 1000)}+${String(metres % 1000).padStart(3, '0')}`;
}

export function parseChainage(value) {
  const match = /^\s*(\d+)\+(\d{1,3})\s*$/.exec(value || '');
  if (!match) {
    throw new Error('Use km+m chainage, for example 12+300.');
  }
  const metres = Number(match[1]) * 1000 + Number(match[2]);
  if (!Number.isSafeInteger(metres)) {
    throw new Error('That chainage is too large.');
  }
  return metres;
}

export function formatRange(range) {
  if (!range) return '—';
  return `${formatChainage(range.fromM)} to ${formatChainage(range.toM)}`;
}

export function formatKm(metres) {
  if (typeof metres !== 'number') return '—';
  return `${(metres / 1000).toFixed(3)} km`;
}

export function formatPercent(value) {
  if (typeof value !== 'number') return '—';
  return `${value.toFixed(2)}%`;
}

export function formatDate(value, { time = false } = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function daysLabel(days) {
  if (!days) return 'On track';
  return `${days} day${days === 1 ? '' : 's'} behind`;
}

export const STATUS_STYLES = {
  Draft: 'bg-slate-100 text-slate-700 ring-slate-200',
  Submitted: 'bg-blue-50 text-blue-700 ring-blue-200',
  Scheduled: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Inspected: 'bg-amber-50 text-amber-700 ring-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-red-50 text-red-700 ring-red-200',
  'Partly Approved': 'bg-teal-50 text-teal-700 ring-teal-200',
};

export const STRIP_STYLES = {
  approved: { className: 'bg-emerald-500', label: 'Approved' },
  under_inspection: { className: 'bg-amber-400', label: 'Under inspection' },
  rejected: { className: 'bg-red-400', label: 'Rejected' },
  not_started: { className: 'bg-slate-200', label: 'Not started' },
};
