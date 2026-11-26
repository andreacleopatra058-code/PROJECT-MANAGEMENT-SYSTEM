import { pickField, unwrapList } from '../../../lib/apiHelpers';
import { mapProjectActivityLabel } from '../../shared/utils/projectMappers';

export { unwrapList };

const CATEGORY_LABELS = {
  system: 'System',
  infrastructure: 'Infrastructure',
  security: 'Security',
};

const DOCUMENT_TYPE_TO_KEY = {
  concept_note: 'conceptNote',
  ega_letter: 'egaLetter',
  feasibility_study: 'feasibilityStudy',
};

const DOCUMENT_KEY_TO_TYPE = {
  conceptNote: 'concept_note',
  egaLetter: 'ega_letter',
  feasibilityStudy: 'feasibility_study',
};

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

/** @param {unknown} value — UI label to API slug for register/details */
export function projectTypeToApiValue(value) {
  const label = normalizeProjectType(value);
  if (!label) return null;

  if (label === 'New Implementation') return 'new_implementation';
  if (label === 'Review/Enhancement') return 'enhancement';

  return String(label).trim().toLowerCase().replace(/[\s-]+/g, '_');
}

const pick = pickField;

/** @param {unknown} value */
export function normalizeCategoryLabel(value) {
  if (!value) return 'System';
  const key = String(value).toLowerCase();
  return CATEGORY_LABELS[key] ?? String(value);
}

function normalizeCategory(value) {
  return normalizeCategoryLabel(value);
}

/** @param {unknown} category — display label for UI (System, Infrastructure, Security), also used for /categories/{category}/ paths and POST bodies */
export function categoryToApiValue(category) {
  return normalizeCategory(category);
}

/**
 * Map backend workflow fields to frontend registration status labels.
 * @param {Record<string, unknown>} project
 */
export function mapRegistrationStatus(project) {
  const stage = pick(project, 'phase', 'workflow_stage', 'stage', 'workflowStage');
  const status = pick(project, 'workflow_status', 'status', 'workflowStatus');

  if (stage === 'registration') {
    if (status === 'draft') return 'Draft';
    if (status === 'blocked') return 'Blocked';
    return 'Not Started';
  }

  if (stage === 'planning' && status === 'not_started') {
    return 'Not Started';
  }

  if (status === 'draft') return 'Draft';
  if (status === 'blocked') return 'Blocked';

  return 'Not Started';
}

/** @param {unknown} type */
function normalizeDocumentKey(type) {
  if (!type) return null;

  const text = String(type).trim().toLowerCase();
  if (text.includes('concept')) return 'conceptNote';
  if (text.includes('ega')) return 'egaLetter';
  if (text.includes('feasibility')) return 'feasibilityStudy';

  const normalized = text
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_');

  return DOCUMENT_TYPE_TO_KEY[normalized] ?? DOCUMENT_TYPE_TO_KEY[type] ?? null;
}

/** @param {unknown} value */
export function inferDocumentKeyFromText(value) {
  return normalizeDocumentKey(value);
}

/** @param {Record<string, unknown>} doc */
export function mapDocument(doc) {
  const type = pick(doc, 'type', 'document_type', 'documentType', 'label', 'name');
  const key = normalizeDocumentKey(type) ?? inferDocumentKeyFromText(pick(doc, 'name', 'label'));
  const nestedDocument = doc.document ?? doc.document_data ?? doc.documentData;
  const latestVersion = doc.latest_version ?? doc.latestVersion;
  const versionMeta =
    latestVersion && typeof latestVersion === 'object' ? latestVersion : null;
  const nestedMeta =
    nestedDocument && typeof nestedDocument === 'object' ? nestedDocument : null;

  const documentId =
    pick(doc, 'document_id', 'id', 'documentId', 'uuid', 'project_document_id', 'projectDocumentId') ??
    (nestedMeta
      ? pick(nestedMeta, 'document_id', 'id', 'documentId', 'uuid', 'project_document_id')
      : undefined) ??
    (versionMeta ? pick(versionMeta, 'document_id', 'id', 'documentId', 'uuid') : undefined);

  const name =
    pick(doc, 'name', 'file_name', 'fileName', 'original_name', 'filename') ??
    (nestedMeta
      ? pick(nestedMeta, 'name', 'file_name', 'fileName', 'original_name', 'filename')
      : undefined) ??
    (versionMeta
      ? pick(versionMeta, 'name', 'file_name', 'fileName', 'original_name', 'filename')
      : undefined) ??
    'document.pdf';

  const downloadPath =
    pick(doc, 'download_url', 'downloadUrl', 'download_path', 'downloadPath', 'url', 'file_url', 'fileUrl') ??
    (nestedMeta
      ? pick(nestedMeta, 'download_url', 'downloadUrl', 'download_path', 'downloadPath', 'url')
      : undefined) ??
    (versionMeta
      ? pick(versionMeta, 'download_url', 'downloadUrl', 'download_path', 'downloadPath', 'url')
      : undefined);

  return {
    key,
    documentId,
    name,
    size:
      pick(doc, 'file_size', 'size', 'fileSize') ??
      (nestedMeta ? pick(nestedMeta, 'file_size', 'size', 'fileSize') : null) ??
      (versionMeta ? pick(versionMeta, 'file_size', 'size', 'fileSize') : null),
    type: pick(doc, 'type', 'document_type', 'documentType'),
    downloadPath,
    previewUrl: downloadPath,
    reviewStatus: pick(doc, 'review_status', 'reviewStatus') ?? 'pending',
    reviewRemarks: pick(doc, 'review_remarks', 'reviewRemarks'),
  };
}

