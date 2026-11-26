import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList as unwrapListHelper } from '../../../lib/apiHelpers';
import { buildUserNameLookup } from '../../shared/utils/projectMappers';
import {
  categoryToApiValue,
  documentKeyToApiType,
  isProjectPlanner,
  mapAnnualPlan,
  mapApiProjectToRegistration,
  mapCategoryActivity,
  mergeRegistrationDocuments,
  mapRegistrationPayloadToApi,
  mapUserOption,
  unwrapList,
} from '../utils/registrationMappers';

const INITIAL_DOCUMENT_KEYS = ['conceptNote', 'egaLetter', 'feasibilityStudy'];

/** @param {Record<string, unknown>} payload */
function resolveRemarks(payload) {
  return String(payload.remarks ?? '').trim();
}

/** @param {Record<string, unknown>} payload */
function extractFile(payload, key) {
  const meta = payload[key];
  if (!meta) return null;
  if (meta instanceof File) return meta;
  if (meta.file instanceof File) return meta.file;
  return null;
}

/**
 * @param {string | number} projectId
 * @param {Record<string, unknown>} payload
 */
async function uploadInitialDocuments(projectId, payload, remarks) {
  await Promise.all(
    INITIAL_DOCUMENT_KEYS.map(async (key) => {
      const file = extractFile(payload, key);
      if (!file) return;

      const formData = new FormData();
      formData.append('type', documentKeyToApiType(key));
      formData.append('file', file);
      formData.append('remarks', remarks);

      await apiClient.post(API_ENDPOINTS.PROJECTS.DOCUMENT_INITIAL(projectId), formData);
    })
  );
}

export async function fetchRegistrations() {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.LIST);
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapApiProjectToRegistration);
}

/** @param {string | number} projectId */
export async function fetchProjectDocuments(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DOCUMENTS(projectId));
  return unwrapList(unwrapApiData(response));
}

/** @param {string | number} projectId */
export async function fetchRegistrationById(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DETAIL(projectId));
  const registration = mapApiProjectToRegistration(unwrapApiData(response));

  try {
    const documents = await fetchProjectDocuments(projectId);
    return mergeRegistrationDocuments(registration, documents);
  } catch {
    return registration;
  }
}

export async function fetchAnnualPlans() {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.ANNUAL_PLAN);
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapAnnualPlan);
}

/** @param {string} category */
export async function fetchCategoryActivities(category) {
  const response = await apiClient.get(
    API_ENDPOINTS.PROJECTS.CATEGORY_ACTIVITIES(categoryToApiValue(category))
  );
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapCategoryActivity);
}

/** @param {unknown[]} users */
function listsFromUsers(users) {
  const options = users
    .filter((user) => {
      const id = user.user_id ?? user.id;
      const status = user.status;
      return id != null && (status == null || status === '1' || status === 1);
    })
    .map(mapUserOption);

  return {
    planners: options.filter(isProjectPlanner),
    teamMembers: options,
  };
}

/** @param {unknown} payload */
function listsFromRegistrationOptions(payload) {
  if (!payload || typeof payload !== 'object') {
    return { planners: [], teamMembers: [] };
  }

  const root = /** @type {Record<string, unknown>} */ (payload);
  const userRows = [
    ...unwrapListHelper(root.users),
    ...unwrapListHelper(root.team_members),
    ...unwrapListHelper(root.teamMembers),
  ];

  const plannerRows = [
    ...unwrapListHelper(root.planners),
    ...unwrapListHelper(root.project_planners),
    ...unwrapListHelper(root.projectPlanners),
  ];

  const teamMembers = listsFromUsers(userRows).teamMembers;
  const planners = plannerRows.length
    ? plannerRows
        .map((row) =>
          typeof row === 'object' && row !== null
            ? mapUserOption(row)
            : { id: row, name: String(row), roles: [] }
        )
        .filter((row) => row.id != null)
    : listsFromUsers(userRows).planners;

  return { planners, teamMembers: teamMembers.length ? teamMembers : planners };
}

async function tryFetchUserListsFrom(endpoint) {
  const response = await apiClient.get(endpoint);
  const data = unwrapApiData(response);

  if (Array.isArray(data)) {
    return listsFromUsers(data);
  }

  const fromOptions = listsFromRegistrationOptions(data);
  if (fromOptions.planners.length || fromOptions.teamMembers.length) {
    return fromOptions;
  }

  const list = unwrapList(data);
  if (list.length && list[0]?.email != null) {
    return listsFromUsers(list);
  }

  return { planners: [], teamMembers: [] };
}

/**
 * Load planner/team options for registration.
 * Tries GET /users first, then GET /projects/register (PR-accessible form options).
 */
