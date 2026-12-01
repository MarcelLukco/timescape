// Rule-based parser for things people type: "4 pm pt", "16:00 tokyo",
// "zajtra 9:00 v londýne", "fri 10am cet", "utc+5:45 9am".

import { ZONE_ALIASES, normalizeName, type ZoneRef } from './aliases';
import { fixedZone, formatOffset, zoneCity, zonedParts, zonedToUtc } from './tz';

export type ParseResult =
  | { ok: true; at: number; zone: string; zoneLabel: string; hadTime: boolean; explicitZone: boolean }
  | { ok: false; error: string; badToken?: string };

const FILLER = new Set(['in', 'at', 'on', 'the', 'time', 'v', 'vo', 'o', 'cas', '@', 'for', '=', '->', '→', 'je', 'kolko', 'hodin']);
const NOW_WORDS = new Set(['now', 'teraz', 'hned', 'right now']);
const NOON = new Set(['noon', 'midday', 'poludnie', 'napoludnie', 'obed']);
const MIDNIGHT = new Set(['midnight', 'polnoc', 'o polnoci', 'polnoci']);
const AMPM = new Set(['am', 'pm', 'a', 'p']);
const HOUR_SUFFIX = new Set(['h', 'hod', 'hrs', 'oclock']);

const RELATIVE_DAYS: Record<string, number> = {
  today: 0, tdy: 0, dnes: 0, tonight: 0, vecer: 0,
  tomorrow: 1, tmrw: 1, tmr: 1, tomorow: 1, zajtra: 1,
  yesterday: -1, vcera: -1,
  pozajtra: 2,
};

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0, ne: 0, nedela: 0, nedelu: 0,
  mon: 1, monday: 1, po: 1, pondelok: 1,
  tue: 2, tues: 2, tuesday: 2, ut: 2, utorok: 2,
  wed: 3, weds: 3, wednesday: 3, st: 3, streda: 3, stredu: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, stv: 4, stvrtok: 4,
  fri: 5, friday: 5, pi: 5, piatok: 5,
  sat: 6, saturday: 6, so: 6, sobota: 6, sobotu: 6,
};

// ---------------------------------------------------------------- zones

let ianaIndex: Map<string, string> | null = null;
let cityIndex: Map<string, string> | null = null;

function buildIndexes() {
  ianaIndex = new Map();
  cityIndex = new Map();
  const all: string[] =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  for (const tz of all) {
    ianaIndex.set(tz.toLowerCase(), tz);
    const seg = tz.split('/').pop()!;
    const key = normalizeName(seg.replace(/_/g, ' '));
    if (!cityIndex.has(key)) cityIndex.set(key, tz);
  }
  // Common modern spellings that ICU may list under the older canonical name.
  const extra: Record<string, string> = { kolkata: 'Asia/Kolkata', kathmandu: 'Asia/Kathmandu', kyiv: 'Europe/Kyiv', 'ho chi minh': 'Asia/Ho_Chi_Minh' };
  for (const [k, v] of Object.entries(extra)) if (!cityIndex.has(k)) cityIndex.set(k, v);
}

const OFFSET_RE = /^(?:utc|gmt|ut)?([+-])(\d{1,2})(?::?(\d{2}))?$/;
const SK_SUFFIXES = ['ach', 'och', 'e', 'u', 'i', 'y'];

/** Resolve a zone phrase ("pt", "new york", "utc+5:45", "Europe/Paris"). */
export function findZone(phrase: string): ZoneRef | null {
  const p = normalizeName(phrase).replace(/\s+/g, ' ');
  if (!p) return null;
  if (ZONE_ALIASES[p]) return ZONE_ALIASES[p];

  const off = OFFSET_RE.exec(p);
  if (off) {
    const h = Number(off[2]);
    const m = off[3] ? Number(off[3]) : 0;
    if (h > 14 || m > 59) return null;
    const minutes = (off[1] === '-' ? -1 : 1) * (h * 60 + m);
    return { tz: fixedZone(minutes), label: formatOffset(minutes) };
  }

  if (!ianaIndex) buildIndexes();
  if (p.includes('/')) {
    const hit = ianaIndex!.get(p.replace(/ /g, '_'));
    if (hit) return { tz: hit, label: zoneCity(hit) };
    try {
      const tz = new Intl.DateTimeFormat('en', { timeZone: p.replace(/ /g, '_') }).resolvedOptions().timeZone;
      return { tz, label: zoneCity(tz) };
    } catch {
      return null;
    }
  }

  const city = cityIndex!.get(p);
  if (city) return { tz: city, label: zoneCity(city) };

  // Slovak inflection: "v londýne", "v tokiu", "v prahe".
  if (p.length >= 4) {
    for (const suf of SK_SUFFIXES) {
      if (!p.endsWith(suf)) continue;
      const stem = p.slice(0, -suf.length);
      if (stem.length < 3) continue;
      if (ZONE_ALIASES[stem]) return ZONE_ALIASES[stem];
      if (cityIndex!.has(stem)) {
        const tz = cityIndex!.get(stem)!;
        return { tz, label: zoneCity(tz) };
      }
      if (stem.length >= 4) {
        const keys = Object.keys(ZONE_ALIASES).filter((k) => k.startsWith(stem));
        const tzs = new Set(keys.map((k) => ZONE_ALIASES[k].tz));
        if (tzs.size === 1) return ZONE_ALIASES[keys[0]];
      }
    }
  }
  return null;
}

