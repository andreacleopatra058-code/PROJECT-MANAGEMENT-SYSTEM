import { formatDate, normalizeApiDate } from '../../../utils/dates';
import { mapDocument } from '../../registration/utils/registrationMappers';
import { PROJECT_VIEW_ENRICHMENT } from '../../my-projects/data/projectViewData';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';

const REGISTRATION_DOCUMENT_TYPES = new Set([
  'concept_note',
  'ega_letter',
  'feasibility_study',
  'conceptnote',
  'egaletter',
  'feasibilitystudy',
]);

/** @param {Record<string, unknown>} doc */
export function isImplementationPlanDocument(doc) {
  if (!doc || typeof doc !== 'object') return false;

  const type = String(doc.type ?? doc.document_type ?? doc.documentType ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  const activityId =
    doc.plan_activity_id ?? doc.planActivityId ?? doc.activity_id ?? doc.activityId;

  if (activityId != null && activityId !== '') return true;
  if (type === 'plan_deliverable') return true;
  if (REGISTRATION_DOCUMENT_TYPES.has(type)) return false;
  if (type.startsWith('closure_')) return false;

  return false;
}

/** @param {Array<Record<string, unknown>>} [documents] */
export function filterImplementationPlanDocuments(documents = []) {
  return documents.filter(isImplementationPlanDocument);
}

/** @param {Record<string, unknown>} doc @param {number} index @param {Record<string, unknown>} [plan] */
export function mapPlanDocumentForView(doc, index, plan = {}) {
  const mapped = mapDocument(doc);
  const documentId = mapped.documentId ?? doc.project_document_id ?? doc.id ?? null;

  return {
    id: documentId ?? `plan-doc-${index}`,
    name: mapped.name ?? doc.name ?? 'Document',
    fileType: guessFileType(mapped.name ?? doc.name),
    uploadedDate:
      normalizeApiDate(doc.created_at ?? doc.uploaded_at ?? doc.uploadedDate) ??
      plan.dateSubmitted ??
      plan.lastUpdated ??
      '',
    fileName: mapped.name ?? doc.name ?? 'Document',
    downloadPath:
      mapped.downloadPath ??
      (plan?.projectId && documentId
        ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(plan.projectId, documentId)
        : null),
  };
}

export function buildPlanDocuments(plan) {
  // plan.documents is already filtered and mapped to its final view shape by
  // loadReviewPlan()/loadPlanBundle() upstream — do not re-process it here.
  return plan?.documents ?? [];
}

function guessFileType(name = '') {
  const extension = name.split('.').pop()?.toUpperCase() ?? '';
  if (['PDF', 'DOCX', 'XLSX', 'DOC', 'XLS'].includes(extension)) return extension;
  return 'PDF';
}

function toMinuteEntry(entry, fallbackId) {
  return {
    id: entry.id ?? fallbackId,
    name: entry.name ?? entry.author ?? '—',
    role: entry.role ?? '—',
    date: normalizeApiDate(entry.date) ?? '',
    status: entry.status ?? '—',
    comment: entry.comment ?? entry.text ?? '',
  };
}

function buildMinutesFromHistory(planHistory = []) {
  return planHistory
    .filter((entry) => entry?.status || entry?.comment || entry?.text)
    .map((entry, index) => toMinuteEntry(entry, `history-${index}`));
}

function resolvePlannerName(plan) {
  return plan.submittedBy ?? plan.plannerName ?? plan.assignedPlanner ?? null;
}

function resolveReviewerName(plan) {
  return plan.returnedBy ?? plan.approvedBy ?? plan.projectReviewer ?? plan.reviewerName ?? null;
}

function buildDerivedMinutes(projectId, plan) {
  const minutes = [];
  const plannerName = resolvePlannerName(plan) ?? 'Project Planner';
  const reviewerName = resolveReviewerName(plan);
  const firstSubmittedDate =
    normalizeApiDate(plan.dateFirstSubmitted) ??
    normalizeApiDate(plan.dateSubmitted) ??
    normalizeApiDate(plan.lastUpdated) ??
    '';

  if (plan.dateFirstSubmitted || (!plan.previouslyReturned && plan.dateSubmitted)) {
    minutes.push({
      id: `${projectId}-submitted-initial`,
      name: plannerName,
      role: 'Project Planner',
      date: firstSubmittedDate,
      status: 'Plan Submitted',
      comment: plan.initialPlannerRemarks ?? plan.plannerRemarks ?? plan.remarks ?? '',
    });
  }

  const returnComment = plan.lastReturnComment ?? plan.reviewComments;
  if (plan.previouslyReturned && returnComment) {
    minutes.push({
      id: `${projectId}-returned`,
      name: reviewerName ?? '—',
      role: 'Project Reviewer',
      date:
        normalizeApiDate(plan.dateReturned) ??
        normalizeApiDate(plan.lastUpdated) ??
        firstSubmittedDate,
      status: 'Plan Returned',
      comment: returnComment,
    });
  } else if (plan?.status === 'Returned' && returnComment) {
    minutes.push({
      id: `${projectId}-returned`,
      name: reviewerName ?? '—',
      role: 'Project Reviewer',
      date:
        normalizeApiDate(plan.dateReturned) ??
        normalizeApiDate(plan.dateSubmitted) ??
        normalizeApiDate(plan.lastUpdated) ??
        firstSubmittedDate,
      status: 'Plan Returned',
      comment: returnComment,
    });
  }

  for (const entry of plan?.remarksHistory ?? []) {
    if (!entry?.text?.trim()) continue;
    minutes.push({
      id: entry.id ?? `${projectId}-remark-${entry.date}`,
      name: entry.author ?? plannerName,
      role: 'Project Planner',
      date: normalizeApiDate(entry.date) ?? firstSubmittedDate,
      status: 'Planner Remarks',
      comment: entry.text.trim(),
    });
  }

  if (plan.previouslyReturned && plan.status === 'Submitted') {
    minutes.push({
      id: `${projectId}-resubmitted`,
      name: plannerName,
      role: 'Project Planner',
      date: normalizeApiDate(plan.dateSubmitted) ?? normalizeApiDate(plan.lastUpdated) ?? firstSubmittedDate,
      status: 'Plan Resubmitted',
      comment: plan.plannerRemarks ?? plan.remarks ?? '',
    });
  } else if (
    plan?.status === 'Submitted' &&
    !plan.previouslyReturned &&
    (plan.dateSubmitted || plan.plannerRemarks || plan.remarks)
  ) {
    if (!minutes.some((minute) => minute.status === 'Plan Submitted')) {
      minutes.push({
        id: `${projectId}-submitted`,
        name: plannerName,
        role: 'Project Planner',
        date: normalizeApiDate(plan.dateSubmitted) ?? normalizeApiDate(plan.lastUpdated) ?? firstSubmittedDate,
        status: 'Plan Submitted',
        comment: plan.plannerRemarks ?? plan.remarks ?? '',
      });
    }
  }

  if (plan?.status === 'Approved') {
    minutes.push({
      id: `${projectId}-approved`,
      name: reviewerName ?? '—',
      role: 'Project Reviewer',
      date:
        normalizeApiDate(plan.dateApproved) ??
        normalizeApiDate(plan.dateSubmitted) ??
        normalizeApiDate(plan.lastUpdated) ??
        firstSubmittedDate,
      status: 'Plan Approved',
      comment: plan.approvalComments ?? plan.reviewComments ?? '',
    });
  }

  return minutes;
}

export function buildPlanMinutes(projectId, plan) {
  if (plan?.apiMinutes?.length) {
    return plan.apiMinutes;
  }

  if (plan?.planHistory?.length) {
    return buildMinutesFromHistory(plan.planHistory);
  }

  const enrichmentMinutes = PROJECT_VIEW_ENRICHMENT[projectId]?.minutes ?? [];
  const planMinutes = enrichmentMinutes.filter((minute) =>
    /plan|implementation/i.test(String(minute.status ?? minute.comment ?? ''))
  );

  if (planMinutes.length > 0 && !plan?.previouslyReturned && plan?.status !== 'Submitted') {
    return planMinutes;
  }

  return buildDerivedMinutes(projectId, plan);
}

export function formatPlanDocumentDate(value) {
  return formatDate(value);
}

export function appendPlanHistory(plan, entry) {
  return [...(plan.planHistory ?? []), { id: `h-${Date.now()}`, ...entry }];
}
