import { useEffect, useMemo } from 'react';
import { Alert, Button } from 'antd';
import { FileText } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { formatDate } from '../../../utils/dates';
import {
  loadDocuments,
  selectDocuments,
  selectDocumentsError,
  selectDocumentsStatus,
} from '../store/documentsSlice';
import { notifyError } from '../../../lib/alerts';
import downloadAuthenticatedFile from '../../../lib/downloadAuthenticatedFile';

export function DocumentsPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const items = useAppSelector(selectDocuments);
  const status = useAppSelector(selectDocumentsStatus);
  const error = useAppSelector(selectDocumentsError);

  useEffect(() => {
    if (user?.id) {
      dispatch(loadDocuments(user.id));
    }
  }, [dispatch, user?.id]);

  const projectOptions = useMemo(
    () => [
      { label: 'All Projects', value: 'all' },
      ...Array.from(new Map(items.map((i) => [i.projectId, i.projectName])).entries()).map(
        ([id, name]) => ({ label: name, value: id })
      ),
    ],
    [items]
  );

  const activityOptions = useMemo(
    () => [
      { label: 'All Activities', value: 'all' },
      ...Array.from(new Set(items.map((i) => i.activity))).map((activity) => ({
        label: activity,
        value: activity,
      })),
    ],
    [items]
  );

  const tableData = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        projectFilter: item.projectId,
        activityFilter: item.activity,
      })),
    [items]
  );

  const columns = [
    { title: 'File Name', dataIndex: 'fileName', key: 'fileName' },
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    { title: 'Activity', dataIndex: 'activity', key: 'activity' },
    { title: 'Uploaded Date', dataIndex: 'uploadedDate', key: 'uploadedDate', render: (value) => formatDate(value) },
    {
      title: 'File Type',
      dataIndex: 'fileType',
      key: 'fileType',
      render: (type) => (
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-4 w-4 text-maroon" />
          {type}
        </span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Button
          size="small"
          disabled={!record.downloadPath}
          onClick={async () => {
            try {
              await downloadAuthenticatedFile(record.downloadPath, record.fileName);
            } catch (downloadError) {
              notifyError(downloadError.message || 'Failed To Download Document.');
            }
          }}
        >
          Download
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          pagination="inside"
          columns={['SNo', 'File Name', 'Project', 'Activity', 'Uploaded Date', 'File Type', 'Actions']}
        />
      ) : (
        <DataTable
          columns={columns}
          data={tableData}
          rowKey="id"
          searchKeys={['fileName', 'projectName', 'activity']}
          searchPlaceholder="Search By Filename..."
          filters={[
            { key: 'projectFilter', options: projectOptions },
            { key: 'activityFilter', options: activityOptions },
          ]}
        />
      )}
    </div>
  );
}

export default DocumentsPage;
