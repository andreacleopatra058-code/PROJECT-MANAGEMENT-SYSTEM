/** @param {unknown} obj @param {...string} keys */
export function pickField(obj, ...keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const key of keys) {
    if (obj[key] != null && obj[key] !== '') return obj[key];
  }
  return undefined;
}

/** @param {unknown} data */
export function unwrapList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.projects)) return data.projects;
  if (Array.isArray(data?.annual_plans)) return data.annual_plans;
  if (Array.isArray(data?.annualPlans)) return data.annualPlans;
  if (Array.isArray(data?.plans)) return data.plans;
  if (Array.isArray(data?.activities)) return data.activities;
  if (Array.isArray(data?.catalogue)) return data.catalogue;
  if (Array.isArray(data?.users)) return data.users;
  if (Array.isArray(data?.roles)) return data.roles;
  if (Array.isArray(data?.documents)) return data.documents;
  if (Array.isArray(data?.requirements)) return data.requirements;
  if (Array.isArray(data?.rtm_requirements)) return data.rtm_requirements;
  if (Array.isArray(data?.rtmRequirements)) return data.rtmRequirements;
  if (Array.isArray(data?.tests)) return data.tests;
  if (Array.isArray(data?.remarks)) return data.remarks;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.logs)) return data.logs;
  if (Array.isArray(data?.audit_logs)) return data.audit_logs;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}
