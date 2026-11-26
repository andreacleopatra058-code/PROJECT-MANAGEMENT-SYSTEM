import { useEffect, useMemo, useState } from 'react';
import { Button, Tooltip } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { FormModal } from '../../../components/ui/FormModal';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import {
  DetailGroup,
  DetailRow as ViewDetailRow,
  RegistrationViewLayout,
  ViewModalTable,
} from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { peekRtmItemById } from '../api/rtmApi';
import {
  clearSelectedRtmItem,
  loadRtmItemDetail,
  selectSelectedRtmItem,
} from '../store/rtmSlice';
import { buildRequirementUpdateMinutes, openRtmDocument } from '../utils/rtmViewUtils';
import { RecordTestResultModal } from './RecordTestResultModal';

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-b border-line py-2 last:border-0">
      <span className="text-sm font-medium text-ink-muted">{label}</span>
      <div className="col-span-2 text-sm text-ink">{value || '—'}</div>
    </div>
  );
}

function getDocumentColumns(onView) {
  return [
    { title: 'Document Name', dataIndex: 'name', key: 'name' },
    {
      title: 'File Type',
      dataIndex: 'fileType',
      key: 'fileType',
      width: 100,
      render: (_, record) =>
        record.fileType ?? record.name?.split('.').pop()?.toUpperCase() ?? 'PDF',
    },
    {
      title: 'Action',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button type="primary" size="small" icon={<EyeOutlined />} onClick={() => onView(record)}>
          View
        </Button>
      ),
    },
  ];
}

export function ViewRequirementModal({ open, itemId, projectId = null, variant = 'default', onClose }) {
  const dispatch = useAppDispatch();
  const selectedItem = useAppSelector(selectSelectedRtmItem);
  const cachedItem = useAppSelector((state) =>
    state.rtm.items.find((row) => {
      if (String(row.id) !== String(itemId)) return false;
      if (projectId != null && String(row.projectId) !== String(projectId)) return false;
      return true;
    })
  );
  const item =
    selectedItem && String(selectedItem.id) === String(itemId)
      ? selectedItem
      : cachedItem ?? peekRtmItemById(itemId);
  const isImplementationView = variant === 'implementation';
  const [testModalOpen, setTestModalOpen] = useState(false);

  useEffect(() => {
    if (open && itemId) {
      dispatch(loadRtmItemDetail({ id: itemId, projectId }));
    }
    if (!open) {
      dispatch(clearSelectedRtmItem());
    }
  }, [open, itemId, projectId, dispatch]);

  const minutes = useMemo(() => buildRequirementUpdateMinutes(item), [item]);
  const documents = useMemo(
    () =>
      (item?.documents ?? []).map((doc, index) => ({
        ...doc,
        id: doc.id ?? `${doc.name}-${index}`,
        label: doc.label ?? doc.name,
      })),
    [item]
  );

  const handleViewDocument = (document) => {
    openRtmDocument(document, item?.projectId ?? projectId);
  };

  if (isImplementationView) {
    return (
      <>
        <RegistrationModalShell
          open={open}
          title="View Requirement"
          width="95vw"
          bodyClassName="registration-modal-view-body"
          onCancel={onClose}
          cancelLabel="Close"
          showCancelAction
        >
          {item && (
            <RegistrationViewLayout
              minutes={minutes}
              documents={documents}
              onViewDocument={handleViewDocument}
              details={
                <>
                  <DetailGroup title="Requirement Information" status={item.implementationStatus}>
                    <ViewDetailRow label="SRS Reference">
                      <span className="font-medium">{item.srsReference}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Activity">
                      <span>{item.activityName ?? '—'}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Planned Start">
                      <span>{formatDate(item.plannedStart)}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Planned End">
                      <span>{formatDate(item.plannedEnd)}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Actual Start">
                      <span>{formatDate(item.actualStart)}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Actual End">
                      <span>{formatDate(item.actualEnd)}</span>
                    </ViewDetailRow>
                    <ViewDetailRow label="Requirement" span={3}>
                      <span>{item.requirement}</span>
                    </ViewDetailRow>
                  </DetailGroup>

                  <DetailGroup
                    title="UAT Test Results"
                    extra={
                      <Tooltip
                        title={
                          (item.tests ?? []).some((test) => test.type === 'UAT')
                            ? 'A UAT result has already been recorded for this requirement.'
                            : undefined
                        }
                      >
                        <span>
                          <Button
                            size="small"
                            disabled={(item.tests ?? []).some((test) => test.type === 'UAT')}
                            onClick={() => setTestModalOpen(true)}
                          >
                            Record UAT Result
                          </Button>
                        </span>
                      </Tooltip>
                    }
                  >
                    {(item.tests ?? []).length === 0 ? (
                      <p className="m-0 text-sm text-ink-muted">No test results recorded yet.</p>
                    ) : (
                      <ul className="m-0 list-none space-y-2 p-0">
                        {item.tests.map((test) => (
                          <li
                            key={test.id}
                            className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-paper px-3 py-2 text-sm"
                          >
                            <span className="font-medium text-ink">{test.type}</span>
                            {test.result && <StatusBadge status={test.result} />}
                            <span className="text-ink-muted">{formatDate(test.testedAt)}</span>
                            {test.type === 'UAT' && (
                              <span className="text-xs text-ink-muted">
                                {test.finalizedAt ? 'Finalized' : 'Awaiting PR finalization'}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </DetailGroup>
                </>
              }
            />
          )}
        </RegistrationModalShell>

        <RecordTestResultModal
          open={testModalOpen}
          item={item}
          onClose={() => setTestModalOpen(false)}
        />
      </>
    );
  }

  return (
    <FormModal
      open={open}
      title="View Requirement"
      width={720}
      onCancel={onClose}
      cancelLabel="Close"
      showCancelAction
    >
      {item && (
        <div className="space-y-6">
          <section>
            <DetailRow label="SRS Reference" value={item.srsReference} />
            <DetailRow label="Requirement" value={item.requirement} />
            <DetailRow label="Planned Start" value={formatDate(item.plannedStart)} />
            <DetailRow label="Planned End" value={formatDate(item.plannedEnd)} />
            <DetailRow
              label="Review Status"
              value={<StatusBadge status={item.reviewStatus} />}
            />
            {item.remarks && <DetailRow label="Planner Remarks" value={item.remarks} />}
            {item.reviewComments && (
              <DetailRow label="Reviewer Comment" value={item.reviewComments} />
            )}
          </section>

          <section className="space-y-3">
            <h3 className="m-0 text-sm font-bold tracking-wider text-ink-muted">Documents</h3>
            <ViewModalTable
              columns={getDocumentColumns(handleViewDocument)}
              data={documents}
              emptyText="No documents uploaded."
            />
          </section>
        </div>
      )}
    </FormModal>
  );
}

export default ViewRequirementModal;
