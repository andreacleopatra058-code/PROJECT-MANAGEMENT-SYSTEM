import { Button } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { ViewModalTable } from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { notifyError } from '../../../lib/alerts';
import downloadAuthenticatedFile from '../../../lib/downloadAuthenticatedFile';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';
import { deriveActivityStatus } from '../utils/progressUtils';

function DetailField({ label, value }) {
  return (
    <div>
      <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">{label}</p>
      <p className="m-0 mt-1 text-sm text-ink">{value ?? '—'}</p>
    </div>
  );
}

export function ViewActivityModal({ open, activity, onCancel }) {
  if (!activity) return null;

  const status = deriveActivityStatus(activity.actualStart, activity.actualEnd);
  const documents = (activity.documents ?? []).filter((document) => document.fileName);

  const handleView = (document) => {
    if (!document.downloadPath) return notifyError('Document download path is unavailable.');
    requestAuthenticatedDocumentView({
      url: document.downloadPath,
      fileName: document.fileName ?? document.name,
      title: document.name ?? 'Document',
    });
  };

  const handleDownload = async (document) => {
    if (!document.downloadPath) return notifyError('Document download path is unavailable.');
    try {
      await downloadAuthenticatedFile(document.downloadPath, document.fileName ?? document.name);
    } catch (error) {
      notifyError(error.message || 'Failed To Download Document.');
    }
  };

  return (
    <FormModal
      open={open}
      title="View Activity Progress"
      width={640}
      onCancel={onCancel}
      cancelLabel="Close"
      showCancelAction
    >
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <DetailField label="Activity" value={activity.name} />
          <DetailField label="Expected Deliverable" value={activity.deliverable} />
          <DetailField label="Responsible Person" value={activity.responsible} />
          <div>
            <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">Status</p>
            <div className="mt-1">
              <StatusBadge status={status} />
            </div>
          </div>
          <DetailField label="Planned Start" value={formatDate(activity.plannedStart)} />
          <DetailField label="Planned End" value={formatDate(activity.plannedEnd)} />
          <DetailField label="Actual Start" value={formatDate(activity.actualStart)} />
          <DetailField label="Actual End" value={formatDate(activity.actualEnd)} />
        </div>

        <section>
          <h3 className="m-0 mb-2 text-sm font-bold tracking-wider text-ink-muted">Documents</h3>
          <ViewModalTable
            columns={[
              { title: 'Document Name', dataIndex: 'name', key: 'name' },
              {
                title: 'File',
                dataIndex: 'fileName',
                key: 'fileName',
                render: (value) => value || '—',
              },
              {
                title: 'Action',
                key: 'actions',
                width: 160,
                render: (_, record) => (
                  <div className="flex gap-2">
                    <Button
                      size="small"
                      onClick={() => handleView(record)}
                    >
                      View
                    </Button>
                    <Button
                      size="small"
                      onClick={() => handleDownload(record)}
                    >
                      Download
                    </Button>
                  </div>
                ),
              },
            ]}
            data={documents}
            emptyText="No documents uploaded."
          />
        </section>
      </div>
    </FormModal>
  );
}

export default ViewActivityModal;