export async function fetchRegistrationUsers() {
  const endpoints = [API_ENDPOINTS.USERS, API_ENDPOINTS.PROJECTS.REGISTRATION_USERS];

  for (const endpoint of endpoints) {
    try {
      const lists = await tryFetchUserListsFrom(endpoint);
      if (lists.planners.length || lists.teamMembers.length) {
        return lists;
      }
    } catch {
      // Try the next endpoint.
    }
  }

  return { planners: [], teamMembers: [] };
}

/** @returns {Promise<Map<string, string>>} */
export async function fetchUserNameLookup() {
  try {
    const users = await fetchRegistrationUsers();
    const seen = new Set();

    const combined = [...users.teamMembers, ...users.planners].filter((user) => {
      const key = String(user.id);
      if (user.id == null || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return buildUserNameLookup(combined);
  } catch {
    return new Map();
  }
}

/** @param {string | number} projectId @param {Array<string | number>} teamMemberIds @param {string} remarks */
async function addTeamMembers(projectId, teamMemberIds, remarks) {
  if (!teamMemberIds?.length) return;

  const uniqueIds = [
    ...new Set(
      teamMemberIds
        .map((id) => (id == null || id === '' ? null : String(id)))
        .filter(Boolean)
    ),
  ];

  await Promise.all(
    uniqueIds.map((userId) => {
      const parsed = Number(userId);
      return apiClient.post(API_ENDPOINTS.PROJECTS.TEAM_MEMBERS(projectId), {
        user_id: Number.isFinite(parsed) ? parsed : userId,
        project_role: 'TEAM',
        remarks,
      });
    })
  );
}

/** @param {string | number} projectId @param {Array<string | number>} teamMemberIds @param {string} remarks */
async function removeTeamMembers(projectId, teamMemberIds, remarks) {
  if (!teamMemberIds?.length) return;

  await Promise.all(
    teamMemberIds.map((userId) =>
      apiClient.delete(API_ENDPOINTS.PROJECTS.TEAM_MEMBER(projectId, userId), {
        data: { remarks },
      })
    )
  );
}

/** @param {string | number} projectId @param {Array<string | number>} [teamMemberIds] @param {string} remarks */
async function syncTeamMembers(projectId, teamMemberIds = [], remarks) {
  const registration = await fetchRegistrationById(projectId).catch(() => null);
  const currentIds = new Set((registration?.teamMemberIds ?? []).map((id) => String(id)));
  const nextIds = new Set(teamMemberIds.map((id) => String(id)));

  const toAdd = [...nextIds].filter((id) => !currentIds.has(id));
  const toRemove = [...currentIds].filter((id) => !nextIds.has(id));

  await addTeamMembers(projectId, toAdd, remarks);
  await removeTeamMembers(projectId, toRemove, remarks);
}

/** @param {Record<string, unknown>} payload */
export async function createRegistration(payload) {
  const remarks = resolveRemarks(payload);
  const response = await apiClient.post(API_ENDPOINTS.PROJECTS.REGISTER, {
    ...mapRegistrationPayloadToApi(payload),
    remarks,
  });
  const project = mapApiProjectToRegistration(unwrapApiData(response));
  const projectId = project.id;

  await addTeamMembers(projectId, payload.teamMemberIds, remarks);
  await uploadInitialDocuments(projectId, payload, remarks);

  if (payload.status !== 'Draft') {
    const submitResponse = await apiClient.post(API_ENDPOINTS.PROJECTS.SUBMIT(projectId), {
      remarks,
    });
    return mapApiProjectToRegistration(unwrapApiData(submitResponse));
  }

  return fetchRegistrationById(projectId);
}

/**
 * @param {string | number} id
 * @param {Record<string, unknown>} updates
 */
export async function updateRegistration(id, updates) {
  const remarks = resolveRemarks(updates);
  await apiClient.put(API_ENDPOINTS.PROJECTS.DETAILS(id), {
    ...mapRegistrationPayloadToApi(updates),
    remarks,
  });
  await syncTeamMembers(id, updates.teamMemberIds, remarks);
  await uploadInitialDocuments(id, updates, remarks);

  if (updates.status !== 'Draft') {
    const submitResponse = await apiClient.post(API_ENDPOINTS.PROJECTS.SUBMIT(id), { remarks });
    return mapApiProjectToRegistration(unwrapApiData(submitResponse));
  }

  return fetchRegistrationById(id);
}

/** @param {string | number} projectId @param {string | number} documentId */
export function getDocumentDownloadPath(projectId, documentId) {
  return API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, documentId);
}

export async function getRegistrationStats() {
  const registrations = await fetchRegistrations();
  return {
    pendingRegistrations: registrations.filter((r) => ['Draft', 'Blocked'].includes(r.status)).length,
  };
}
