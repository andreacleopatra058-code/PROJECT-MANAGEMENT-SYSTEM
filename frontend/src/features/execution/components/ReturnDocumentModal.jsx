import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import validateRemarks from '../../../utils/validateRemarks';

export function ReturnDocumentModal({ open, document, onCancel, onReturn, loading }) {
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setComment('');
      setError('');
    }
  }, [open, document]);

  if (!document) return null;

  return (
    <FormModal
      open={open}
      title="Return Document"
      width={480}
      onCancel={onCancel}
      loading={loading}
      primaryAction={{
        label: 'Return Document',
        danger: true,
        disabled: Boolean(validateRemarks(comment)),
        onClick: () => {
          const validationError = validateRemarks(comment);
          setError(validationError);
          if (!validationError) onReturn(comment.trim());
        },
      }}
    >
      <div className="space-y-4">
        <div>
          <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">Document Name</p>
          <p className="m-0 mt-1 text-sm text-ink">{document.fileName || document.name}</p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Remarks *
          </label>
          <Input.TextArea
            rows={3}
            placeholder="Explain why the document is being returned..."
            value={comment}
            status={error ? 'error' : undefined}
            onChange={(event) => {
              setComment(event.target.value);
              if (error) setError('');
            }}
          />
          {error && <p className="m-0 mt-1 text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </FormModal>
  );
}

export default ReturnDocumentModal;