// --------------------------------------------------------------- tokens

function normalizeInput(s: string): string {
  let t = s.toLowerCase();
  t = t.replace(/(^|\s)št(?=\s|$)/g, '$1stv'); // "št" (Thursday) before diacritics vanish
  t = normalizeName(t);
  t = t.replace(/([ap])\.\s?m\.?/g, '$1m'); // p.m. → pm
  t = t.replace(/o['’]clock/g, 'oclock');
  t = t.replace(/[,;!?]/g, ' ');
  t = t.replace(/\b(utc|gmt)\s+([+-]\s?\d)/g, '$1$2').replace(/([+-])\s+(\d)/g, '$1$2');
  return t.replace(/\s+/g, ' ').trim();
}

interface TimeOfDay {
  h: number;
  m: number;
  ampm?: 'am' | 'pm';
}

const TIME_RE = /^(\d{1,2})(?:[:.](\d{2}))?h?(am|pm|a|p)?$/;
const TIME_H_RE = /^(\d{1,2})h(\d{2})$/;
const TIME_COMPACT_RE = /^(\d{1,2})(\d{2})(am|pm|a|p)?$/;

function readTime(tok: string): TimeOfDay | null {
  let m = TIME_RE.exec(tok) ?? TIME_H_RE.exec(tok);
  if (!m && tok.length >= 3) m = TIME_COMPACT_RE.exec(tok);
  if (!m) return null;
  const ap = m[3] ? (m[3].startsWith('a') ? 'am' : 'pm') : undefined;
  return { h: Number(m[1]), m: m[2] ? Number(m[2]) : 0, ampm: ap };
}

function to24(t: TimeOfDay): { h: number; m: number } | null {
  if (t.m > 59) return null;
  if (t.ampm) {
    if (t.h < 1 || t.h > 12) return null;
    const h = t.h % 12 + (t.ampm === 'pm' ? 12 : 0);
    return { h, m: t.m };
  }
  if (t.h > 23) return null;
  return { h: t.h, m: t.m };
}

// ---------------------------------------------------------------- parse

export function parseQuery(input: string, now: number, refZone: string): ParseResult {
  const text = normalizeInput(input);
  if (!text) return { ok: false, error: 'Type a time, e.g. “4 pm PT”' };
  const toks = text.split(' ');

  let time: TimeOfDay | null = null;
  let dayOffset: number | null = null;
  let weekday: number | null = null;
  let zone: ZoneRef | null = null;
  let isNow = false;
  let meaningful = 0;

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (FILLER.has(t)) continue;

    if (NOW_WORDS.has(t)) { isNow = true; meaningful++; continue; }
    if (NOON.has(t)) { time = { h: 12, m: 0 }; meaningful++; continue; }
    if (MIDNIGHT.has(t)) { time = { h: 0, m: 0 }; meaningful++; continue; }

    const tm = readTime(t);
    if (tm && !time) {
      time = tm;
      meaningful++;
      const next = toks[i + 1];
      if (!tm.ampm && next && AMPM.has(next)) {
        time.ampm = next.startsWith('a') ? 'am' : 'pm';
        i++;
      }
      if (toks[i + 1] && HOUR_SUFFIX.has(toks[i + 1])) i++;
      continue;
    }

    if (t in RELATIVE_DAYS && dayOffset === null && weekday === null) { dayOffset = RELATIVE_DAYS[t]; meaningful++; continue; }
    if (t in WEEKDAYS && dayOffset === null && weekday === null) { weekday = WEEKDAYS[t]; meaningful++; continue; }

    if (!zone) {
      let matched = 0;
      for (let len = Math.min(4, toks.length - i); len >= 1; len--) {
        const z = findZone(toks.slice(i, i + len).join(' '));
        if (z) { zone = z; matched = len; break; }
      }
      if (matched) { i += matched - 1; meaningful++; continue; }
    }

    return { ok: false, error: `Didn’t understand “${t}”`, badToken: t };
  }

  if (!meaningful) return { ok: false, error: 'Type a time, e.g. “4 pm PT”' };

  const tz = zone?.tz ?? refZone;
  const zoneLabel = zone?.label ?? zoneCity(refZone);
  const explicitZone = zone !== null;

  let hm: { h: number; m: number } | null = null;
  if (time) {
    hm = to24(time);
    if (!hm) return { ok: false, error: 'That time doesn’t exist', badToken: toks.find((x) => readTime(x)) };
  }

  if (!hm && dayOffset === null && weekday === null) {
    // Zone alone or "now": keep the moment.
    return { ok: true, at: now, zone: tz, zoneLabel, hadTime: false, explicitZone };
  }

  const base = zonedParts(tz, now);
  let shift = dayOffset ?? 0;
  if (weekday !== null) shift = (weekday - base.weekday + 7) % 7;
  const day = new Date(Date.UTC(base.year, base.month - 1, base.day + shift));
  const h = hm ? hm.h : base.hour;
  const m = hm ? hm.m : base.minute;
  const at = zonedToUtc(tz, day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h, m);
  return { ok: true, at, zone: tz, zoneLabel, hadTime: hm !== null, explicitZone };
}
