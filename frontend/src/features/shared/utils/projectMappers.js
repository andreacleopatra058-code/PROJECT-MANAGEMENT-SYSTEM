import { pickField, unwrapList } from '../../../lib/apiHelpers';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { toIsoDate, normalizeApiDate } from '../../../utils/dates';
import { mapDocument, normalizeCategoryLabel } from '../../registration/utils/registrationMappers';
import { deriveActivityStatus, computeOverallImplementationStatus } from '../../execution/utils/progressUtils';
import {
  computeProjectRtmStatus,
  deriveImplementationStatus,
  enrichRtmItem,
} from '../../rtm/utils/rtmUtils';

const pick = pickField;

const PROJECT_TYPE_LABELS = {
  new_implementation: 'New Implementation',
  new: 'New Implementation',
  review_enhancement: 'Review/Enhancement',
  enhancement: 'Review/Enhancement',
  review: 'Review/Enhancement',
};

/** @param {unknown} value */
export function normalizeProjectType(value) {
  if (!value) return null;
  const key = String(value).trim().toLowerCase().replace(/[\s-]+/g, '_');
  return PROJECT_TYPE_LABELS[key] ?? String(value);
}

/** @param {unknown} status */
export function mapPlanWorkflowStatus(status) {
  if (!status) return 'Not Started';

  const key = String(status).trim().toLowerCase();

  if (['draft'].includes(key)) return 'Draft';
  if (['not_started', 'not started', 'pending'].includes(key)) return 'Not Started';
  if (['under_review', 'pending_review', 'pending review'].includes(key)) {
    return 'Pending Review';
  }

  if (
    [
      'submitted',
      'planning',
      'awaiting_review',
      'submitted_for_review',
      'pending_approval',
    ].includes(key)
  ) {
    return 'Submitted';
  }
  if (['returned'].includes(key)) return 'Returned';
  if (['approved'].includes(key)) return 'Approved';

  return String(status);
}

/**
 * Derive implementation-plan review status from project fields and plan payload.
 * The hosted API often returns activities as a bare array with no plan status wrapper.
 * @param {Record<string, unknown>} project
 * @param {unknown} [planPayload]
 */
export function resolveImplementationPlanStatus(project, planPayload = null) {
  const plan = planPayload ? extractPlanPayload(planPayload) : { activities: [], status: null };
  const explicitPlanStatus = pick(
    project,
    'implementation_plan_status',
    'implementationPlanStatus',
    'plan_status',
    'planStatus'
  );

  // Explicit plan state is authoritative, including draft and returned plans.
  const status = explicitPlanStatus ?? plan.status;
  if (status) return mapPlanWorkflowStatus(status);

  // Registration submission and project workflow do not imply plan submission.
  const submittedAt = pick(project, ...PLAN_SUBMITTED_FIELDS);
  return submittedAt ? 'Submitted' : 'Not Started';
}

const PLAN_SUBMITTED_FIELDS = [
  'plan_submitted_at',
  'planSubmittedAt',
  'implementation_plan_submitted_at',
  'implementationPlanSubmittedAt',
];

const RECORD_DATE_FIELDS = ['updated_at', 'updatedAt', 'created_at', 'createdAt'];

/** @param {Array<Record<string, unknown>>} [records] @param {string[]} [fields] */
function latestRecordDate(records = [], fields = RECORD_DATE_FIELDS) {
  let latest = null;

  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    for (const field of fields) {
      const normalized = normalizeApiDate(record[field]);
      if (normalized && (!latest || normalized > latest)) {
        latest = normalized;
      }
    }
  }

  return latest;
}

/** @param {Record<string, unknown>} project @param {{ lastUpdated?: unknown; activities?: Array<Record<string, unknown>> }} plan */
function resolvePlanTimestamps(project, plan = {}) {
  const submittedAt = pick(project, ...PLAN_SUBMITTED_FIELDS);
  const activityUpdated = latestRecordDate(plan.activities);
  const lastUpdated =
    normalizeApiDate(plan.lastUpdated) ??
    normalizeApiDate(submittedAt) ??
    normalizeApiDate(pick(project, 'updated_at', 'updatedAt')) ??
    activityUpdated;

  return {
    lastUpdated,
    dateSubmitted: normalizeApiDate(submittedAt) ?? lastUpdated,
  };
}

