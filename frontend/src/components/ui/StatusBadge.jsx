import { toTitleCase } from '../../utils/titleCase';

const STATUS_VARIANTS = {
  draft: 'neutral',
  'not started': 'neutral',
  'not prepared': 'neutral',
  pending: 'warning',
  'pending review': 'warning',
  submitted: 'warning',
  'in progress': 'warning',
  ongoing: 'warning',
  approved: 'success',
  completed: 'success',
  closed: 'success',
  blocked: 'danger',
  'ready to close': 'warning',
  rejected: 'danger',
  returned: 'danger',
  pass: 'success',
  fail: 'danger',
  'awaiting review': 'warning',
  'awaiting recommendation': 'warning',
  'pending approval': 'warning',
  recommended: 'success',
  active: 'success',
  inactive: 'neutral',
  uploaded: 'success',
  missing: 'danger',
};

export function StatusBadge({ status }) {
  if (!status) {
    return <span className="text-ink-muted">—</span>;
  }

  const normalized = status.toLowerCase();
  const variant = STATUS_VARIANTS[normalized] ?? 'neutral';

  return <span className={`status-badge status-${variant}`}>{toTitleCase(status)}</span>;
}

export default StatusBadge;
