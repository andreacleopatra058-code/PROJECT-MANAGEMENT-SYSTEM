import { useState } from 'react';
import { Alert, Button } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { ViewModalTable } from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ReturnDocumentModal } from './ReturnDocumentModal';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import downloadAuthenticatedFile from '../../../lib/downloadAuthenticatedFile';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';

export function ViewDocumentsModal({ open, activity, onCancel, onReturn, loading }) {
  const [returnTarget, setReturnTarget] = useState(null);

  if (!activity) return null;

  const handleReturn = async (comment) => {
    if (!returnTarget) return;
    try {
      await onReturn(returnTarget.id, comment);
      notifySuccess('Document Returned.');
      setReturnTarget(null);
    } catch {
      notifyError('Failed To Return Document.');
    }
  };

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
    <>
      <FormModal
        open={open}
        title="View Documents"
        width={720}
        onCancel={onCancel}
        cancelLabel="Close"
        loading={loading}
        showCancelAction
      >
        <div className="space-y-4">
          <p className="m-0 text-sm text-ink-muted">
            Activity: <span className="font-medium text-ink">{activity.name}</span>
          </p>

          <ViewModalTable
            columns={[
              {
                title: 'Document',
                dataIndex: 'name',
                key: 'name',
                render: (_, record) => (
                  <div>
                    <p className="m-0 font-medium text-ink">{record.name}</p>
                    {record.fileName && (
                      <p className="m-0 mt-0.5 text-xs text-ink-muted">{record.fileName}</p>
                    )}
                    {record.returnComment && (
                      <Alert
                        type="warning"
                        showIcon
                        className="mt-2"
                        message="Returned By PR"
                        description={record.returnComment}
                      />
                    )}
                  </div>
                ),
              },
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
                width: 220,
                render: (_, record) =>
                  record.status === 'Uploaded' || record.status === 'Returned' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="small" onClick={() => handleView(record)}>View</Button>
                      <Button size="small" onClick={() => handleDownload(record)}>Download</Button>
                      {record.status === 'Uploaded' && (
                        <Button size="small" danger onClick={() => setReturnTarget(record)}>Return Document</Button>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm text-ink-muted">Not Uploaded</span>
                  ),
              },
            ]}
            data={activity.documents}
          />
        </div>
      </FormModal>

      <ReturnDocumentModal
        open={Boolean(returnTarget)}
        document={returnTarget}
        onCancel={() => setReturnTarget(null)}
        onReturn={handleReturn}
        loading={loading}
      />
    </>
  );
}

export default ViewDocumentsModal;