/** @param {Record<string, unknown>} project */
export function pickProjectId(project) {
  return pick(project, 'project_id', 'id', 'projectId');
}

/** @param {Record<string, unknown>} project */
export function pickPlannerInfo(project) {
  const planner = pick(project, 'assigned_planner', 'assignedPlanner', 'planner');
  const plannerId = pick(
    project,
    'assigned_planner_id',
    'assignedPlannerId',
    'planner_id',
    'plannerId'
  );
  const plannerName =
    typeof planner === 'object' && planner !== null
      ? pick(planner, 'name')
      : typeof planner === 'string'
        ? planner
        : pick(project, 'planner_name', 'plannerName');

  return {
    plannerId: plannerId ?? (typeof planner === 'object' ? pick(planner, 'user_id', 'id') : null),
    plannerName,
  };
}

/** @param {Record<string, unknown>} project */
export function pickReviewerInfo(project) {
  const reviewer = pick(project, 'reviewer', 'project_reviewer', 'projectReviewer');
  const reviewerId = pick(project, 'reviewer_id', 'reviewerId');
  const reviewerName =
    typeof reviewer === 'object' && reviewer !== null
      ? pick(reviewer, 'name')
      : typeof reviewer === 'string'
        ? reviewer
        : pick(project, 'reviewer_name', 'reviewerName');

  return {
    reviewerId:
      reviewerId ?? (typeof reviewer === 'object' ? pick(reviewer, 'user_id', 'id') : null),
    reviewerName,
  };
}

/** @param {Record<string, unknown>} project */
export function mapProjectActivityLabel(project) {
  return (
    pick(project, 'activity_name', 'activityName', 'activity', 'project_activity', 'projectActivity') ??
    pick(project, 'manual_activity', 'manualActivity') ??
    null
  );
}

/** @param {unknown} status */
export function mapRtmWorkflowStatus(status) {
  if (!status) return 'Draft';

  const key = String(status).trim().toLowerCase();
  if (key === 'draft') return 'Draft';
  if (['under_review', 'pending_review', 'pending review'].includes(key)) return 'Pending Review';
  if (key === 'returned') return 'Returned';
  if (key === 'approved') return 'Approved';
  return mapPlanWorkflowStatus(status);
}

/** @param {Record<string, unknown>} project */
export function mapProjectSummary(project) {
  const { plannerId, plannerName } = pickPlannerInfo(project);
  const workflowStage = pick(project, 'phase', 'workflow_stage', 'stage', 'workflowStage');
  const workflowStatus = pick(project, 'workflow_status', 'status', 'workflowStatus');

  return {
    id: pickProjectId(project),
    projectName: pick(project, 'name', 'project_name', 'projectName') ?? 'Untitled Project',
    category: normalizeCategoryLabel(pick(project, 'category')),
    projectType: normalizeProjectType(
      pick(project, 'project_type', 'projectType', 'type', 'implementation_type')
    ),
    activity: mapProjectActivityLabel(project),
    assignedPlanner: plannerName,
    assignedPlannerId: plannerId,
    workflowStage,
    workflowStatus,
    planStatus: mapPlanWorkflowStatus(
      pick(
        project,
        'implementation_plan_status',
        'implementationPlanStatus',
        'plan_status',
        'planStatus'
      )
    ),
    rtmStatus: mapRtmWorkflowStatus(
      pick(project, 'rtm_status', 'rtmStatus', 'rtm_review_status', 'rtmReviewStatus')
    ),
    overallProgress: Number(
      pick(project, 'overall_progress', 'overallProgress', 'progress_percent', 'progressPercent') ?? 0
    ),
    plannedEnd: pick(
      project,
      'planned_end_date',
      'plannedEndDate',
      'planned_end',
      'plannedEnd'
    ),
    projectStatus: mapExecutionProjectStatus(project),
    raw: project,
  };
}

