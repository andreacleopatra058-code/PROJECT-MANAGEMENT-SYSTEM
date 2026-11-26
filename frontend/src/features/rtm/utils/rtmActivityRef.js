/** Prefix used to associate requirements with plan activities (backend has no activity_id field). */
const ACTIVITY_REF_PATTERN = /^act:([^:]+)::([\s\S]+)$/;

/**
 * @param {string | number} activityId
 * @param {string} srsReference
 */
export function encodeActivityReference(activityId, srsReference) {
  const reference = srsReference?.trim() ?? '';
  if (!activityId || !reference) return reference;
  return `act:${activityId}::${reference}`;
}

/**
 * @param {string | null | undefined} reference
 * @returns {{ activityId: string | null; srsReference: string }}
 */
export function decodeActivityReference(reference) {
  const raw = String(reference ?? '').trim();
  const match = raw.match(ACTIVITY_REF_PATTERN);
  if (!match) {
    return { activityId: null, srsReference: raw };
  }
  return { activityId: match[1], srsReference: match[2].trim() };
}

/**
 * @param {string | null | undefined} reference
 */
export function stripActivityReferencePrefix(reference) {
  return decodeActivityReference(reference).srsReference;
}

export default encodeActivityReference;
