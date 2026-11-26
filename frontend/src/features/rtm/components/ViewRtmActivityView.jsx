import { useEffect, useMemo, useState } from 'react';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewModalTable,
} from '../../../components/ui/RegistrationViewParts';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { fetchRtmProjectMinutes } from '../../shared/api/projectsApi';
import {
  buildRtmActivityDocuments,
  buildRtmActivityMinutes,
  fetchActivityRtmDocuments,
} from '../utils/rtmViewUtils';

const requirementColumns = withSerialNumberColumn([
  { title: 'SRS Reference', dataIndex: 'srsReference', key: 'srsReference' },
  {
    title: 'Requirement',
    dataIndex: 'requirement',
    key: 'requirement',
    ellipsis: { showTitle: true },
  },
  {
    title: 'Planned Start',
    dataIndex: 'plannedStart',
    key: 'plannedStart',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Planned End',
    dataIndex: 'plannedEnd',
    key: 'plannedEnd',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Review Status',
    dataIndex: 'reviewStatus',
    key: 'reviewStatus',
    width: 140,
    render: (value) => <StatusBadge status={value} />,
  },
]);

const implementationRequirementColumns = withSerialNumberColumn([
  { title: 'SRS Reference', dataIndex: 'srsReference', key: 'srsReference' },
  {
    title: 'Requirement',
    dataIndex: 'requirement',
    key: 'requirement',
    ellipsis: { showTitle: true },
  },
  {
    title: 'Planned Start',
    dataIndex: 'plannedStart',
    key: 'plannedStart',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Planned End',
    dataIndex: 'plannedEnd',
    key: 'plannedEnd',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Actual Start',
    dataIndex: 'actualStart',
    key: 'actualStart',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Actual End',
    dataIndex: 'actualEnd',
    key: 'actualEnd',
    width: 130,
    render: (value) => formatDate(value),
  },
  {
    title: 'Implementation Status',
    dataIndex: 'implementationStatus',
    key: 'implementationStatus',
    width: 170,
    render: (value) => <StatusBadge status={value} />,
  },
]);

export function ViewRtmActivityView({
  project,
  activityName,
  requirements = [],
  remarks = '',
  remarksHistory = [],
  rtmHistory = [],
  lastUpdated = '',
  onViewDocument,
  extraDetails = null,
  requirementsContent = null,
  allowDerivedMinutes = true,
  variant = 'default',
  activityId = null,
  refreshDocuments = false,
  remarksField = null,
  onTabChange,
}) {
  const [projectMinutes, setProjectMinutes] = useState([]);
  const [activityDocuments, setActivityDocuments] = useState(null);
  const resolvedProjectId = project?.projectId ?? project?.id ?? null;

  useEffect(() => {
    const projectId = project?.projectId ?? project?.id;
    if (!projectId) {
      setProjectMinutes([]);
      return;
    }

    fetchRtmProjectMinutes(projectId)
      .then(setProjectMinutes)
      .catch(() => setProjectMinutes([]));
  }, [project?.projectId, project?.id]);

  useEffect(() => {
    if (!refreshDocuments || !resolvedProjectId || !activityId) {
      setActivityDocuments(null);
      return undefined;
    }

    let cancelled = false;
    fetchActivityRtmDocuments(resolvedProjectId, activityId)
      .then((documents) => {
        if (!cancelled) setActivityDocuments(documents);
      })
      .catch(() => {
        if (!cancelled) setActivityDocuments([]);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshDocuments, resolvedProjectId, activityId, requirements]);

  const minutes = useMemo(
    () =>
      buildRtmActivityMinutes({
        remarks,
        remarksHistory,
        rtmHistory,
        projectMinutes,
        plannerName: project?.assignedPlanner ?? project?.submittedBy ?? 'Project Planner',
        requirements,
        lastUpdated,
        allowDerived: allowDerivedMinutes,
      }),
    [
      remarks,
      remarksHistory,
      rtmHistory,
      projectMinutes,
      project,
      requirements,
      lastUpdated,
      allowDerivedMinutes,
    ]
  );

  const allDocuments = useMemo(() => {
    if (activityDocuments != null) {
      return activityDocuments;
    }
    return buildRtmActivityDocuments(requirements, resolvedProjectId);
  }, [activityDocuments, requirements, resolvedProjectId]);

  return (
    <RegistrationViewLayout
      minutes={minutes}
      documents={allDocuments}
      onViewDocument={onViewDocument}
      onTabChange={onTabChange}
      remarks={remarksField}
      details={
        <>
          <DetailGroup title="RTM Information" status={project?.rtmStatus ?? 'Awaiting Review'}>
            <DetailRow label="Project Name">
              <span className="font-medium">{project?.projectName}</span>
            </DetailRow>
            <DetailRow label="Category">
              <span>{project?.category ?? '—'}</span>
            </DetailRow>
            <DetailRow label="Activity">
              <span>{activityName ?? '—'}</span>
            </DetailRow>
            <DetailRow label="Last Updated">
              <span>{formatDate(lastUpdated)}</span>
            </DetailRow>
          </DetailGroup>

          <DetailGroup title="Requirements">
            {requirementsContent ?? (
              <ViewModalTable
                rowKey="id"
                columns={
                  variant === 'implementation'
                    ? implementationRequirementColumns
                    : requirementColumns
                }
                data={requirements}
                emptyText="No requirements listed."
              />
            )}
          </DetailGroup>

          {extraDetails}
        </>
      }
    />
  );
}

export default ViewRtmActivityView;