/** @param {Record<string, unknown>} project */
function mapExecutionProjectStatus(project) {
  const workflowStage = pick(project, 'workflow_stage', 'stage', 'workflowStage');
  const workflowStatus = pick(project, 'workflow_status', 'status', 'workflowStatus');
  const progress = Number(
    pick(project, 'overall_progress', 'overallProgress', 'progress_percent', 'progressPercent') ?? 0
  );

  if (workflowStage === 'archived' || workflowStatus === 'closed') return 'Completed';
  if (workflowStage === 'execution' || workflowStatus === 'ongoing') {
    return progress >= 100 ? 'Completed' : 'Ongoing';
  }
  if (progress > 0 && progress < 100) return 'Ongoing';
  if (progress >= 100) return 'Completed';
  return 'Not Started';
}

/** @param {unknown} payload */
export function extractPlanPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { activities: [], status: null, reviewComments: null, lastUpdated: null };
  }

  // Hosted API returns the activity list directly in `data` (array), not wrapped in a plan object.
  if (Array.isArray(payload)) {
    const lastUpdated = latestRecordDate(payload);
    return {
      activities: payload,
      status: null,
      reviewComments: null,
      lastUpdated,
      raw: payload,
    };
  }

  const root = /** @type {Record<string, unknown>} */ (payload);
  const plan = root.implementation_plan ?? root.implementationPlan ?? root.plan ?? root;

  return {
    activities: unwrapList(
      plan.activities ??
        plan.plan_activities ??
        plan.planActivities ??
        root.activities ??
        root.plan_activities ??
        root.planActivities
    ),
    status: pick(plan, 'status', 'plan_status', 'planStatus', 'workflow_status', 'workflowStatus'),
    reviewComments: pick(
      plan,
      'review_comments',
      'reviewComments',
      'return_comments',
      'returnComments',
      'comments'
    ),
    lastUpdated: normalizeApiDate(
      pick(plan, 'updated_at', 'updatedAt', 'last_updated', 'lastUpdated')
    ),
    raw: plan,
  };
}

/** @param {unknown} payload */
export function extractRtmRequirements(payload) {
  if (!payload || typeof payload !== 'object') return [];

  const root = /** @type {Record<string, unknown>} */ (payload);
  const rtm = root.rtm ?? root.requirements ?? root;

  return unwrapList(
    root.rtm_requirements ??
      root.rtmRequirements ??
      root.requirements ??
      rtm.requirements ??
      rtm.items ??
      rtm
  );
}

