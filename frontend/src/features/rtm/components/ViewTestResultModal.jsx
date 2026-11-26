import { FormModal } from '../../../components/ui/FormModal';
import { StatusBadge } from '../../../components/ui/StatusBadge';

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-b border-line py-2 last:border-0">
      <span className="text-sm font-medium text-ink-muted">{label}</span>
      <span className="col-span-2 text-sm text-ink">{value || '—'}</span>
    </div>
  );
}

export function ViewTestResultModal({ open, item, onClose }) {
  if (!item) return null;

  return (
    <FormModal
      open={open}
      title="View Test Result"
      width={560}
      onCancel={onClose}
      cancelLabel="Close"
      showCancelAction
    >
      <div className="space-y-2">
        <DetailRow label="SRS Reference" value={item.srsReference} />
        <DetailRow label="Requirement" value={item.requirement} />
        <DetailRow label="Test Type" value={item.testType} />
        <DetailRow
          label="Result"
          value={item.testResult ? <StatusBadge status={item.testResult} /> : '—'}
        />
        <DetailRow label="Test Comments" value={item.testComments} />
      </div>
    </FormModal>
  );
}

export default ViewTestResultModal;
