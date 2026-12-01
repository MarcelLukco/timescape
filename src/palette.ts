// Colour of a local hour of the day: deep night → violet dawn → rose →
// amber → sky → golden hour → dusk → night. Used by the map and the tape,
// so the same colour always means the same time of day.

const STOPS: Array<[number, [number, number, number]]> = [
  [0, [16, 22, 52]],
  [4, [20, 28, 66]],
  [5.5, [58, 42, 96]],
  [6.4, [168, 84, 110]],
  [7.2, [226, 148, 104]],
  [8.1, [232, 204, 148]],
  [9.2, [128, 186, 214]],
  [12, [152, 206, 228]],
  [15.6, [128, 186, 214]],
  [16.8, [234, 200, 128]],
  [17.9, [226, 134, 82]],
  [19, [170, 78, 106]],
  [20.5, [60, 44, 98]],
  [22, [20, 28, 66]],
  [24, [16, 22, 52]],
];

export function hourRGB(hour: number): [number, number, number] {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < STOPS.length; i++) {
    const [h1, c1] = STOPS[i];
    if (h <= h1) {
      const [h0, c0] = STOPS[i - 1];
      const k = (h - h0) / (h1 - h0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as [number, number, number];
    }
  }
  return STOPS[0][1];
}

export function hourColor(hour: number, alpha = 1): string {
  const [r, g, b] = hourRGB(hour);
  return alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/** 0 at deep night, 1 at full day — used for text contrast and glows. */
export function daylight(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5 || h > 21) return 0;
  if (h < 8) return (h - 5) / 3;
  if (h > 18) return (21 - h) / 3;
  return 1;
}