/** @param {Record<string, unknown>} activity */
export function mapPlanActivity(activity) {
  const responsible = pick(activity, 'responsible_person', 'responsiblePerson', 'responsible');
  const responsibleUser = pick(activity, 'responsible_user', 'responsibleUser');
  const responsibleUserId =
    pick(activity, 'responsible_user_id', 'responsibleUserId') ??
    (typeof responsibleUser === 'object' && responsibleUser !== null
      ? pick(responsibleUser, 'user_id', 'id')
      : null) ??
    (typeof responsible === 'object' && responsible !== null
      ? pick(responsible, 'user_id', 'id')
      : null);
  const responsibleNameFromApi =
    pick(activity, 'responsible_user_name', 'responsibleUserName', 'responsible_person_name', 'responsiblePersonName') ??
    (typeof responsibleUser === 'object' && responsibleUser !== null
      ? pick(responsibleUser, 'name')
      : null) ??
    (typeof responsible === 'object' && responsible !== null
      ? pick(responsible, 'name')
      : null) ??
    (typeof responsible === 'string' ? responsible : null);

  let responsibleName = responsibleNameFromApi;
  if (isUnresolvedResponsibleName(responsibleName, responsibleUserId)) {
    responsibleName = null;
  }

  const documents = unwrapList(activity.documents ?? activity.deliverables);
  const primaryDocument = documents[0] ? mapDocument(documents[0]) : null;

  return {
    id: pick(activity, 'plan_activity_id', 'planActivityId', 'activity_id', 'id'),
    name: pick(activity, 'name', 'activity_name', 'activityName') ?? '',
    deliverable:
      pick(activity, 'expected_deliverable', 'expectedDeliverable', 'deliverable') ?? '',
    startDate:
      toIsoDate(
        pick(
          activity,
          'planned_start_date',
          'plannedStartDate',
          'planned_start',
          'plannedStart',
          'start_date',
          'startDate'
        )
      ) || '',
    endDate:
      toIsoDate(
        pick(
          activity,
          'planned_end_date',
          'plannedEndDate',
          'planned_end',
          'plannedEnd',
          'end_date',
          'endDate'
        )
      ) || '',
    responsible: responsibleName ?? null,
    responsibleUserId: responsibleUserId ?? null,
    isKeyDeliverable: Boolean(
      pick(activity, 'is_key_deliverable', 'isKeyDeliverable')
    ),
    actualStart: pick(
      activity,
      'actual_start_date',
      'actualStartDate',
      'actual_start',
      'actualStart'
    ),
    actualEnd: pick(
      activity,
      'actual_end_date',
      'actualEndDate',
      'actual_end',
      'actualEnd'
    ),
    status: deriveActivityStatus(
      pick(activity, 'actual_start_date', 'actualStartDate', 'actual_start', 'actualStart'),
      pick(activity, 'actual_end_date', 'actualEndDate', 'actual_end', 'actualEnd')
    ),
    document: primaryDocument?.name
      ? { name: primaryDocument.name, size: primaryDocument.size ?? null }
      : null,
    documents: documents.map(mapExecutionDocument),
    remarksHistory: [],
    raw: activity,
  };
}

/** @param {Record<string, unknown>} doc */
export function mapExecutionDocument(doc) {
  const mapped = mapDocument(doc);
  const statusRaw = pick(doc, 'status', 'document_status', 'documentStatus');
  let status = 'Missing';

  if (statusRaw) {
    const key = String(statusRaw).toLowerCase();
    if (['uploaded', 'approved', 'active'].includes(key)) status = 'Uploaded';
    else if (['returned', 'rejected'].includes(key)) status = 'Returned';
    else status = String(statusRaw);
  } else if (mapped.documentId || mapped.name) {
    status = 'Uploaded';
  }

  return {
    id: mapped.documentId ?? pick(doc, 'id'),
    name:
      pick(doc, 'label', 'required_document', 'requiredDocument', 'type', 'document_type') ??
      mapped.name ??
      'Document',
    status,
    fileName: mapped.name ?? null,
    fileType: mapped.type ?? null,
    downloadPath: mapped.downloadPath ?? null,
    returnComment: pick(doc, 'return_comment', 'returnComment', 'review_comment', 'reviewComment'),
    raw: doc,
  };
}

/** @param {Record<string, unknown>} project @param {unknown} [planPayload] @param {Map<string, string>} [userLookup] */
export function mapPpPlanRow(project, planPayload = null, userLookup = null) {
  const summary = mapProjectSummary(project);
  const { reviewerName } = pickReviewerInfo(project);
  const plan = planPayload ? extractPlanPayload(planPayload) : { activities: [], status: null };
  let activities = plan.activities.map(mapPlanActivity);

  if (userLookup?.size) {
    activities = enrichPlanActivitiesWithUserNames(activities, userLookup);
  }

  const status = resolveImplementationPlanStatus(project, planPayload);
  const { lastUpdated, dateSubmitted } = resolvePlanTimestamps(project, plan);

  return {
    id: String(summary.id),
    projectId: summary.id,
    projectName: summary.projectName,
    category: summary.category,
    projectType: summary.projectType,
    activity: summary.activity,
    plannerId: summary.assignedPlannerId,
    projectReviewer: reviewerName,
    activityCount: activities.length,
    deliverablesAttached: activities.filter((a) => a.document).length,
    deliverablesTotal: activities.length,
    status,
    lastUpdated,
    dateSubmitted,
    reviewComments: plan.reviewComments ?? null,
    activities,
    raw: { project, plan: planPayload },
  };
}

