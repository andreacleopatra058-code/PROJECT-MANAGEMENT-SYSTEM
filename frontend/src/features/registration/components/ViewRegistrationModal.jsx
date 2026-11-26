import { useEffect, useMemo, useState } from 'react';
import { Avatar, Spin } from 'antd';
import { DocumentViewerModal } from '../../../components/document-viewer/DocumentViewerModal';
import { fetchAuthenticatedBlobUrl } from '../../../lib/fetchAuthenticatedBlob';
import { RegistrationModalShell } from './RegistrationModalShell';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
} from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { fetchProjectDocuments, getDocumentDownloadPath, fetchRegistrationUsers } from '../api/registrationApi';
import { mergeRegistrationDocuments } from '../utils/registrationMappers';
import {
  buildRegistrationMinutes,
  formatBudget,
  getRegistrationDocuments,
  getTeamMembers,
} from '../utils/registrationViewUtils';
import { notifyError, notifyWarning } from '../../../lib/alerts';

function TeamChips({ members }) {
  if (!members.length) {
    return <span className="text-sm text-ink-muted">—</span>;
  }

  return (
    <div className="registration-team-chips">
      {members.map((member) => (
        <span key={member.id} className="registration-team-chip">
          <Avatar size={24} className="registration-team-avatar">
            {member.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)}
          </Avatar>
          <span>{member.name}</span>
        </span>
      ))}
    </div>
  );
}

function PlannerChip({ name }) {
  if (!name) return <span className="text-sm text-ink-muted">—</span>;

  return (
    <span className="registration-team-chip">
      <Avatar size={24} className="registration-team-avatar">
        {name
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)}
      </Avatar>
      <span>{name}</span>
    </span>
  );
}

export function ViewRegistrationModal({ open, record, onClose }) {
  const [viewRecord, setViewRecord] = useState(record);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [viewer, setViewer] = useState({
    open: false,
    url: null,
    title: '',
    label: 'Document',
    downloadPath: null,
    loading: false,
  });

  useEffect(() => {
    setViewRecord(record);
  }, [record]);

  useEffect(() => {
    if (!open || !record?.id) return undefined;

    let cancelled = false;

    async function loadDocuments() {
      setDocumentsLoading(true);

      try {
        const documents = await fetchProjectDocuments(record.id);
        if (!cancelled) {
          setViewRecord(mergeRegistrationDocuments(record, documents));
        }
      } catch {
        if (!cancelled) {
          notifyError('Unable to load project documents.');
        }
      } finally {
        if (!cancelled) {
          setDocumentsLoading(false);
        }
      }
    }

    loadDocuments();

    return () => {
      cancelled = true;
    };
  }, [open, record]);

  useEffect(() => {
    if (!open) {
      setUsers([]);
      return undefined;
    }

    let cancelled = false;
    fetchRegistrationUsers()
      .then((res) => {
        if (!cancelled) {
          setUsers([...res.planners, ...res.teamMembers]);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (viewer.url?.startsWith('blob:')) {
        URL.revokeObjectURL(viewer.url);
      }
    };
  }, [viewer.url]);

  const documents = useMemo(() => getRegistrationDocuments(viewRecord), [viewRecord]);
  const minutes = useMemo(() => buildRegistrationMinutes(viewRecord, users), [viewRecord, users]);
  const teamMembers = useMemo(() => getTeamMembers(viewRecord, users), [viewRecord, users]);

  const resolvedPlannerName = useMemo(() => {
    if (!viewRecord?.assignedPlanner) return null;
    const match = users.find(
      (u) =>
        String(u.id) === String(viewRecord.assignedPlannerId) ||
        String(u.id) === String(viewRecord.assignedPlanner)
    );
    return match ? match.name : viewRecord.assignedPlanner;
  }, [viewRecord, users]);

  const closeViewer = () => {
    if (viewer.url?.startsWith('blob:')) {
      URL.revokeObjectURL(viewer.url);
    }
    setViewer({
      open: false,
      url: null,
      title: '',
      label: 'Document',
      downloadPath: null,
      loading: false,
    });
  };

  const handleViewDocument = async (doc) => {
    const downloadPath =
      doc.downloadPath ??
      (viewRecord?.id && doc.documentId
        ? getDocumentDownloadPath(viewRecord.id, doc.documentId)
        : null);

    if (doc.previewUrl) {
      setViewer({
        open: true,
        url: doc.previewUrl,
        title: doc.name,
        label: doc.label,
        downloadPath,
        loading: false,
      });
      return;
    }

    if (!downloadPath) {
      notifyWarning(`${doc.label} could not be loaded. Try refreshing the page.`);
      return;
    }

    setViewer({
      open: true,
      url: null,
      title: doc.name,
      label: doc.label,
      downloadPath,
      loading: true,
    });

    try {
      const blobUrl = await fetchAuthenticatedBlobUrl(downloadPath);
      setViewer({
        open: true,
        url: blobUrl,
        title: doc.name,
        label: doc.label,
        downloadPath,
        loading: false,
      });
    } catch {
      closeViewer();
      notifyError(`Unable to open ${doc.label}.`);
    }
  };

  if (!viewRecord) return null;

  return (
    <>
      <RegistrationModalShell
        open={open}
        title={viewRecord.projectName}
        width="95vw"
        bodyClassName="registration-modal-view-body"
        onCancel={onClose}
        showCancelAction
        cancelLabel="Close"
      >
        <RegistrationViewLayout
          minutes={minutes}
          documents={documents}
          onViewDocument={handleViewDocument}
          details={
            <>
              <DetailGroup title="Project" status={viewRecord.status}>
                <DetailRow label="Category">
                  <span>{viewRecord.category}</span>
                </DetailRow>
                <DetailRow label="Description" span={2}>
                  <span className="registration-detail-text">{viewRecord.description || '—'}</span>
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Assignment">
                <DetailRow label="Assigned to" span={2}>
                  <TeamChips members={teamMembers} />
                </DetailRow>
                <DetailRow label="Planner">
                  <PlannerChip name={resolvedPlannerName} />
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Schedule">
                <DetailRow label="Date Registered">
                  <span>{formatDate(viewRecord.dateRegistered)}</span>
                </DetailRow>
                {viewRecord.planApprovedDate ? (
                  <DetailRow label="Plan Approved">
                    <span>{formatDate(viewRecord.planApprovedDate)}</span>
                  </DetailRow>
                ) : null}
              </DetailGroup>

              <DetailGroup title="Review">
                <DetailRow label="Budget">
                  <span>{formatBudget(viewRecord.budget)}</span>
                </DetailRow>
                {viewRecord.planStatus ? (
                  <DetailRow label="Plan Status">
                    <StatusBadge status={viewRecord.planStatus} />
                  </DetailRow>
                ) : null}
                {viewRecord.recommendationStatus ? (
                  <DetailRow label="Recommendation">
                    <StatusBadge status={viewRecord.recommendationStatus} />
                  </DetailRow>
                ) : null}
              </DetailGroup>

              {documentsLoading ? (
                <div className="flex justify-center py-2">
                  <Spin size="small" />
                </div>
              ) : null}
            </>
          }
        />
      </RegistrationModalShell>

      {viewer.loading && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/45"
          style={{ zIndex: 1999 }}
        >
          <Spin size="large" />
        </div>
      )}

      {viewer.open && viewer.url && (
        <DocumentViewerModal
          fileUrl={viewer.url}
          fileName={viewer.title}
          title={viewer.label}
          downloadPath={viewer.downloadPath}
          onClose={closeViewer}
        />
      )}
    </>
  );
}

export default ViewRegistrationModal;
