const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DATE_DISPLAY_FORMAT = 'DD-MMM-YYYY';

export function parseDateParts(value) {
  if (value == null || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { year: value.getFullYear(), month: value.getMonth(), day: value.getDate() };
  }

  const str = String(value).trim();
  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]) - 1, day: Number(iso[3]) };
  }

  const display = str.match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/);
  if (display) {
    const month = MONTH_ABBR.findIndex((abbr) => abbr.toLowerCase() === display[2].toLowerCase());
    if (month >= 0) {
      return { year: Number(display[3]), month, day: Number(display[1]) };
    }
  }

  return null;
}

export function formatDate(value) {
  const parts = parseDateParts(value);
  if (!parts) {
    return value == null || value === '' ? '—' : String(value);
  }

  return `${String(parts.day).padStart(2, '0')}-${MONTH_ABBR[parts.month]}-${parts.year}`;
}

export function toIsoDate(value) {
  const parts = parseDateParts(value);
  if (!parts) return '';

  return `${parts.year}-${String(parts.month + 1).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/** Normalize API timestamps (ISO datetime, date strings) to YYYY-MM-DD. */
export function normalizeApiDate(value) {
  if (value == null || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toIsoDate(value) || null;
  }

  const str = String(value).trim();
  const isoPrefix = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoPrefix) return isoPrefix[1];

  const parts = parseDateParts(str);
  return parts ? toIsoDate(str) : null;
}

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