/** @param {Record<string, unknown>} project @param {unknown} [planPayload] @param {Map<string, string>} [userLookup] */
export function mapReviewPlanRow(project, planPayload = null, userLookup = null) {
  const row = mapPpPlanRow(project, planPayload, userLookup);

  return {
    ...row,
    submittedBy: pickPlannerInfo(project).plannerName ?? '—',
    dateSubmitted: row.dateSubmitted ?? row.lastUpdated,
  };
}

/** @param {unknown} name @param {unknown} userId */
export function isUnresolvedResponsibleName(name, userId) {
  if (userId == null) return false;
  if (name == null || name === '') return true;
  return String(name).trim() === String(userId).trim();
}

/** @param {Array<{ id?: unknown; user_id?: unknown; userId?: unknown; name?: string }>} users */
export function buildUserNameLookup(users = []) {
  const lookup = new Map();

  for (const user of users) {
    if (!user || typeof user !== 'object') continue;
    const id = pick(user, 'user_id', 'id', 'userId');
    const name = pick(user, 'name');
    if (id != null && name) {
      lookup.set(String(id), String(name));
    }
  }

  return lookup;
}

/** @param {unknown} userId @param {Map<string, string> | null | undefined} lookup */
export function resolveUserDisplayName(userId, lookup) {
  if (userId == null || !lookup?.size) return null;
  return lookup.get(String(userId)) ?? null;
}

/** @param {Record<string, unknown>[]} activities @param {Map<string, string>} lookup */
export function enrichPlanActivitiesWithUserNames(activities, lookup) {
  if (!lookup?.size || !Array.isArray(activities)) return activities;

  return activities.map((activity) => {
    const userId = activity.responsibleUserId;
    if (userId == null) return activity;

    const resolved = resolveUserDisplayName(userId, lookup);
    if (!resolved) return activity;

    if (!activity.responsible || isUnresolvedResponsibleName(activity.responsible, userId)) {
      return { ...activity, responsible: resolved };
    }

    return activity;
  });
}

/** @param {unknown} source */
export function mapProjectTeamMemberOptions(source) {
  const teamMembers = Array.isArray(source)
    ? source
    : source?.team_members ??
      source?.teamMembers ??
      source?.project_members ??
      source?.projectMembers ??
      source?.members ??
      [];

  if (!Array.isArray(teamMembers)) return [];

  return teamMembers
    .map((member) => {
      if (typeof member === 'object' && member !== null) {
        const user = member.user ?? member.member ?? null;
        const id =
          pick(member, 'user_id', 'id', 'member_id', 'memberId') ??
          (user && typeof user === 'object'
            ? pick(user, 'user_id', 'id', 'userId')
            : null);
        const name =
          pick(member, 'name') ??
          (user && typeof user === 'object' ? pick(user, 'name') : null) ??
          (id != null ? `User ${id}` : null);

        return { id, name };
      }

      return { id: member, name: `User ${member}` };
    })
    .filter((member) => member.id != null && member.name);
}

/** @param {Record<string, unknown>} activity */
export function mapActivityPayloadToApi(activity) {
  const responsibleUserId =
    activity.responsibleUserId ?? activity.responsible_user_id ?? null;

  const body = {
    name: activity.name?.trim(),
    deliverable: activity.deliverable?.trim(),
    planned_start_date: activity.startDate,
    planned_end_date: activity.endDate,
    is_key_deliverable: Boolean(
      activity.isKeyDeliverable ?? activity.is_key_deliverable
    ),
  };

  if (responsibleUserId != null && responsibleUserId !== '') {
    const parsed = Number(responsibleUserId);
    body.responsible_user_id = Number.isFinite(parsed) ? parsed : responsibleUserId;
  }

  Object.keys(body).forEach((key) => {
    if (body[key] == null || body[key] === '') delete body[key];
  });

  return body;
}

