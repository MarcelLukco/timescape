// Full-screen time-zone map: zone polygons coloured by their local hour,
// zone lines, coastlines, night shadow with twilight, the sun, cities and an
// hour ruler along the top.

import { geoCircle, geoContains, geoDistance, geoEquirectangular, geoGraticule10, geoPath, type GeoProjection } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, MultiPolygon } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { store, type State } from '../state';
import { subsolarPoint, sunElevation } from '../astro/sun';
import { hourColor } from '../palette';
import { MAP_CITIES } from '../time/aliases';
import { cachedOffset, dayDelta, fixedZone, formatDate, formatHM, formatOffset, isValidZone, pad2, zoneCity, zonedParts } from '../time/tz';

interface ZoneProps {
  zone: number;
  name: string;
  tz_name1st: string | null;
  time_zone: string;
  places: string;
}

interface Zone {
  idx: number;
  props: ZoneProps;
  tz: string;
  label: string;
  geom: Feature<Geometry, ZoneProps>;
  /** Known cities inside this polygon — used for a friendlier name and exact DST rules. */
  cities: typeof MAP_CITIES;
  ocean: SVGPathElement;
  land: SVGPathElement;
}

const NS = 'http://www.w3.org/2000/svg';
const RULER_H = 46;
const TWILIGHT = [0, 6, 12, 18];

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent?.appendChild(n);
  return n;
}


