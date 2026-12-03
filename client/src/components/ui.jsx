import { motion } from 'framer-motion';
import { STATUS_STYLES } from '../utils/format';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

const BUTTON_VARIANTS = {
  primary:
    'bg-ink text-white shadow-sm hover:bg-slate-800 focus-visible:outline-ink',
  secondary:
    'border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-slate-400',
  danger: 'bg-red-700 text-white shadow-sm hover:bg-red-800 focus-visible:outline-red-700',
  accent: 'bg-accent text-white shadow-sm hover:bg-amber-800 focus-visible:outline-accent',
  ghost: 'text-slate-600 hover:bg-slate-100 focus-visible:outline-slate-400',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Card({ title, description, actions, children, className, bodyClassName }) {
  return (
    <section
      className={cn(
        'rounded-xl border border-slate-200 bg-white shadow-soft',
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div>
            {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
            {description && <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Badge({ children, status, tone = 'slate', className }) {
  const styles = status
    ? STATUS_STYLES[status] || STATUS_STYLES.Draft
    : {
        slate: 'bg-slate-100 text-slate-700 ring-slate-200',
        green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
        red: 'bg-red-50 text-red-800 ring-red-200',
        amber: 'bg-amber-50 text-amber-800 ring-amber-200',
        blue: 'bg-blue-50 text-blue-800 ring-blue-200',
      }[tone] || 'bg-slate-100 text-slate-700 ring-slate-200';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        styles,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, hint, error, htmlFor, children, className }) {
  return (
    <label htmlFor={htmlFor} className={cn('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-ink focus:ring-4 focus:ring-slate-900/5 disabled:bg-slate-50 disabled:text-slate-500';

export const selectClass = inputClass;

export const textareaClass = cn(inputClass, 'min-h-[88px] resize-y');

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center gap-3 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-ink" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
        </svg>
      </span>
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ error, title = 'Something went wrong' }) {
  if (!error) return null;

  const issues = error.details?.issues;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{error.message}</p>
      {error.code && (
        <p className="mt-1 font-mono text-[11px] uppercase tracking-wide text-red-600">
          {error.code}
        </p>
      )}
      {Array.isArray(issues) && issues.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
          {issues.map((issue) => (
            <li key={`${issue.path}-${issue.message}`}>
              {issue.path ? `${issue.path}: ` : ''}
              {issue.message}
            </li>
          ))}
        </ul>
      )}
      {Array.isArray(error.details?.missingRanges) && (
        <p className="mt-2 text-xs">
          {error.details.lowerLayer
            ? `${error.details.lowerLayer} is not ready on: `
            : 'Missing stretches: '}
          <span className="font-mono">{error.details.missingRanges.join(', ')}</span>
        </p>
      )}
    </div>
  );
}

const STAT_TONES = {
  slate: { value: 'text-ink', icon: 'bg-slate-100 text-slate-600 border-slate-200' },
  green: { value: 'text-emerald-800', icon: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  red: { value: 'text-red-800', icon: 'bg-red-50 text-red-700 border-red-200' },
  amber: { value: 'text-amber-800', icon: 'bg-amber-50 text-amber-700 border-amber-200' },
  blue: { value: 'text-blue-800', icon: 'bg-blue-50 text-blue-700 border-blue-200' },
};

export function StatCard({ label, value, detail, tone = 'slate', icon }) {
  const styles = STAT_TONES[tone] || STAT_TONES.slate;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
              styles.icon,
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className={cn('mt-3 text-2xl font-semibold tracking-tight', styles.value)}>
        {value}
      </p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </div>
  );
}

export function Reveal({ children, delay = 0, className }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export function SectionLabel({ children, className }) {
  return (
    <p
      className={cn(
        'text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500',
        className,
      )}
    >
      {children}
    </p>
  );
}