/** @param {Record<string, unknown>} remark */
export function mapRemarkHistoryEntry(remark) {
  const performer = remark.creator ?? remark.user ?? remark.performer ?? null;

  return {
    id:
      pick(remark, 'requirement_remark_history_id', 'id') ??
      `${pick(remark, 'created_at', 'createdAt', 'date')}-${pick(remark, 'remarks', 'text', 'remark')}`,
    date: String(pick(remark, 'created_at', 'createdAt', 'date') ?? '').slice(0, 10),
    author:
      pick(remark, 'author', 'author_name', 'authorName', 'created_by_name', 'createdByName') ??
      (typeof performer === 'object' && performer !== null ? performer.name : null) ??
      'User',
    text:
      pick(remark, 'remarks', 'text', 'remark', 'content', 'body') ?? '',
  };
}

/** @param {Record<string, unknown>} project @param {unknown} planPayload @param {unknown} [executionPayload] @param {unknown[]} [documents] */
export function mapExecutionProject(project, planPayload, executionPayload = null, documents = []) {
  const summary = mapProjectSummary(project);
  const plan = extractPlanPayload(planPayload);
  const activities = plan.activities.map((activity) => {
    const mapped = mapPlanActivity(activity);
    const activityDocuments = documents.filter((doc) => {
      const activityId = pick(doc, 'plan_activity_id', 'planActivityId', 'activity_id', 'activityId');
      return activityId != null && String(activityId) === String(mapped.id);
    });

    return {
      ...mapped,
      plannedStart: mapped.startDate,
      plannedEnd: mapped.endDate,
      documents:
        activityDocuments.length > 0
          ? activityDocuments.map(mapExecutionDocument)
          : mapped.documents,
    };
  });

  const executionActivities = unwrapList(
    executionPayload?.activities ?? executionPayload?.execution_activities
  );

  const mergedActivities = activities.map((activity) => {
    const execution = executionActivities.find(
      (row) =>
        String(pick(row, 'activity_id', 'id', 'plan_activity_id', 'planActivityId')) ===
        String(activity.id)
    );

    if (!execution) return activity;

    const actualStart =
      pick(execution, 'actual_start_date', 'actualStartDate', 'actual_start', 'actualStart') ??
      activity.actualStart;
    const actualEnd =
      pick(execution, 'actual_end_date', 'actualEndDate', 'actual_end', 'actualEnd') ??
      activity.actualEnd;

    return {
      ...activity,
      actualStart,
      actualEnd,
      status: deriveActivityStatus(actualStart, actualEnd),
    };
  }).map((activity) => {
    let documents = activity.documents ?? [];

    if (!documents.length) {
      documents = [
        {
          id: `deliverable-${activity.id}`,
          name: 'Deliverable Evidence',
          status: 'Missing',
          fileName: null,
          fileType: null,
          downloadPath: null,
          returnComment: null,
        },
      ];
    }

    documents = documents.map((doc) => {
      if (doc.downloadPath) return doc;
      if (summary.id && doc.id && !String(doc.id).startsWith('deliverable-')) {
        return {
          ...doc,
          downloadPath: API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(summary.id, doc.id),
        };
      }
      return doc;
    });

    return { ...activity, documents };
  });

  const progress =
    Number(
      pick(
        executionPayload,
        'overall_progress',
        'overallProgress',
        'progress_percent',
        'progressPercent'
      )
    ) ||
    summary.overallProgress ||
    computeOverallImplementationStatus(mergedActivities);

  return {
    id: `prog-${summary.id}`,
    projectId: summary.id,
    projectNumber: pick(project, 'reference', 'project_code', 'projectCode') ?? summary.id,
    projectName: summary.projectName,
    category: summary.category,
    projectType: summary.projectType,
    projectActivity: summary.activity,
    projectStatus: mapExecutionProjectStatus({ ...project, overall_progress: progress }),
    plannerId: summary.assignedPlannerId,
    assignedPlanner: summary.assignedPlanner,
    overallProgress: progress,
    lastUpdated: normalizeApiDate(pick(project, 'updated_at', 'updatedAt')) ?? null,
    activities: mergedActivities,
    raw: { project, planPayload, executionPayload },
  };
}