export async function createMap(root: HTMLElement, tooltip: HTMLElement) {
  const [zonesTopo, worldTopo] = await Promise.all([
    fetch(new URL('data/zones.json', document.baseURI)).then((r) => r.json() as Promise<Topology>),
    import('world-atlas/countries-50m.json').then((m) => m.default as unknown as Topology),
  ]);

  const zoneObj = zonesTopo.objects.zones as GeometryCollection<ZoneProps>;
  const zoneFc = feature(zonesTopo, zoneObj) as FeatureCollection<Geometry, ZoneProps>;
  const land = feature(worldTopo, worldTopo.objects.land);
  const borders = mesh(worldTopo, worldTopo.objects.countries as GeometryCollection, (a, b) => a !== b);
  const zoneLines = mesh(zonesTopo, zoneObj, (a, b) => a !== b);

  const svg = el('svg', { class: 'map' }, root);
  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id: 'land-clip' }, defs);
  const clipPath = el('path', {}, clip);
  const glow = el('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 3, result: 'b' }, glow);
  const fm = el('feMerge', {}, glow);
  el('feMergeNode', { in: 'b' }, fm);
  el('feMergeNode', { in: 'SourceGraphic' }, fm);
  const sunGrad = el('radialGradient', { id: 'sun-grad' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#fff6d5', 'stop-opacity': 1 }, sunGrad);
  el('stop', { offset: '35%', 'stop-color': '#ffd47a', 'stop-opacity': 0.55 }, sunGrad);
  el('stop', { offset: '100%', 'stop-color': '#ffb347', 'stop-opacity': 0 }, sunGrad);

  const gMap = el('g', { class: 'map-body' }, svg);
  const gOcean = el('g', { class: 'zones-ocean' }, gMap);
  const gLand = el('g', { class: 'zones-land', 'clip-path': 'url(#land-clip)' }, gMap);
  const graticule = el('path', { class: 'graticule' }, gMap);
  const bordersPath = el('path', { class: 'borders' }, gMap);
  const coastPath = el('path', { class: 'coast' }, gMap);
  const linesPath = el('path', { class: 'zone-lines' }, gMap);
  const gNight = el('g', { class: 'night' }, gMap);
  const nightPaths = TWILIGHT.map(() => el('path', {}, gNight));
  const refOutline = el('path', { class: 'ref-outline' }, gMap);
  const hoverOutline = el('path', { class: 'hover-outline' }, gMap);
  const noonLine = el('line', { class: 'noon-line' }, gMap);
  const sunHalo = el('circle', { class: 'sun-halo', r: 26, fill: 'url(#sun-grad)' }, gMap);
  const sunDot = el('circle', { class: 'sun-dot', r: 5 }, gMap);
  const gCities = el('g', { class: 'city-dots' }, gMap);
  const gRuler = el('g', { class: 'ruler' }, svg);

  const zones: Zone[] = zoneFc.features.map((f, idx) => {
    const p = f.properties;
    const named = p.tz_name1st && isValidZone(p.tz_name1st) ? p.tz_name1st : null;
    const tz = named ?? fixedZone(Math.round(p.zone * 60));
    const ocean = el('path', { class: 'zone', 'data-i': idx }, gOcean);
    const landP = el('path', { class: 'zone' }, gLand);
    const cities = MAP_CITIES.filter((c) => geoContains(f, [c.lon, c.lat]));
    return { idx, props: p, tz, label: named ? zoneCity(named) : formatOffset(Math.round(p.zone * 60)), geom: f, cities, ocean, land: landP };
  });

  // City dots
  const cityEls = MAP_CITIES.map((c) => {
    const g = el('g', { class: 'city' }, gCities);
    el('circle', { class: 'city-glow', r: 7 }, g);
    el('circle', { class: 'city-dot', r: 2.4 }, g);
    const t = el('text', { class: 'city-label', x: 7, y: 3.5 }, g);
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      store.set({ refZone: c.tz, refLabel: c.name });
    });
    g.addEventListener('pointerenter', () => g.classList.add('hover'));
    g.addEventListener('pointerleave', () => g.classList.remove('hover'));
    return { c, g, t };
  });

  // Ruler cells: nominal zones −12…+12, 15° wide (the ±12 halves are 7.5°).
  const rulerCells = Array.from({ length: 25 }, (_, i) => {
    const k = i - 12;
    const g = el('g', { class: 'cell' }, gRuler);
    const rect = el('rect', { y: 0, height: RULER_H }, g);
    const hh = el('text', { class: 'cell-hh', y: 22 }, g);
    const off = el('text', { class: 'cell-off', y: 37 }, g);
    off.textContent = k === 0 ? '±0' : (k > 0 ? '+' : '−') + Math.abs(k);
    return { k, g, rect, hh, off };
  });
  const rulerSun = el('path', { class: 'ruler-sun' }, gRuler);

  let projection: GeoProjection = geoEquirectangular();
  let path = geoPath(projection);

  function layout() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (w < 50 || h < RULER_H + 50) return;
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    const H = h - RULER_H;
    const scale = w / (2 * Math.PI);
    const span = Math.min(180, (360 * H) / w);
    let top = Math.min(90, 12 + span / 2);
    if (top - span < -90) top = -90 + span;
    const mapH = (span / 360) * w;
    const yOffset = RULER_H + Math.max(0, (H - mapH) / 2);
    projection = geoEquirectangular()
      .scale(scale)
      .translate([w / 2, yOffset + (scale * top * Math.PI) / 180])
      .precision(0.3);
    path = geoPath(projection);

    clipPath.setAttribute('d', path(land) ?? '');
    for (const z of zones) {
      const d = path(z.geom) ?? '';
      z.ocean.setAttribute('d', d);
      z.land.setAttribute('d', d);
    }
    graticule.setAttribute('d', path(geoGraticule10()) ?? '');
    bordersPath.setAttribute('d', path(borders) ?? '');
    coastPath.setAttribute('d', path(land) ?? '');
    linesPath.setAttribute('d', path(zoneLines) ?? '');

    for (const cell of rulerCells) {
      const lon0 = Math.max(-180, cell.k * 15 - 7.5);
      const lon1 = Math.min(180, cell.k * 15 + 7.5);
      const x0 = projection([lon0, 0])![0];
      const x1 = projection([lon1, 0])![0];
      cell.rect.setAttribute('x', String(x0));
      cell.rect.setAttribute('width', String(x1 - x0));
      const cx = (x0 + x1) / 2;
      cell.hh.setAttribute('x', String(cx));
      cell.off.setAttribute('x', String(cx));
      cell.g.classList.toggle('half', Math.abs(cell.k) === 12);
    }
    for (const ce of cityEls) {
      const [x, y] = projection([ce.c.lon, ce.c.lat])!;
      ce.g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    }
    mapRect = { top: yOffset, bottom: yOffset + Math.min(mapH, H) };
    // Keep the ruler glued to the top edge of the map; compact it on narrow screens.
    gRuler.setAttribute('transform', `translate(0,${yOffset - RULER_H})`);
    const cellW = w / 24;
    compactRuler = cellW < 46;
    svg.classList.toggle('ruler-tiny', cellW < 24);
    lastHoverKey = '';
    lastRefKey = '';
    render(store.get());
  }

  let mapRect = { top: RULER_H, bottom: 0 };
  let compactRuler = false;
  let lastHoverKey = '';
  let lastRefKey = '';
  let hovered: Zone | null = null;
  let cursorLon: number | null = null;
  let cursorLat = 0;

  /** The place a hover/click means: nearest known city in the polygon, else the polygon's own zone. */
  function placeFor(z: Zone): { tz: string; label: string } {
    if (!z.cities.length || cursorLon === null) return { tz: z.tz, label: z.label };
    const here: [number, number] = [cursorLon, cursorLat];
    let best = z.cities[0];
    let bestD = Infinity;
    for (const c of z.cities) {
      const d = geoDistance(here, [c.lon, c.lat]);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return { tz: best.tz, label: best.name };
  }

  function outlineFor(offset: number, at: number): string {
    const geoms = zoneObj.geometries.filter((_, i) => cachedOffset(zones[i].tz, at) === offset);
    if (!geoms.length) return '';
    return path(merge(zonesTopo, geoms as any) as MultiPolygon) ?? '';
  }

  function render(s: State) {
    const at = s.at;
    const utc = new Date(at);
    const utcHour = utc.getUTCHours() + utc.getUTCMinutes() / 60;

    // Zones coloured by local hour.
    for (const z of zones) {
      const off = cachedOffset(z.tz, at);
      const local = utcHour + off / 60;
      const c = hourColor(local);
      z.ocean.style.fill = c;
      z.land.style.fill = c;
    }

    // Night: concentric caps around the antisolar point.
    const [slon, slat] = subsolarPoint(at);
    const anti: [number, number] = [slon + 180 > 180 ? slon - 180 : slon + 180, -slat];
    TWILIGHT.forEach((deg, i) => {
      nightPaths[i].setAttribute('d', path(geoCircle().center(anti).radius(90 - deg).precision(2)()) ?? '');
    });
    const [sx, sy] = projection([slon, slat])!;
    sunDot.setAttribute('cx', String(sx));
    sunDot.setAttribute('cy', String(sy));
    sunHalo.setAttribute('cx', String(sx));
    sunHalo.setAttribute('cy', String(sy));
    noonLine.setAttribute('x1', String(sx));
    noonLine.setAttribute('x2', String(sx));
    noonLine.setAttribute('y1', String(mapRect.top));
    noonLine.setAttribute('y2', String(mapRect.bottom));
    rulerSun.setAttribute('d', `M${sx - 6},${RULER_H} L${sx},${RULER_H - 7} L${sx + 6},${RULER_H} Z`);

    // Ruler: local clock time in each nominal zone.
    const refOff = cachedOffset(s.refZone, at);
    const hoverOff = hovered ? cachedOffset(hovered.tz, at) : null;
    for (const cell of rulerCells) {
      const local = utcHour + cell.k;
      const t = new Date(at + cell.k * 3_600_000);
      cell.hh.textContent = compactRuler
        ? String(t.getUTCHours())
        : `${pad2(t.getUTCHours())}:${pad2(t.getUTCMinutes())}`;
      cell.rect.style.fill = hourColor(local, 0.9);
      cell.g.classList.toggle('is-ref', Math.round(refOff / 60) === cell.k);
      cell.g.classList.toggle('is-hover', hoverOff !== null && Math.round(hoverOff / 60) === cell.k);
      cell.g.classList.toggle('is-day', ((local % 24) + 24) % 24 > 7 && ((local % 24) + 24) % 24 < 18);
    }

    // Reference zone outline (all zones currently sharing its offset).
    const refKey = refOff + '|' + Math.floor(at / 3_600_000);
    if (refKey !== lastRefKey) {
      lastRefKey = refKey;
      refOutline.setAttribute('d', outlineFor(refOff, at));
    }

    // Cities: glow at night, labels for pinned ones.
    const pinned = new Set(s.cities.map((c) => c.tz));
    for (const ce of cityEls) {
      const elev = sunElevation(at, ce.c.lon, ce.c.lat);
      ce.g.classList.toggle('night', elev < -6);
      ce.g.classList.toggle('dusk', elev >= -6 && elev < 0);
      ce.g.classList.toggle('pinned', pinned.has(ce.c.tz));
      ce.g.classList.toggle('is-ref', ce.c.tz === s.refZone);
      ce.t.textContent = `${ce.c.name} ${formatHM(ce.c.tz, at)}`;
    }

    updateTooltip(s);
  }

  function updateTooltip(s: State) {
    if (!hovered) {
      tooltip.classList.remove('show');
      hoverOutline.setAttribute('d', '');
      lastHoverKey = '';
      return;
    }
    const at = s.at;
    const off = cachedOffset(hovered.tz, at);
    const key = off + '|' + Math.floor(at / 3_600_000);
    if (key !== lastHoverKey) {
      lastHoverKey = key;
      hoverOutline.setAttribute('d', outlineFor(off, at));
    }
    const place = placeFor(hovered);
    const p = zonedParts(place.tz, at);
    const placeOff = cachedOffset(place.tz, at);
    const delta = dayDelta(place.tz, s.refZone, at);
    const dd = delta === 0 ? '' : delta > 0 ? ` +${delta}d` : ` −${-delta}d`;
    const solar =
      cursorLon === null
        ? ''
        : (() => {
            const t = new Date(at + (cursorLon / 15) * 3_600_000);
            return `<div class="tt-solar">☀ solar time here ${pad2(t.getUTCHours())}:${pad2(t.getUTCMinutes())}</div>`;
          })();
    tooltip.innerHTML = `
      <div class="tt-time">${pad2(p.hour)}:${pad2(p.minute)}<span class="tt-day">${dd}</span></div>
      <div class="tt-zone">${formatOffset(placeOff)}${place.label !== formatOffset(placeOff) ? ` · ${escapeHtml(place.label)}` : ''}</div>
      <div class="tt-date">${formatDate(place.tz, at)}</div>
      ${hovered.props.places ? `<div class="tt-places">${escapeHtml(trimPlaces(hovered.props.places))}</div>` : ''}
      ${solar}
      <div class="tt-hint">click to set as reference</div>`;
    tooltip.classList.add('show');
  }

  // ------------------------------------------------------------ events

  gOcean.addEventListener('pointermove', (e) => {
    const target = e.target as SVGPathElement;
    const i = target.dataset.i;
    const z = i !== undefined ? zones[Number(i)] : null;
    const inv = projection.invert?.([e.offsetX, e.offsetY]);
    cursorLon = inv ? inv[0] : null;
    cursorLat = inv ? inv[1] : 0;
    if (z !== hovered) {
      hovered = z;
      store.set({ hoverZone: z ? z.tz : null });
    } else {
      updateTooltip(store.get());
    }
    positionTooltip(e.clientX, e.clientY);
  });
  gOcean.addEventListener('pointerleave', () => {
    hovered = null;
    cursorLon = null;
    store.set({ hoverZone: null });
  });
  gOcean.addEventListener('click', (e) => {
    const i = (e.target as SVGPathElement).dataset.i;
    if (i === undefined) return;
    const place = placeFor(zones[Number(i)]);
    store.set({ refZone: place.tz, refLabel: place.label });
    root.classList.remove('pulse');
    void root.offsetWidth;
    root.classList.add('pulse');
  });

  function positionTooltip(x: number, y: number) {
    const r = tooltip.getBoundingClientRect();
    const pad = 16;
    let left = x + pad;
    let top = y + pad;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - pad;
    tooltip.style.transform = `translate(${left}px, ${top}px)`;
  }

  store.subscribe((s, prev) => {
    if (s.at !== prev.at || s.refZone !== prev.refZone || s.cities !== prev.cities || s.hoverZone !== prev.hoverZone) render(s);
  });
  new ResizeObserver(() => layout()).observe(root);
  layout();
}

function trimPlaces(s: string): string {
  const t = s.replace(/,\s*$/, '');
  return t.length > 110 ? t.slice(0, 107).replace(/[ ,]+[^ ,]*$/, '') + '…' : t;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