/** @param {Record<string, unknown>} project */
function collectProjectDocuments(project) {
  /** @type {Record<string, { documentId?: unknown; name?: string; size?: unknown; type?: unknown }>} */
  const docMap = {};

  const addDocument = (doc, fallbackType) => {
    if (!doc || typeof doc !== 'object') return;

    const payload =
      fallbackType && !pick(doc, 'type', 'document_type', 'documentType')
        ? { ...doc, type: fallbackType }
        : doc;
    const mapped = mapDocument(payload);
    const key =
      mapped.key ??
      inferDocumentKeyFromText(pick(payload, 'name', 'label', 'type', 'document_type'));
    if (!key) return;

    const existing = docMap[mapped.key] ?? docMap[key] ?? {};
    docMap[key] = {
      documentId: mapped.documentId ?? existing.documentId,
      name: mapped.name ?? existing.name,
      size: mapped.size ?? existing.size,
      type: mapped.type ?? existing.type,
      downloadPath: mapped.downloadPath ?? existing.downloadPath,
      previewUrl: mapped.previewUrl ?? existing.previewUrl,
      raw: payload,
    };
  };

  [
    project.documents,
    project.initial_documents,
    project.initialDocuments,
    project.registration_documents,
    project.registrationDocuments,
  ]
    .filter(Array.isArray)
    .forEach((documents) => documents.forEach((doc) => addDocument(doc)));

  Object.entries(DOCUMENT_TYPE_TO_KEY).forEach(([apiType, fieldKey]) => {
    const raw = project[apiType] ?? project[fieldKey];
    if (raw && typeof raw === 'object') {
      addDocument(raw, apiType);
    }
  });

  return docMap;
}

/**
 * Merge document rows from GET /projects/{project}/documents into a registration record.
 * @param {Record<string, unknown>} registration
 * @param {unknown[]} documents
 */
export function mergeRegistrationDocuments(registration, documents) {
  if (!registration || !Array.isArray(documents) || !documents.length) {
    return registration;
  }

  const docMap = collectProjectDocuments({ documents, ...registration });

  return {
    ...registration,
    documentsList: documents,
    conceptNote: docMap.conceptNote ?? registration.conceptNote ?? null,
    egaLetter: docMap.egaLetter ?? registration.egaLetter ?? null,
    feasibilityStudy: docMap.feasibilityStudy ?? registration.feasibilityStudy ?? null,
  };
}

/** @param {Record<string, unknown>} project */
export function mapApiProjectToRegistration(project) {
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
        : null;

  const teamMembers = project.team_members ?? project.teamMembers ?? [];
  const teamMemberIds = Array.isArray(teamMembers)
    ? teamMembers.map((member) =>
        typeof member === 'object' && member !== null
          ? pick(member, 'user_id', 'id', 'member_id', 'memberId')
          : member
      )
    : project.team_member_ids ?? project.teamMemberIds ?? [];

  const teamMembersList = Array.isArray(teamMembers)
    ? teamMembers
        .map((member) => {
          if (typeof member === 'object' && member !== null) {
            const id = pick(member, 'user_id', 'id', 'member_id', 'memberId');
            return {
              id,
              name: pick(member, 'name') ?? (id != null ? `User ${id}` : 'Team member'),
            };
          }

          return { id: member, name: `User ${member}` };
        })
        .filter((member) => member.id != null)
    : [];

  const docMap = collectProjectDocuments(project);
  const documentsList = [
    ...(Array.isArray(project.documents) ? project.documents : []),
    ...(Array.isArray(project.initial_documents) ? project.initial_documents : []),
    ...(Array.isArray(project.initialDocuments) ? project.initialDocuments : []),
    ...(Array.isArray(project.registration_documents) ? project.registration_documents : []),
    ...(Array.isArray(project.registrationDocuments) ? project.registrationDocuments : []),
  ];

  const initiator = pick(
    project,
    'creator',
    'registered_by_user',
    'registeredByUser',
    'registered_by',
    'registeredBy',
    'created_by',
    'createdBy'
  );
  const initiatorName =
    typeof initiator === 'object' && initiator !== null ? pick(initiator, 'name') : initiator;

  const createdAt = pick(project, 'created_at', 'date_registered', 'dateRegistered', 'registered_at');

  return {
    id: pick(project, 'project_id', 'id', 'projectId'),
    projectName: pick(project, 'name', 'project_name', 'projectName') ?? 'Untitled Project',
    category: normalizeCategoryLabel(pick(project, 'category')),
    assignedPlanner: plannerName ?? null,
    assignedPlannerId: plannerId ?? (typeof planner === 'object' ? pick(planner, 'user_id', 'id') : null),
    status: mapRegistrationStatus(project),
    dateRegistered: createdAt ? String(createdAt).slice(0, 10) : null,
    description: pick(project, 'description') ?? '',
    budget: Number(pick(project, 'budget') ?? 0),
    teamMemberIds,
    teamMembersList,
    annualPlanReference: pick(
      project,
      'annual_plan_reference',
      'annualPlanReference',
      'plan_reference',
      'planReference'
    ),
    annualPlanId: pick(project, 'annual_plan_id', 'annualPlanId'),
    activity: pick(project, 'activity', 'activity_name', 'activityName') ?? mapProjectActivityLabel(project),
    manualActivity: pick(project, 'manual_activity', 'manualActivity'),
    useManualActivity: Boolean(pick(project, 'manual_activity', 'manualActivity')),
    planActivityId: pick(project, 'plan_activity_id', 'planActivityId'),
    projectType: normalizeProjectType(
      pick(project, 'project_type', 'projectType', 'type', 'implementation_type')
    ),
    registeredBy: initiatorName ?? null,
    conceptNote: docMap.conceptNote ?? null,
    egaLetter: docMap.egaLetter ?? null,
    feasibilityStudy: docMap.feasibilityStudy ?? null,
    documentsList,
    workflowStage: pick(project, 'phase', 'workflow_stage', 'stage', 'workflowStage'),
    workflowStatus: pick(project, 'workflow_status', 'status', 'workflowStatus'),
    raw: project,
  };
}

