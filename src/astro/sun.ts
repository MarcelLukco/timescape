// Subsolar point (where the sun is directly overhead), NOAA approximation.
// Accurate to a fraction of a degree, which is plenty for a world map.

const RAD = Math.PI / 180;

export function subsolarPoint(at: number): [lon: number, lat: number] {
  const d = new Date(at);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const dayOfYear = (at - start) / 86_400_000; // fractional, 0-based
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hours - 12) / 24);

  const eqTime =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);

  const minutesUtc = hours * 60;
  let lon = -((minutesUtc + eqTime - 720) / 4);
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return [lon, decl / RAD];
}

/** Sun elevation in degrees at a location — >0 day, <−6 dark. */
export function sunElevation(at: number, lon: number, lat: number): number {
  const [slon, slat] = subsolarPoint(at);
  const cos =
    Math.sin(lat * RAD) * Math.sin(slat * RAD) + Math.cos(lat * RAD) * Math.cos(slat * RAD) * Math.cos((lon - slon) * RAD);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cos))) / RAD;
}
