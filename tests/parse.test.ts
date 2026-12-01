import { describe, expect, it } from 'vitest';
import { findZone, parseQuery, type ParseResult } from '../src/time/parse';

const NOW = Date.UTC(2026, 11, 1, 10, 0); // Tue 1 Dec 2026, 10:00 UTC
const REF = 'Europe/Bratislava';

function ok(r: ParseResult) {
  if (!r.ok) throw new Error(`expected ok, got error: ${r.error} (${r.badToken})`);
  return r;
}
const iso = (r: ParseResult) => new Date(ok(r).at).toISOString().slice(0, 16);

describe('parseQuery – times and zones', () => {
  it('4 pm pt → Pacific Time, standard time in December', () => {
    const r = ok(parseQuery('4 pm pt', NOW, REF));
    expect(r.zone).toBe('America/Los_Angeles');
    expect(r.zoneLabel).toBe('Pacific Time');
    expect(iso(r)).toBe('2026-12-02T00:00');
  });

  it('4pm pt in July uses daylight time', () => {
    const july = Date.UTC(2026, 6, 1, 10, 0);
    expect(new Date(ok(parseQuery('4pm pt', july, REF)).at).toISOString().slice(0, 16)).toBe('2026-07-01T23:00');
  });

  it('PST and PDT both mean Pacific Time', () => {
    expect(ok(parseQuery('4pm PST', NOW, REF)).zone).toBe('America/Los_Angeles');
    expect(ok(parseQuery('4pm pdt', NOW, REF)).zone).toBe('America/Los_Angeles');
  });

  it('accepts many time spellings', () => {
    expect(iso(parseQuery('16:00 utc', NOW, REF))).toBe('2026-12-01T16:00');
    expect(iso(parseQuery('16h utc', NOW, REF))).toBe('2026-12-01T16:00');
    expect(iso(parseQuery('1630 utc', NOW, REF))).toBe('2026-12-01T16:30');
    expect(iso(parseQuery('4p utc', NOW, REF))).toBe('2026-12-01T16:00');
    expect(iso(parseQuery('4.30 pm utc', NOW, REF))).toBe('2026-12-01T16:30');
    expect(iso(parseQuery('4:30 p.m. utc', NOW, REF))).toBe('2026-12-01T16:30');
    expect(iso(parseQuery('noon utc', NOW, REF))).toBe('2026-12-01T12:00');
    expect(iso(parseQuery('midnight utc', NOW, REF))).toBe('2026-12-01T00:00');
    expect(iso(parseQuery('poludnie utc', NOW, REF))).toBe('2026-12-01T12:00');
  });

  it('12am is midnight and 12pm is noon', () => {
    expect(iso(parseQuery('12am utc', NOW, REF))).toBe('2026-12-01T00:00');
    expect(iso(parseQuery('12pm utc', NOW, REF))).toBe('2026-12-01T12:00');
  });

  it('understands cities, including multi-word and Slovak names', () => {
    expect(iso(parseQuery('16:00 tokyo', NOW, REF))).toBe('2026-12-01T07:00');
    expect(iso(parseQuery('4:30pm in new york', NOW, REF))).toBe('2026-12-01T21:30');
    expect(ok(parseQuery('9:00 v londýne', NOW, REF)).zone).toBe('Europe/London');
    expect(ok(parseQuery('9:00 tokio', NOW, REF)).zone).toBe('Asia/Tokyo');
  });

  it('understands IANA names', () => {
    const r = ok(parseQuery('Europe/Paris 8', NOW, REF));
    expect(r.zone).toBe('Europe/Paris');
    expect(iso(r)).toBe('2026-12-01T07:00');
  });

  it('understands UTC offsets, including 45-minute ones', () => {
    expect(iso(parseQuery('utc+5:45 9am', NOW, REF))).toBe('2026-12-01T03:15');
    expect(iso(parseQuery('9am gmt-5', NOW, REF))).toBe('2026-12-01T14:00');
    expect(iso(parseQuery('9am +05:30', NOW, REF))).toBe('2026-12-01T03:30');
    expect(iso(parseQuery('9am utc +2', NOW, REF))).toBe('2026-12-01T07:00');
  });

  it('falls back to the reference zone', () => {
    const r = ok(parseQuery('9:00', NOW, REF));
    expect(r.zone).toBe(REF);
    expect(iso(r)).toBe('2026-12-01T08:00');
  });
});

describe('parseQuery – days', () => {
  it('zajtra / tomorrow', () => {
    expect(iso(parseQuery('zajtra 9:00', NOW, REF))).toBe('2026-12-02T08:00');
    expect(iso(parseQuery('tomorrow 9am utc', NOW, REF))).toBe('2026-12-02T09:00');
  });

  it('weekday → next occurrence', () => {
    expect(iso(parseQuery('fri 10am cet', NOW, REF))).toBe('2026-12-04T09:00');
    expect(iso(parseQuery('piatok 10:00 utc', NOW, REF))).toBe('2026-12-04T10:00');
  });

  it('weekday that is today → today', () => {
    expect(iso(parseQuery('tue 18:00 utc', NOW, REF))).toBe('2026-12-01T18:00');
  });

  it('day alone keeps the current wall time', () => {
    expect(iso(parseQuery('tomorrow', NOW, REF))).toBe('2026-12-02T10:00');
  });
});

describe('parseQuery – special and errors', () => {
  it('now / teraz', () => {
    expect(ok(parseQuery('teraz', NOW, REF)).at).toBe(NOW);
    expect(ok(parseQuery('now in tokyo', NOW, REF)).zone).toBe('Asia/Tokyo');
  });

  it('a zone alone keeps the moment and has no time', () => {
    const r = ok(parseQuery('tokyo', NOW, REF));
    expect(r.at).toBe(NOW);
    expect(r.hadTime).toBe(false);
  });

  it('unknown words are reported, not ignored', () => {
    const r = parseQuery('4pm xyz', NOW, REF);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.badToken).toBe('xyz');
  });

  it('invalid times are rejected', () => {
    expect(parseQuery('25:00 utc', NOW, REF).ok).toBe(false);
    expect(parseQuery('13pm utc', NOW, REF).ok).toBe(false);
    expect(parseQuery('', NOW, REF).ok).toBe(false);
  });
});

describe('findZone', () => {
  it('resolves common abbreviations', () => {
    expect(findZone('et')?.tz).toBe('America/New_York');
    expect(findZone('cst')?.tz).toBe('America/Chicago');
    expect(findZone('ist')?.tz).toBe('Asia/Kolkata');
    expect(findZone('aest')?.tz).toBe('Australia/Sydney');
  });
  it('resolves any IANA city segment', () => {
    expect(findZone('kathmandu')?.tz).toMatch(/Asia\/Kat(h)?mandu/);
    expect(findZone('los angeles')?.tz).toBe('America/Los_Angeles');
  });
  it('returns null for unknown', () => {
    expect(findZone('qwerty')).toBeNull();
  });
});
