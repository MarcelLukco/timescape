import { describe, expect, it } from 'vitest';
import { dayDelta, formatOffset, offsetMinutes, zonedParts, zonedToUtc } from '../src/time/tz';

describe('offsetMinutes', () => {
  it('handles DST for Los Angeles', () => {
    expect(offsetMinutes('America/Los_Angeles', Date.UTC(2026, 11, 1, 12))).toBe(-480);
    expect(offsetMinutes('America/Los_Angeles', Date.UTC(2026, 6, 1, 12))).toBe(-420);
  });
  it('handles 45-minute zones', () => {
    expect(offsetMinutes('Asia/Kathmandu', Date.UTC(2026, 11, 1))).toBe(345);
  });
  it('handles fixed offset zones', () => {
    expect(offsetMinutes('+05:45', Date.UTC(2026, 11, 1))).toBe(345);
    expect(offsetMinutes('-03:30', Date.UTC(2026, 11, 1))).toBe(-210);
  });
});

describe('zonedParts', () => {
  it('returns wall-clock parts', () => {
    const p = zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 1, 20, 15));
    expect(p).toMatchObject({ year: 2026, month: 12, day: 2, hour: 5, minute: 15, weekday: 3 });
  });
  it('works for fixed offsets', () => {
    const p = zonedParts('+05:30', Date.UTC(2026, 11, 1, 20, 0));
    expect(p).toMatchObject({ day: 2, hour: 1, minute: 30 });
  });
});

describe('zonedToUtc', () => {
  it('converts wall time to UTC', () => {
    expect(zonedToUtc('America/Los_Angeles', 2026, 12, 1, 16, 0)).toBe(Date.UTC(2026, 11, 2, 0, 0));
    expect(zonedToUtc('Europe/Bratislava', 2026, 7, 1, 9, 30)).toBe(Date.UTC(2026, 6, 1, 7, 30));
    expect(zonedToUtc('+05:45', 2026, 12, 1, 9, 0)).toBe(Date.UTC(2026, 11, 1, 3, 15));
  });
});

describe('formatOffset', () => {
  it('formats offsets', () => {
    expect(formatOffset(345)).toBe('UTC+5:45');
    expect(formatOffset(-480)).toBe('UTC−8');
    expect(formatOffset(0)).toBe('UTC±0');
    expect(formatOffset(-210)).toBe('UTC−3:30');
  });
});

describe('dayDelta', () => {
  it('compares calendar days', () => {
    const at = Date.UTC(2026, 11, 1, 23, 0);
    expect(dayDelta('Asia/Tokyo', 'Europe/London', at)).toBe(1);
    expect(dayDelta('America/Los_Angeles', 'Asia/Tokyo', at)).toBe(-1);
    expect(dayDelta('Europe/Paris', 'Europe/London', Date.UTC(2026, 11, 1, 12))).toBe(0);
  });
});