/** @param {{ reference?: string | null; financialYear?: string | null; label?: string | null }} plan */
export function formatAnnualPlanLabel(plan) {
  const reference = plan.reference?.trim();
  const year = plan.financialYear?.trim();

  if (reference && year) {
    return `${reference} (${year})`;
  }

  if (reference) {
    return reference;
  }

  return plan.label?.trim() || 'Annual plan';
}

/** @param {Record<string, unknown>} plan */
export function mapAnnualPlan(plan) {
  const reference = pick(plan, 'reference');

  return {
    id: pick(plan, 'annual_plan_id', 'id', 'plan_id', 'planId'),
    reference,
    label:
      pick(plan, 'title', 'label', 'name', 'reference', 'project_name', 'projectName') ??
      reference ??
      'Annual plan',
    category: normalizeCategoryLabel(pick(plan, 'category')),
    budget: Number(pick(plan, 'budget') ?? 0),
    financialYear: pick(plan, 'financial_year', 'financialYear', 'fiscal_year', 'fiscalYear'),
  };
}

/** @param {unknown} activity */
export function mapCategoryActivity(activity) {
  if (typeof activity === 'string') {
    return { id: activity, label: activity, name: activity };
  }

  return {
    id: pick(activity, 'project_activity_catalogue_id', 'plan_activity_id', 'id', 'activity_id', 'activityId'),
    label: pick(activity, 'name', 'label', 'activity_name', 'activityName') ?? 'Activity',
    name: pick(activity, 'name', 'label', 'activity_name', 'activityName') ?? 'Activity',
  };
}

/** @param {Record<string, unknown>} user */
export function mapUserOption(user) {
  return {
    id: pick(user, 'user_id', 'id', 'userId'),
    name: pick(user, 'name') ?? 'User',
    email: pick(user, 'email'),
    status: pick(user, 'status'),
    roles: user.roles ?? [],
    raw: user,
  };
}

/** @param {Record<string, unknown>} user */
export function isProjectPlanner(user) {
  return (user.roles ?? []).some((role) => {
    const roleId = pick(role, 'role_id', 'roleId', 'id');
    const roleName = String(pick(role, 'name', 'code') ?? '').toLowerCase();
    const revoked = role.pivot?.revoked_at;
    const active = role.pivot?.status !== 'revoked' && !revoked;
    return active && (roleId === 2 || roleName === 'pp' || roleName === 'project planner');
  });
}

/**
 * Map frontend registration form data to POST /projects/register (and PUT /details).
 * @param {Record<string, unknown>} payload Frontend form payload
 */
export function mapRegistrationPayloadToApi(payload) {
  const body = {
    name: payload.projectName,
    category: categoryToApiValue(payload.category),
    budget: Number(payload.budget) || 0,
  };

  if (payload.description) {
    body.description = payload.description;
  }

  if (payload.annualPlanReference) {
    body.annual_plan_reference = payload.annualPlanReference;
  }

  const activityName = payload.useManualActivity
    ? payload.manualActivity
    : payload.activity ?? payload.activityName;

  if (activityName) {
    body.activity_name = String(activityName).trim();
  }

  if (payload.assignedPlannerId) {
    body.planner_id = payload.assignedPlannerId;
  }

  const projectType = projectTypeToApiValue(payload.projectType);
  if (projectType) {
    body.project_type = projectType;
  }

  if (payload.pcaId) {
    body.pca_id = payload.pcaId;
  }

  return body;
}

/** @param {string} documentKey */
export function documentKeyToApiType(documentKey) {
  return DOCUMENT_KEY_TO_TYPE[documentKey];
}
