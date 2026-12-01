import { describe, expect, it } from 'vitest';
import { subsolarPoint } from '../src/astro/sun';

describe('subsolarPoint', () => {
  it('is near the Tropic of Cancer at the June solstice, noon UTC', () => {
    const [lon, lat] = subsolarPoint(Date.UTC(2026, 5, 21, 12, 0));
    expect(lat).toBeCloseTo(23.44, 0);
    expect(Math.abs(lon)).toBeLessThan(1.5);
  });
  it('is near the Tropic of Capricorn at the December solstice', () => {
    const [, lat] = subsolarPoint(Date.UTC(2026, 11, 21, 12, 0));
    expect(lat).toBeCloseTo(-23.44, 0);
  });
  it('moves west 15° per hour', () => {
    const [a] = subsolarPoint(Date.UTC(2026, 2, 20, 12, 0));
    const [b] = subsolarPoint(Date.UTC(2026, 2, 20, 13, 0));
    expect(a - b).toBeCloseTo(15, 0);
  });
});
