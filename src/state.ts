// Tiny observable store + URL hash sync + animated time changes.

import { isValidZone, zoneCity } from './time/tz';

export interface City {
  name: string;
  tz: string;
}

export interface State {
  /** The chosen moment, UTC ms. */
  at: number;
  /** Follow the real clock. */
  live: boolean;
  /** Zone the tape and readout are shown in. */
  refZone: string;
  refLabel: string;
  cities: City[];
  hoverZone: string | null;
}

type Listener = (s: State, prev: State) => void;

const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const CITIES_KEY = 'timescape.cities';

const DEFAULT_CITIES: City[] = [
  { name: zoneCity(LOCAL_TZ), tz: LOCAL_TZ },
  { name: 'London', tz: 'Europe/London' },
  { name: 'New York', tz: 'America/New_York' },
  { name: 'San Francisco', tz: 'America/Los_Angeles' },
  { name: 'Tokyo', tz: 'Asia/Tokyo' },
].filter((c, i, all) => all.findIndex((o) => o.tz === c.tz) === i);

function loadCities(): City[] {
  try {
    const raw = localStorage.getItem(CITIES_KEY);
    if (raw) {
      const list = JSON.parse(raw) as City[];
      if (Array.isArray(list)) return list.filter((c) => c && typeof c.tz === 'string' && isValidZone(c.tz));
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_CITIES;
}

function readHash(): Partial<State> {
  const h = new URLSearchParams(location.hash.slice(1));
  const out: Partial<State> = {};
  const z = h.get('z');
  if (z && isValidZone(z)) {
    out.refZone = z;
    out.refLabel = h.get('l') || zoneCity(z);
  }
  const t = h.get('t');
  if (t) {
    const ms = Date.parse(t);
    if (!Number.isNaN(ms)) {
      out.at = ms;
      out.live = false;
    }
  }
  return out;
}

let state: State = {
  at: Date.now(),
  live: true,
  refZone: LOCAL_TZ,
  refLabel: zoneCity(LOCAL_TZ),
  cities: loadCities(),
  hoverZone: null,
  ...readHash(),
};

const listeners = new Set<Listener>();

export const store = {
  get: () => state,
  set(patch: Partial<State>) {
    const prev = state;
    state = { ...state, ...patch };
    if (patch.cities) localStorage.setItem(CITIES_KEY, JSON.stringify(state.cities));
    for (const l of listeners) l(state, prev);
    scheduleHash();
  },
  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

// ------------------------------------------------------------- hash sync

let hashTimer = 0;
function scheduleHash() {
  clearTimeout(hashTimer);
  hashTimer = window.setTimeout(() => {
    const p = new URLSearchParams();
    if (!state.live) p.set('t', new Date(state.at).toISOString().slice(0, 16) + 'Z');
    if (state.refZone !== LOCAL_TZ) {
      p.set('z', state.refZone);
      if (state.refLabel !== zoneCity(state.refZone)) p.set('l', state.refLabel);
    }
    const next = p.toString();
    const url = location.pathname + location.search + (next ? '#' + next : '');
    history.replaceState(null, '', url);
  }, 250);
}

window.addEventListener('hashchange', () => {
  const h = readHash();
  if (Object.keys(h).length) store.set(h);
});

// ------------------------------------------------------------ live clock

setInterval(() => {
  if (state.live) store.set({ at: Date.now() });
}, 1000);

// --------------------------------------------------------- tweened time

let tween = 0;
export function animateTo(target: number, patch: Partial<State> = {}, ms = 700) {
  cancelAnimationFrame(tween);
  const from = state.at;
  const start = performance.now();
  store.set({ ...patch, live: false });
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    store.set({ at: from + (target - from) * e });
    if (k < 1) tween = requestAnimationFrame(step);
  };
  tween = requestAnimationFrame(step);
}

export function stopAnimation() {
  cancelAnimationFrame(tween);
}

export function goLive() {
  const now = Date.now();
  animateTo(now, {}, 600);
  window.setTimeout(() => store.set({ live: true, at: Date.now() }), 620);
}

export const SNAP = 15 * 60_000;
export const snap = (t: number) => Math.round(t / SNAP) * SNAP;
