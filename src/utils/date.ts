const GHANA_TIMEZONE = 'Africa/Accra';

export function parseSafeDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const str = String(value).trim();
  if (!str) return null;

  // Handle pure calendar date YYYY-MM-DD cleanly without timezone rollover
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const parsed = new Date(`${str}T12:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Handle YYYY-MM-DD prefix with invalid trailing characters gracefully
  if (/^\d{4}-\d{2}-\d{2}T/.test(str) || /^\d{4}-\d{2}-\d{2}\s/.test(str)) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) return parsed;
    const prefix = new Date(`${str.slice(0, 10)}T12:00:00.000Z`);
    return Number.isNaN(prefix.getTime()) ? null : prefix;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatGhanaDate(
  value: unknown,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  },
  fallback = '—'
): string {
  const date = parseSafeDate(value);
  if (!date) return fallback;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: GHANA_TIMEZONE,
      ...options,
    }).format(date);
  } catch {
    return fallback;
  }
}

export function formatGhanaDateTime(
  value: unknown,
  fallback = '—'
): string {
  return formatGhanaDate(
    value,
    {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    },
    fallback
  );
}

export function toSafeIsoDateOnly(value: unknown): string {
  const date = parseSafeDate(value);
  if (!date) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value.trim())) {
    const candidate = value.trim().slice(0, 10);
    if (parseSafeDate(candidate)) return candidate;
  }
  return date.toISOString().slice(0, 10);
}

export function getTodayDateInput(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: GHANA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // fallback below
  }
  return new Date().toISOString().slice(0, 10);
}
