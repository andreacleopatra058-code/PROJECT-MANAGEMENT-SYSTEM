import { useMemo, useState } from 'react';
import { Alert, Button, Empty, Form, Input, Tag } from 'antd';
import { useParams } from 'react-router-dom';
import { Check, CircleAlert, FileText, X } from 'lucide-react';
import { useAuth } from '../../authentication/hooks/useAuth';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { initialImplementationPlans } from '../../implementation-plan/data/mockData';
import { initialRtmItems } from '../../rtm/data/mockData';
import { getProjectById } from '../../shared/data/projects';

const auditStorageKey = (projectId) => `project-approval:${projectId}`;

function SummaryCard({ title, children }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
      <h2 className="m-0 mb-4 text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function DetailGrid({ details }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {details.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <p className="m-0 text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
          <p className="m-0 mt-1 break-words text-sm font-medium text-ink">{value || '—'}</p>
        </div>
      ))}
    </div>
  );
}

function ApprovalAudit({ audit }) {
  return (
    <section className="rounded-xl border border-brand-green/30 bg-brand-green/5 p-5">
      <div className="flex items-center gap-2">
        <Check className="h-5 w-5 text-brand-green" />
        <h2 className="m-0 text-base font-bold text-ink">Audit Confirmation</h2>
      </div>
      <DetailGrid
        details={[
          { label: 'Decision', value: audit.decision },
          { label: 'Reviewer', value: audit.reviewer },
          { label: 'Project', value: audit.project },
          { label: 'Recorded', value: formatDate(audit.recordedAt) },
        ]}
      />
      <div className="mt-4 rounded-lg border border-line bg-surface p-3">
        <p className="m-0 text-xs font-semibold uppercase tracking-wide text-ink-muted">Decision Comment</p>
        <p className="m-0 mt-1 whitespace-pre-wrap text-sm text-ink">{audit.comment || 'No comment provided.'}</p>
      </div>
    </section>
  );
}

