import { useMemo } from 'react';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewModalTable,
} from '../../../components/ui/RegistrationViewParts';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { formatDate } from '../../../utils/dates';
import { buildPlanDocuments, buildPlanMinutes } from '../../implementation-plan/utils/planReviewUtils';

const activityColumns = withSerialNumberColumn([
  { title: 'Activity Name', dataIndex: 'name', key: 'name', ellipsis: { showTitle: true } },
  {
    title: 'Expected Deliverable',
    dataIndex: 'deliverable',
    key: 'deliverable',
    ellipsis: { showTitle: true },
  },
  {
    title: 'Planned Start Date',
    dataIndex: 'startDate',
    key: 'startDate',
    width: 150,
    render: (value) => formatDate(value),
  },
  {
    title: 'Planned End Date',
    dataIndex: 'endDate',
    key: 'endDate',
    width: 150,
    render: (value) => formatDate(value),
  },
  {
    title: 'Responsible Person',
    dataIndex: 'responsible',
    key: 'responsible',
    ellipsis: { showTitle: true },
  },
]);

export function ApprovedImplementationPlanView({ plan, plannerRemarks, onViewDocument }) {
  const documents = useMemo(() => buildPlanDocuments(plan), [plan]);
  const minutes = useMemo(() => {
    const minutePlan = {
      ...plan,
      dateSubmitted: plan.dateSubmitted ?? plan.lastUpdated,
      plannerRemarks: plannerRemarks ?? plan.plannerRemarks ?? plan.remarks ?? '',
    };
    return plan?.projectId ? buildPlanMinutes(plan.projectId, minutePlan) : [];
  }, [plan, plannerRemarks]);

  return (
    <RegistrationViewLayout
      minutes={minutes}
      documents={documents}
      onViewDocument={onViewDocument}
      details={
        <>
          <DetailGroup title="Plan Information" status={plan.status ?? '—'}>
            <DetailRow label="Project Name">
              <span className="font-medium text-[var(--color-maroon)]">{plan.projectName}</span>
            </DetailRow>
            <DetailRow label="Category">
              <span>{plan.category ?? '—'}</span>
            </DetailRow>
            {plan.projectType && (
              <DetailRow label="Project Type">
                <span>{plan.projectType}</span>
              </DetailRow>
            )}
            <DetailRow label="Planner">
              <span>{plan.submittedBy ?? '—'}</span>
            </DetailRow>
            <DetailRow label="Date Submitted">
              <span>{formatDate(plan.dateSubmitted ?? plan.lastUpdated)}</span>
            </DetailRow>
          </DetailGroup>

          <DetailGroup title="Activities">
            <ViewModalTable
              rowKey="id"
              columns={activityColumns}
              data={plan.activities ?? []}
              emptyText="No activities listed."
            />
          </DetailGroup>
        </>
      }
    />
  );
}

export default ApprovedImplementationPlanView;
