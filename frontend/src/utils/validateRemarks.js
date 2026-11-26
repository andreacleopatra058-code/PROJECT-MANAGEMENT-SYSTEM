/**
 * Validates remarks for project-minute API calls (backend requires 4–150 words).
 * @param {string} text
 * @param {number} [minWords=4]
 * @param {number} [maxWords=150]
 * @returns {string} Error message or empty string when valid.
 */
export function validateMinuteRemarks(text, minWords = 4, maxWords = 150) {
  const trimmed = text?.trim() ?? '';
  if (!trimmed) {
    return 'Remarks are required.';
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < minWords) {
    return `Please provide at least ${minWords} words.`;
  }

  if (words.length > maxWords) {
    return `Please keep remarks to ${maxWords} words or fewer.`;
  }

  return '';
}

/**
 * Validates remarks per UX rule: minimum 3 words, no visible required asterisk elsewhere.
 * @param {string} text
 * @returns {string} Error message or empty string when valid.
 */
export function validateRemarks(text) {
  const trimmed = text?.trim() ?? '';
  if (!trimmed) {
    return 'Remarks are required.';
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 3) {
    return 'Please provide at least 3 words.';
  }

  return '';
}

export default validateRemarks;
