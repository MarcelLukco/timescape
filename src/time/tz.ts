// Time-zone helpers. A "zone" is either an IANA name ("Europe/Paris") or a
// fixed offset written as "+05:45" / "-03:30".

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  weekday: number; // 0 = Sunday
}

const FIXED_RE = /^([+-])(\d{2}):(\d{2})$/;
const MINUTE = 60_000;

export function isFixedZone(zone: string): boolean {
  return FIXED_RE.test(zone);
}

export function fixedZone(offsetMin: number): string {
  const sign = offsetMin < 0 ? '-' : '+';
  const abs = Math.abs(offsetMin);
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `${sign}${h}:${m}`;
}

function fixedOffset(zone: string): number | null {
  const m = FIXED_RE.exec(zone);
  if (!m) return null;
  const v = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === '-' ? -v : v;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(zone: string): Intl.DateTimeFormat {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    });
    fmtCache.set(zone, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function isValidZone(zone: string): boolean {
  if (isFixedZone(zone)) return true;
  try {
    partsFormatter(zone);
    return true;
  } catch {
    return false;
  }
}

export function zonedParts(zone: string, at: number): ZonedParts {
  const fixed = fixedOffset(zone);
  if (fixed !== null) {
    const d = new Date(at + fixed * MINUTE);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      weekday: d.getUTCDay(),
    };
  }
  const out: Partial<ZonedParts> = {};
  for (const p of partsFormatter(zone).formatToParts(new Date(at))) {
    if (p.type === 'weekday') out.weekday = WEEKDAYS[p.value];
    else if (p.type === 'year' || p.type === 'month' || p.type === 'day' || p.type === 'hour' || p.type === 'minute')
      out[p.type] = Number(p.value);
  }
  return out as ZonedParts;
}

/** UTC offset of `zone` at instant `at`, in minutes (east positive). */
export function offsetMinutes(zone: string, at: number): number {
  const fixed = fixedOffset(zone);
  if (fixed !== null) return fixed;
  const p = zonedParts(zone, at);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const floored = Math.floor(at / MINUTE) * MINUTE;
  return Math.round((asUtc - floored) / MINUTE);
}

/** Wall-clock time in `zone` → UTC milliseconds. */
export function zonedToUtc(zone: string, y: number, m: number, d: number, h: number, min: number): number {
  const naive = Date.UTC(y, m - 1, d, h, min);
  // Two passes settle DST edges: guess with the offset at the naive instant,
  // then re-check with the offset at the guess.
  let guess = naive - offsetMinutes(zone, naive) * MINUTE;
  guess = naive - offsetMinutes(zone, guess) * MINUTE;
  return guess;
}

export function formatOffset(min: number): string {
  if (min === 0) return 'UTC±0';
  const sign = min < 0 ? '−' : '+';
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}

/** Calendar-day difference of zone A relative to zone B at instant `at`. */
export function dayDelta(zoneA: string, zoneB: string, at: number): number {
  const a = zonedParts(zoneA, at);
  const b = zonedParts(zoneB, at);
  const da = Date.UTC(a.year, a.month - 1, a.day);
  const db = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((da - db) / 86_400_000);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatHM(zone: string, at: number): string {
  const p = zonedParts(zone, at);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

const dateFmtCache = new Map<string, Intl.DateTimeFormat>();
export function formatDate(zone: string, at: number, locale = 'en-GB'): string {
  if (isFixedZone(zone)) {
    const shifted = at + offsetMinutes(zone, at) * MINUTE;
    return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(
      shifted,
    );
  }
  const key = zone + locale;
  let f = dateFmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' });
    dateFmtCache.set(key, f);
  }
  return f.format(at);
}

/** Human label for a zone: "Los Angeles" for IANA, "UTC+5:45" for fixed. */
export function zoneCity(zone: string): string {
  if (isFixedZone(zone)) return formatOffset(fixedOffset(zone)!);
  if (zone === 'UTC' || zone === 'Etc/UTC') return 'UTC';
  const last = zone.split('/').pop() ?? zone;
  return last.replace(/_/g, ' ');
}

// Offsets change rarely; cache per zone per quarter-hour for render loops.
const offCache = new Map<string, number>();
export function cachedOffset(zone: string, at: number): number {
  const key = zone + '|' + Math.floor(at / 900_000);
  let v = offCache.get(key);
  if (v === undefined) {
    v = offsetMinutes(zone, at);
    if (offCache.size > 20_000) offCache.clear();
    offCache.set(key, v);
  }
  return v;
}

/** Local wall-clock as a UTC-based Date (read it with getUTC* methods). */
export function localDate(zone: string, at: number): Date {
  return new Date(at + cachedOffset(zone, at) * 60_000);
}
