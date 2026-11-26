const STORAGE_KEY = 'pms.rtmRequirementMeta';

/** @returns {Record<string, Record<string, unknown>>} */
function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** @param {Record<string, Record<string, unknown>>} store */
function writeStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function metaKey(projectId, requirementId) {
  return `${projectId}:${requirementId}`;
}

/** @param {string | number} projectId @param {string | number} requirementId */
export function getRtmRequirementMeta(projectId, requirementId) {
  if (projectId == null || requirementId == null) return null;
  return readStore()[metaKey(projectId, requirementId)] ?? null;
}

/**
 * @param {string | number} projectId
 * @param {string | number} requirementId
 * @param {Record<string, unknown>} meta
 */
export function saveRtmRequirementMeta(projectId, requirementId, meta) {
  if (projectId == null || requirementId == null) return;

  const store = readStore();
  const key = metaKey(projectId, requirementId);
  const existing = store[key] ?? {};

  store[key] = {
    ...existing,
    plannedStart: meta.plannedStart ?? existing.plannedStart ?? null,
    plannedEnd: meta.plannedEnd ?? existing.plannedEnd ?? null,
    remarks: meta.remarks ?? existing.remarks ?? '',
    documents: meta.documents ?? existing.documents ?? [],
    activityId: meta.activityId ?? existing.activityId ?? null,
    activityName: meta.activityName ?? existing.activityName ?? null,
  };

  writeStore(store);
}

/** @param {string | number} projectId @param {string | number} requirementId */
export function removeRtmRequirementMeta(projectId, requirementId) {
  if (projectId == null || requirementId == null) return;

  const store = readStore();
  delete store[metaKey(projectId, requirementId)];
  writeStore(store);
}

/** @param {Record<string, unknown> | null | undefined} item */
export function mergeRtmRequirementMeta(item) {
  if (!item?.projectId || item.id == null) return item;

  const meta = getRtmRequirementMeta(item.projectId, item.id);
  if (!meta) return item;

  return {
    ...item,
    plannedStart: meta.plannedStart ?? item.plannedStart ?? null,
    plannedEnd: meta.plannedEnd ?? item.plannedEnd ?? null,
    remarks: meta.remarks ?? item.remarks ?? '',
    documents: meta.documents?.length ? meta.documents : item.documents ?? [],
    activityId: meta.activityId ?? item.activityId ?? null,
    activityName: meta.activityName ?? item.activityName ?? null,
  };
}

/** @param {Record<string, unknown>} data */
export function persistRtmRequirementMetaFromForm(data, requirementId) {
  if (!data?.projectId || requirementId == null) return;

  saveRtmRequirementMeta(data.projectId, requirementId, {
    plannedStart: data.plannedStart ?? null,
    plannedEnd: data.plannedEnd ?? null,
    remarks: data.remarks ?? '',
    documents: data.documents ?? [],
    activityId: data.activityId ?? null,
    activityName: data.activityName ?? null,
  });
}

export default mergeRtmRequirementMeta;
