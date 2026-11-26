import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { pickField, unwrapList } from '../../../lib/apiHelpers';
import {
  buildCategoryActivitiesRequest,
  mapActivityCatalogueCreateBody,
  mapAnnualPlanCreateBody,
  mapAnnualPlanRow,
  mapCategoryActivity,
} from '../utils/adminMappers';

export async function fetchAdminAnnualPlans() {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.ANNUAL_PLAN);
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapAnnualPlanRow);
}

/** @param {Parameters<typeof mapAnnualPlanCreateBody>[0]} payload */
export async function createAdminAnnualPlan(payload) {
  const response = await apiClient.post(
    API_ENDPOINTS.ADMIN.ANNUAL_PLAN,
    mapAnnualPlanCreateBody(payload)
  );
  const data = unwrapApiData(response);
  return mapAnnualPlanRow(data);
}

export async function fetchAdminCatalogueActivities(category) {
  const { pathCategory, params } = buildCategoryActivitiesRequest(category);

  const response = await apiClient.get(
    API_ENDPOINTS.PROJECTS.CATEGORY_ACTIVITIES(pathCategory),
    { params }
  );
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapCategoryActivity);
}

/** @param {{ category: string; name: string }} payload */
export async function createAdminCatalogueActivity(payload) {
  const response = await apiClient.post(
    API_ENDPOINTS.ADMIN.ACTIVITY_CATALOGUE,
    mapActivityCatalogueCreateBody(payload)
  );
  const data = unwrapApiData(response);
  return mapCategoryActivity(data);
}

export async function fetchAdminAuditLogs() {
  const response = await apiClient.get(API_ENDPOINTS.ADMIN.AUDIT_LOGS);
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapAuditLog);
}

/** @param {Record<string, unknown>} log */
function mapAuditLog(log) {
  const actorId = pickField(log, 'actor_id', 'actorId');
  const objectType = pickField(log, 'object_type', 'objectType');
  const objectId = pickField(log, 'object_id', 'objectId');

  return {
    id: pickField(log, 'id', 'audit_log_id', 'log_id'),
    action: pickField(log, 'action', 'event', 'type') ?? '—',
    user:
      pickField(log.actor, 'name') ??
      pickField(log, 'user_name', 'userName', 'actor_name') ??
      (actorId != null ? `User #${actorId}` : null),
    target:
      pickField(log, 'target', 'subject', 'resource') ??
      (objectType ? `${objectType}${objectId != null ? ` #${objectId}` : ''}` : null),
    createdAt: pickField(log, 'created_at', 'createdAt', 'timestamp'),
    details: pickField(log, 'reason', 'details', 'description', 'message'),
  };
}