/** @param {Record<string, unknown>} requirement @param {Record<string, unknown>} project */
export function mapRtmRequirement(requirement, project) {
  const summary = mapProjectSummary(project);
  const reviewStatusRaw = pick(
    requirement,
    'review_status',
    'reviewStatus',
    'status',
    'workflow_status'
  );
  const reviewStatusMap = {
    draft: 'Draft',
    pending: 'Pending',
    pending_review: 'Pending Review',
    approved: 'Approved',
    rejected: 'Returned',
    returned: 'Returned',
  };
  const reviewKey = String(reviewStatusRaw ?? 'draft').toLowerCase();
  const reviewStatus = reviewStatusMap[reviewKey] ?? mapPlanWorkflowStatus(reviewStatusRaw);

  const actualStart = pick(
    requirement,
    'actual_start_date',
    'actualStartDate',
    'actual_start',
    'actualStart'
  );
  const actualEnd = pick(
    requirement,
    'actual_end_date',
    'actualEndDate',
    'actual_end',
    'actualEnd'
  );

  const tests = unwrapList(requirement.tests).map(mapRequirementTest);
  // Backend already orders tests latest-first (tested_at desc, requirement_test_id desc).
  const latestTest = tests[0] ?? null;
  const testResult = latestTest?.result ?? null;

  const item = enrichRtmItem({
    id: pick(
      requirement,
      'project_requirement_id',
      'requirement_id',
      'id',
      'rtm_requirement_id',
      'rtmRequirementId'
    ),
    srsReference: pick(requirement, 'srs_reference', 'srsReference', 'reference') ?? '',
    requirement: pick(requirement, 'requirement', 'description', 'text') ?? '',
    activityId: pick(requirement, 'plan_activity_id', 'planActivityId', 'activityId'),
    activityName: pick(requirement.activity, 'name') ?? pick(requirement, 'activityName', 'activity_name'),
    projectId: summary.id,
    projectName: summary.projectName,
    plannerId: summary.assignedPlannerId,
    submittedBy: summary.assignedPlanner ?? 'Project Planner',
    reviewStatus,
    plannedStart: pick(
      requirement,
      'planned_start_date',
      'plannedStartDate',
      'planned_start',
      'plannedStart'
    ),
    plannedEnd: pick(
      requirement,
      'planned_end_date',
      'plannedEndDate',
      'planned_end',
      'plannedEnd'
    ),
    actualStart,
    actualEnd,
    remarks:
      typeof requirement.remarks === 'string' && requirement.remarks.trim()
        ? requirement.remarks
        : pick(
            unwrapList(requirement.remark_history ?? requirement.remarkHistory).at(-1),
            'remarks',
            'text',
            'remark'
          ) ?? '',
    documents: unwrapList(requirement.documents).map((doc) => {
      const documentId = pick(doc, 'project_document_id', 'id');
      return {
        id: documentId,
        name: doc.name ?? 'Document',
        fileType: doc.type ?? doc.name?.split('.').pop()?.toUpperCase() ?? 'PDF',
        downloadPath:
          pick(doc, 'download_url', 'downloadPath') ??
          (summary.id && documentId
            ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(summary.id, documentId)
            : null),
      };
    }),
    remarksHistory: unwrapList(requirement.remark_history ?? requirement.remarkHistory).map(
      mapRemarkHistoryEntry
    ),
    testResult,
    testComments: latestTest?.remarks ?? '',
    testType: latestTest?.type ?? 'FAT',
    tests,
    reviewComments: pick(requirement, 'review_comments', 'reviewComments', 'comments') ?? '',
  });

  return { ...item, raw: requirement };
}

