/**
 * System Setup API mappers.
 *
 * Endpoints (see frontend/backend_connection.md):
 * - POST /admin/annual-plan
 * - POST /admin/activity-catalogue
 * - GET  /projects/annual-plan
 * - GET  /projects/categories/{category}/activities?annual_plan_id=
 */
import { pickField } from '../../../lib/apiHelpers';
import {
  categoryToApiValue,
  mapAnnualPlan,
  mapCategoryActivity,
} from '../../registration/utils/registrationMappers';

export { mapAnnualPlan, mapCategoryActivity };

/** Category values used in {category} path segments and POST bodies. */
export const ADMIN_CATEGORY_OPTIONS = [
  { label: 'System', value: 'System' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Security', value: 'Security' },
];

/**
 * POST /admin/annual-plan — add a DICT Annual Plan entry (SA only).
 * Required: reference, financial_year, title
 *
 * @param {{ reference: string; financial_year: string; title: string }} payload
 */
export function mapAnnualPlanCreateBody(payload) {
  return {
    reference: payload.reference.trim(),
    financial_year: payload.financial_year.trim(),
    title: payload.title.trim(),
  };
}

/**
 * POST /admin/activity-catalogue
 * Required: category (System | Infrastructure | Security), name
 *
 * @param {{ category: string; name: string }} payload
 */
export function mapActivityCatalogueCreateBody(payload) {
  return {
    category: normalizeCategoryLabel(payload.category),
    name: payload.name.trim(),
  };
}

/** @param {unknown} value */
function normalizeCategoryLabel(value) {
  const match = ADMIN_CATEGORY_OPTIONS.find(
    (option) => option.value.toLowerCase() === String(value ?? '').toLowerCase()
  );
  return match?.value ?? String(value ?? 'System');
}

/**
 * GET /projects/categories/{category}/activities
 *
 * @param {string} category
 */
export function buildCategoryActivitiesRequest(category) {
  return {
    pathCategory: categoryToApiValue(category),
    params: {},
  };
}

/** @param {Record<string, unknown>} plan */
export function mapAnnualPlanRow(plan) {
  const mapped = mapAnnualPlan(plan);
  return {
    ...mapped,
    reference: pickField(plan, 'reference') ?? mapped.label,
    financialYear:
      pickField(plan, 'financial_year', 'financialYear', 'fiscal_year', 'fiscalYear') ??
      mapped.financialYear,
  };
}
