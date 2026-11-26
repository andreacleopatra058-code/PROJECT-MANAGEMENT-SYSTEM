import { FormModal } from '../../../components/ui/FormModal';
import { formatDate } from '../../../utils/dates';

export function RtmViewRemarksModal({ open, requirement, onClose }) {
  if (!requirement) return null;

  return (
    <FormModal
      open={open}
      title="View Remarks"
      width={560}
      onCancel={onClose}
      cancelLabel="Close"
      showCancelAction
    >
      <div className="space-y-3">
        <p className="m-0 text-sm text-ink-muted">
          Requirement: <span className="font-medium text-ink">{requirement.requirement}</span>
        </p>

        {requirement.remarksHistory?.length > 0 ? (
          <ul className="m-0 list-none space-y-3">
            {requirement.remarksHistory.map((entry) => (
              <li
                key={`${entry.date}-${entry.author}-${entry.text}`}
                className="rounded-lg border border-line bg-paper p-3"
              >
                <p className="m-0 text-xs font-medium text-ink-muted">
                  {formatDate(entry.date)} · {entry.author}
                </p>
                <p className="m-0 mt-1 text-sm text-ink">{entry.text}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-ink-muted">No Remarks Recorded.</p>
        )}
      </div>
    </FormModal>
  );
}

export default RtmViewRemarksModal;