/** @param {Record<string, unknown>} raw — a single requirement_tests row from the API */
export function mapRequirementTest(raw) {
  const resultRaw = String(pick(raw, 'result', 'test_result', 'testResult') ?? '').toLowerCase();
  const result =
    resultRaw === 'pass' || resultRaw === 'passed'
      ? 'Pass'
      : resultRaw === 'fail' || resultRaw === 'failed'
        ? 'Fail'
        : null;

  return {
    id: pick(raw, 'requirement_test_id', 'id'),
    type: pick(raw, 'type', 'test_type', 'testType') ?? 'FAT',
    result,
    // The backend column is `comments`; `remarks` is kept as a fallback in case that ever changes.
    remarks: pick(raw, 'comments', 'remarks', 'test_comments', 'testComments') ?? '',
    testedAt: pick(raw, 'tested_at', 'testedAt') ?? null,
    testedBy: pick(raw, 'tested_by', 'testedBy') ?? null,
    evidenceName: pick(raw, 'evidence_name', 'evidenceName') ?? null,
    finalizedAt: pick(raw, 'finalized_at', 'finalizedAt') ?? null,
    finalizedBy: pick(raw, 'finalized_by', 'finalizedBy') ?? null,
  };
}

/** @param {Record<string, unknown>} project @param {unknown[]} requirements */
export function mapRtmProjectRow(project, requirements = []) {
  const summary = mapProjectSummary(project);
  const mappedRequirements = requirements.map((req) => mapRtmRequirement(req, project));
  const approvedRequirements = mappedRequirements.filter((item) => item.reviewStatus === 'Approved');

  return {
    projectId: summary.id,
    projectCode: pick(project, 'reference', 'project_code', 'projectCode') ?? String(summary.id),
    projectName: summary.projectName,
    category: summary.category,
    projectType: summary.projectType ?? 'New Implementation',
    projectActivity: summary.activity ?? summary.projectName,
    assignedPlanner: summary.assignedPlanner,
    plannerId: summary.assignedPlannerId,
    projectStatus: summary.projectStatus ?? 'Ongoing',
    rtmStatus: computeProjectRtmStatus(mappedRequirements),
    overallImplementation: computeOverallImplementationStatus(approvedRequirements),
    requirementCount: mappedRequirements.length,
    raw: project,
  };
}

/** @param {Record<string, unknown>} data */
export function mapRtmRequirementCreateBody(data) {
  const body = {
    plan_activity_id: data.activityId ?? data.planActivityId,
    reference: data.srsReference?.trim() ?? '',
    description: data.requirement?.trim(),
    planned_start_date: data.plannedStart,
    planned_end_date: data.plannedEnd,
    remarks: data.remarks?.trim(),
  };

  return Object.fromEntries(
    Object.entries(body).filter(([, value]) => value != null && value !== '')
  );
}

/** @param {Record<string, unknown>} updates */
export function mapActivityProgressBody(updates) {
  const body = {};

  if (updates.actualStart != null) body.actual_start_date = updates.actualStart;
  if (updates.actualEnd != null) body.actual_end_date = updates.actualEnd;
  if (updates.newRemark?.trim()) body.remarks = updates.newRemark.trim();

  return body;
}

/** @param {Record<string, unknown>} updates */
export function mapRequirementProgressBody(updates) {
  return mapActivityProgressBody(updates);
}

/** @param {Record<string, unknown>} project */
export function isPlanningPhase(project) {
  const stage = pick(project, 'workflow_stage', 'stage', 'workflowStage');
  return stage === 'planning' || stage == null;
}

/** @param {Record<string, unknown>} project */
export function isExecutionPhase(project) {
  const stage = pick(project, 'workflow_stage', 'stage', 'workflowStage');
  return stage === 'execution' || stage === 'archived';
}

/** @param {Record<string, unknown>} project @param {string | number | null} userId */
export function isAssignedPlanner(project, userId) {
  if (!userId) return true;
  const { plannerId } = pickPlannerInfo(project);
  return plannerId != null && String(plannerId) === String(userId);
}

/** @param {unknown[]} requirements */
export function summarizeRequirementImplementation(requirements) {
  if (!requirements.length) return 0;
  const total = requirements.reduce((sum, item) => {
    const status = deriveImplementationStatus(item.actualStart, item.actualEnd);
    if (status === 'Completed') return sum + 100;
    if (status === 'Ongoing') return sum + 50;
    return sum;
  }, 0);
  return Math.round((total / requirements.length) * 10) / 10;
}
