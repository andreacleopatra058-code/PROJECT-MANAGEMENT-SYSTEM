import { useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import { Upload } from 'lucide-react';
import { FormModal } from '../../../components/ui/FormModal';
import { DateField } from '../../../components/ui/DateField';
import { ViewModalTable, ViewRemarksField } from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import validateRemarks from '../../../utils/validateRemarks';
import downloadAuthenticatedFile from '../../../lib/downloadAuthenticatedFile';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';
import {
  deriveActivityStatus,
  validateActualEnd,
  validateActualStart,
} from '../utils/progressUtils';

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.xlsx'];

function ReadOnlyField({ label, value }) {
  return (
    <div>
      <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">{label}</p>
      <p className="m-0 mt-1 text-sm text-ink">{value || '—'}</p>
    </div>
  );
}

export function UpdateProgressModal({
  open,
  activity,
  onCancel,
  onSave,
  onUpload,
  loading,
}) {
  const inputRef = useRef(null);
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [newRemark, setNewRemark] = useState('');
  const [startError, setStartError] = useState('');
  const [endError, setEndError] = useState('');
  const [remarkError, setRemarkError] = useState('');
  const [uploadTargetId, setUploadTargetId] = useState(null);
  const [pendingDocumentId, setPendingDocumentId] = useState(null);

  const requiresStartDate = !activity?.actualStart;
  const derivedStatus = deriveActivityStatus(actualStart, actualEnd);

  useEffect(() => {
    if (open && activity) {
      setActualStart(activity.actualStart ?? '');
      setActualEnd(activity.actualEnd ?? '');
      setNewRemark('');
      setStartError('');
      setEndError('');
      setRemarkError('');
      setUploadTargetId(null);
      setPendingDocumentId(null);
    }
  }, [open, activity?.id]);

  const handleSave = () => {
    const startValidation = validateActualStart(
      actualStart,
      activity.plannedStart,
      requiresStartDate
    );
    const endValidation = validateActualEnd(actualEnd, actualStart);
    const nextRemarkError = validateRemarks(newRemark);

    setStartError(startValidation);
    setEndError(endValidation);
    setRemarkError(nextRemarkError);

    if (startValidation || endValidation || nextRemarkError) return;

    onSave({
      actualStart: actualStart || null,
      actualEnd: actualEnd || null,
      newRemark,
    });
  };

  const handleView = (document) => {
    if (!document.downloadPath) {
      notifySuccess(`View simulated — ${document.fileName ?? document.name}`);
      return;
    }

    requestAuthenticatedDocumentView({
      url: document.downloadPath,
      fileName: document.fileName ?? document.name,
      title: document.name ?? 'Document',
    });
  };

  const handleDownload = async (document) => {
    if (!document.downloadPath) {
      notifySuccess(`Download simulated — ${document.fileName ?? document.name}`);
      return;
    }

    try {
      await downloadAuthenticatedFile(document.downloadPath, document.fileName ?? document.name);
    } catch (error) {
      notifyError(error.message || 'Failed To Download Document.');
    }
  };

  const triggerUpload = (documentId) => {
    setPendingDocumentId(documentId);
    inputRef.current?.click();
  };

  const handleFileSelect = async (documentId, file) => {
    if (!file) return;

    const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      notifyError('Only PDF, DOCX, and XLSX Files Are Supported.');
      return;
    }

    setUploadTargetId(documentId);
    try {
      const nextRemarkError = validateRemarks(newRemark);
      setRemarkError(nextRemarkError);
      if (nextRemarkError) return;

      await onUpload?.(documentId, file, newRemark.trim());
      notifySuccess('Document Uploaded.');
    } finally {
      setUploadTargetId(null);
    }
  };

  if (!activity) return null;

  const isValid =
    !validateActualStart(actualStart, activity.plannedStart, requiresStartDate) &&
    !validateActualEnd(actualEnd, actualStart) &&
    !validateRemarks(newRemark);

  return (
    <FormModal
      open={open}
      title="Update Activity Progress"
      width={720}
      onCancel={onCancel}
      loading={loading}
      cancelLabel="Close"
      primaryAction={{
        label: 'Save',
        onClick: handleSave,
        disabled: !isValid,
      }}
    >
      <div className="space-y-4">
        <div className="grid gap-4 rounded-lg border border-line bg-paper p-4 md:grid-cols-2">
          <ReadOnlyField label="Activity" value={activity.name} />
          <ReadOnlyField label="Expected Deliverable" value={activity.deliverable} />
          <ReadOnlyField label="Responsible Person" value={activity.responsible} />
          <ReadOnlyField label="Planned Start" value={formatDate(activity.plannedStart)} />
          <ReadOnlyField label="Planned End" value={formatDate(activity.plannedEnd)} />
          <div>
            <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">Status</p>
            <div className="mt-1">
              <StatusBadge status={derivedStatus} />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Actual Start Date *</label>
          <DateField
            value={actualStart}
            onChange={(value) => {
              setActualStart(value);
              setStartError(validateActualStart(value, activity.plannedStart, requiresStartDate));
              if (!value) setActualEnd('');
            }}
          />
          {startError && <p className="m-0 mt-1 text-xs text-red-600">{startError}</p>}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Actual End Date</label>
          <DateField
            value={actualEnd}
            disabled={!actualStart}
            onChange={(value) => {
              setActualEnd(value);
              setEndError(validateActualEnd(value, actualStart));
            }}
          />
          {endError && <p className="m-0 mt-1 text-xs text-red-600">{endError}</p>}
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-ink">Required Documents</p>
          <ViewModalTable
            columns={[
              { title: 'Required Document', dataIndex: 'name', key: 'name' },
              {
                title: 'Status',
                dataIndex: 'status',
                key: 'status',
                width: 120,
                render: (value) => <StatusBadge status={value} />,
              },
              {
                title: 'Action',
                key: 'actions',
                width: 200,
                render: (_, record) =>
                  record.status === 'Uploaded' || record.status === 'Returned' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="small" onClick={() => handleView(record)}>
                        View
                      </Button>
                      <Button size="small" onClick={() => handleDownload(record)}>
                        Download
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="small"
                      type="primary"
                      icon={<Upload className="h-3.5 w-3.5" />}
                      loading={loading && uploadTargetId === record.id}
                      onClick={() => triggerUpload(record.id)}
                    >
                      Upload
                    </Button>
                  ),
              },
            ]}
            data={activity.documents ?? []}
            emptyText="No required documents."
          />
        </div>

        <ViewRemarksField
          value={newRemark}
          required
          placeholder="Enter remarks about this progress update..."
          error={remarkError}
          onChange={(value) => {
            setNewRemark(value);
            if (remarkError) setRemarkError('');
          }}
        />

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (pendingDocumentId) {
              handleFileSelect(pendingDocumentId, file);
            }
            setPendingDocumentId(null);
            event.target.value = '';
          }}
        />
      </div>
    </FormModal>
  );
}

export default UpdateProgressModal;
