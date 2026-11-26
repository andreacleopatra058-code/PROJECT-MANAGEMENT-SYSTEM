import { useEffect, useMemo, useState } from 'react';
import { Alert, Avatar, Spin } from 'antd';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
} from '../../../components/ui/RegistrationViewParts';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { formatDate } from '../../../utils/dates';
import { formatBudget } from '../utils/projectViewUtils';
import { fetchProjectViewDetail } from '../api/myProjectsApi';
import { ReportDownloadRow } from '../../shared/components/ReportDownloadRow';
import { notifyError } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';

function TeamChips({ members = [] }) {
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
  if (!name || name === '—') return <span className="text-sm text-ink-muted">—</span>;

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

export function ViewProjectModal({ open, projectId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !projectId) return undefined;

    let cancelled = false;
    fetchProjectViewDetail(projectId)
      .then((result) => {
        if (!cancelled) setDetail(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || 'Failed To Load Project Details.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, projectId]);

  const handleClose = () => {
    setDetail(null);
    setError('');
    onClose();
  };

  const minutes = useMemo(() => detail?.minutes ?? [], [detail]);
  const documents = useMemo(() => detail?.documents ?? [], [detail]);
  const loading = !detail && !error;

  const handleViewDocument = (document) => {
    if (!document.downloadPath) {
      notifyError('Document download path is unavailable.');
      return;
    }
    requestAuthenticatedDocumentView({
      url: document.downloadPath,
      fileName: document.fileName ?? document.name,
      title: document.name ?? 'Document',
    });
  };

  if (!open) return null;

  return (
    <RegistrationModalShell
      open={open}
      title="View Project"
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={handleClose}
      showCancelAction
      cancelLabel="Close"
      loading={loading}
    >
      {error ? (
        <Alert type="error" message="Unable to load project details" description={error} showIcon />
      ) : loading ? (
        <div className="flex min-h-48 items-center justify-center"><Spin /></div>
      ) : detail ? (
        <RegistrationViewLayout
          minutes={minutes}
          documents={documents}
          onViewDocument={handleViewDocument}
          details={
            <>
              <DetailGroup title="Project Information">
                <DetailRow label="Project Name">
                  <span className="font-medium">{detail.projectName}</span>
                </DetailRow>
                <DetailRow label="Category">
                  <span>{detail.category}</span>
                </DetailRow>
                <DetailRow label="Project Type">
                  <span>{detail.projectType}</span>
                </DetailRow>
                <DetailRow label="Activity">
                  <span>{detail.activity}</span>
                </DetailRow>
                <DetailRow label="Description" span={2}>
                  <span className="registration-detail-text">{detail.description}</span>
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Planning Information">
                <DetailRow label="DICT Annual Plan" span={2}>
                  <span>{detail.dictAnnualPlan}</span>
                </DetailRow>
                <DetailRow label="Budget">
                  <span>{formatBudget(detail.budget)}</span>
                </DetailRow>
                <DetailRow label="Implementation Team">
                  <span>{detail.implementationTeam}</span>
                </DetailRow>
                <DetailRow label="Team Members" span={2}>
                  <TeamChips members={detail.teamMembers ?? []} />
                </DetailRow>
                <DetailRow label="Assigned Planner">
                  <PlannerChip name={detail.assignedPlanner} />
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Status Information" status={detail.status}>
                <DetailRow label="Overall Progress">
                  <div className="max-w-xs">
                    <ProgressBar value={detail.overallProgress} />
                  </div>
                </DetailRow>
                <DetailRow label="Registered By">
                  <span>{detail.registeredBy}</span>
                </DetailRow>
                <DetailRow label="Registration Date">
                  <span>{formatDate(detail.dateRegistered)}</span>
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Reports">
                <div className="space-y-2">
                  <ReportDownloadRow
                    label="Progress Report"
                    projectId={projectId}
                    projectName={detail.projectName}
                    reportType="progress"
                  />
                  <ReportDownloadRow
                    label="Final Project Report"
                    projectId={projectId}
                    projectName={detail.projectName}
                    reportType="final"
                  />
                </div>
              </DetailGroup>
            </>
          }
        />
      ) : null}
    </RegistrationModalShell>
  );
}

export default ViewProjectModal;