export function ProjectApprovalPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [audit, setAudit] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem(auditStorageKey(id)) ?? 'null');
    } catch {
      return null;
    }
  });
  const [decisionError, setDecisionError] = useState('');
  const project = getProjectById(id);
  const plan = initialImplementationPlans.find((item) => item.projectId === id);
  const requirements = initialRtmItems.filter((item) => item.projectId === id);

  const activities = plan?.activities ?? [];
  const documents = activities.flatMap((activity) =>
    activity.document ? [{ ...activity.document, activity: activity.name }] : []
  );
  const definedActivities = activities.filter(
    (activity) => activity.deliverable && activity.startDate && activity.endDate && activity.responsible
  ).length;
  const unvalidatedRequirements = requirements.filter(
    (requirement) => !['Completed', 'Approved'].includes(requirement.status)
  ).length;

  const projectDetails = useMemo(
    () => [
      { label: 'Category', value: project?.category },
      { label: 'Project Type', value: project?.category ?? '—' },
      { label: 'Budget', value: project?.budget ? `TZS ${project.budget.toLocaleString()}` : '—' },
      { label: 'Implementation Team', value: project?.assignedPlanner ?? 'Not Assigned' },
      { label: 'Registration Date', value: formatDate(project?.dateRegistered) },
      { label: 'Plan Approved', value: formatDate(project?.planApprovedDate) },
    ],
    [project]
  );

  if (!project) {
    return <Empty description="Project Not Found" />;
  }

  const submitDecision = ({ comment = '' }, decision) => {
    const trimmedComment = comment.trim();
    if (decision === 'Reject / Return' && !trimmedComment) {
      setDecisionError('A comment is required when rejecting or returning this project.');
      return;
    }

    const nextAudit = {
      decision,
      reviewer: user?.name ?? user?.email ?? 'Project Reviewer',
      project: project.projectName,
      comment: trimmedComment,
      recordedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(auditStorageKey(id), JSON.stringify(nextAudit));
    setAudit(nextAudit);
    setDecisionError('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="m-0 text-xs font-semibold uppercase tracking-wider text-maroon">Project Approval</p>
        <h1 className="m-0 mt-1 text-2xl font-extrabold text-ink">{project.projectName}</h1>
        <p className="m-0 mt-2 text-sm text-ink-muted">Final reviewer sign-off for the complete project.</p>
      </div>

      <SummaryCard title="Project Details">
        <DetailGrid details={projectDetails} />
      </SummaryCard>

      <SummaryCard title="Implementation Plan Summary">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={activities.length > 0 && definedActivities === activities.length ? 'Completed' : 'Pending'} />
          <span className="text-sm text-ink-muted">{definedActivities} of {activities.length} activities defined</span>
        </div>
        {activities.length > 0 ? (
          <div className="space-y-2">
            {activities.map((activity) => (
              <div key={activity.id} className="grid gap-2 rounded-lg border border-line bg-paper p-3 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-center">
                <span className="truncate text-sm font-medium text-ink">{activity.name}</span>
                <Tag color={activity.deliverable ? 'green' : 'default'}>Deliverable {activity.deliverable ? 'Set' : 'Missing'}</Tag>
                <Tag color={activity.startDate && activity.endDate ? 'green' : 'default'}>Dates {activity.startDate && activity.endDate ? 'Set' : 'Missing'}</Tag>
                <Tag color={activity.responsible ? 'green' : 'default'}>Responsible {activity.responsible ? 'Set' : 'Missing'}</Tag>
              </div>
            ))}
          </div>
        ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No Activities Submitted" />}
      </SummaryCard>

      <SummaryCard title="Requirements Summary">
        {unvalidatedRequirements > 0 && (
          <Alert className="mb-4" type="warning" showIcon message={`${unvalidatedRequirements} requirement${unvalidatedRequirements === 1 ? '' : 's'} not yet validated.`} />
        )}
        {requirements.length > 0 ? (
          <div className="space-y-2">
            {requirements.map((requirement) => (
              <div key={requirement.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-3">
                <span className="min-w-0 flex-1 text-sm text-ink">{requirement.requirement}</span>
                <StatusBadge status={requirement.status} />
              </div>
            ))}
          </div>
        ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No Requirements Submitted" />}
      </SummaryCard>

      <SummaryCard title="Supporting Documents">
        {documents.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {documents.map((document) => (
              <Tag key={`${document.name}-${document.activity}`} icon={<FileText className="inline h-3.5 w-3.5" />} color="blue">
                {document.name} · Reviewed
              </Tag>
            ))}
          </div>
        ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No Supporting Documents" />}
      </SummaryCard>

      {audit ? (
        <ApprovalAudit audit={audit} />
      ) : (
        <section className="rounded-xl border border-maroon/20 bg-paper p-5 shadow-sm">
          <h2 className="m-0 text-base font-bold text-ink">Decision</h2>
          <p className="m-0 mt-1 text-sm text-ink-muted">Record the final project-level decision below.</p>
          <Form form={form} layout="vertical" onFinish={(values) => submitDecision(values, 'Approve')}>
            <Form.Item label="Comment / Reason" name="comment" className="mt-4">
              <Input.TextArea rows={4} placeholder="Add a decision comment (required for Reject / Return)" onChange={() => setDecisionError('')} />
            </Form.Item>
            {decisionError && <Alert className="mb-4" type="error" showIcon icon={<CircleAlert />} message={decisionError} />}
            <div className="flex items-center justify-start gap-3">
              <Button type="primary" icon={<Check className="h-4 w-4" />} onClick={() => form.submit()}>
                Approve
              </Button>
              <Button danger icon={<X className="h-4 w-4" />} onClick={() => submitDecision(form.getFieldsValue(), 'Reject / Return')}>
                Reject / Return
              </Button>
            </div>
          </Form>
        </section>
      )}
    </div>
  );
}

export default ProjectApprovalPage;
