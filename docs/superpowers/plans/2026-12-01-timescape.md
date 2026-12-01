# Timescape Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local, open-source web app with a full-screen time-zone map, a draggable time tape and a rule-based "4 pm pt" command bar.

**Architecture:** Vanilla TypeScript on Vite. A tiny store holds the moment (UTC ms), the reference zone (IANA) and pinned cities; map, tape, command bar and city panel subscribe to it. Pure logic (time-zone math, parser, sun position) lives in `src/time` and `src/astro` and is unit-tested with Vitest; rendering uses d3-geo into SVG.

**Tech Stack:** Vite, TypeScript, d3-geo, topojson-client, world-atlas, Vitest, mapshaper (build-time only).

**Spec:** `docs/superpowers/specs/2026-12-01-timescape-design.md`

## Global Constraints

- All displayed times computed via `Intl.DateTimeFormat` with IANA zones (DST included).
- Zone polygons from Natural Earth `ne_10m_time_zones`, simplified, committed as `public/data/zones.json` (TopoJSON).
- No backend, no AI, MIT licence.
- Tape snaps to 15 minutes; default work hours 9–17.

## Review Focus

- Half-hour / 45-minute zones (India +5:30, Nepal +5:45, Newfoundland −3:30): parser and hour ruler must show :30/:45 correctly → `tz.test.ts` offset cases, `parse.test.ts` `utc+5:45`.
- DST transitions: `4pm pt` in July is UTC−7, in December UTC−8 → `parse.test.ts` both dates.
- 12 am / 12 pm edge cases: `12am` = 00:00, `12pm` = 12:00 → `parse.test.ts`.
- Ambiguous / unknown token (`4pm xyz`): no silent fallback to reference zone; result is an error naming `xyz` → `parse.test.ts`.
- Weekday that is today (`fri` on a Friday) → today, not next week → `parse.test.ts`.

---

### Task 1: Scaffold + map data

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `scripts/build-zones.mjs`, `public/data/zones.json`, `LICENSE`, `.gitignore`.

- [ ] Init Vite vanilla-ts, add deps (`d3-geo`, `topojson-client`, `world-atlas`, dev: `vitest`, `mapshaper`, types).
- [ ] `scripts/build-zones.mjs`: download NE geojson into `.cache/`, run mapshaper (`-simplify 8% keep-shapes -filter-fields zone,name,tz_name1st,time_zone -o format=topojson quantization=1e5`) → `public/data/zones.json` (< 600 KB).
- [ ] Verify: `npm run build` succeeds, file exists.

### Task 2: Time-zone math (`src/time/tz.ts`)

**Interfaces – Produces:**
- `offsetMinutes(tz: string, at: number): number` — UTC offset of `tz` at UTC ms `at`.
- `zonedParts(tz: string, at: number): {year, month, day, hour, minute, weekday}`.
- `zonedToUtc(tz: string, y: number, m: number, d: number, h: number, min: number): number` — wall time → UTC ms (two-pass offset correction).
- `formatOffset(min: number): string` — `UTC+5:45`, `UTC−8`, `UTC±0`.
- `dayDelta(tzA: string, tzB: string, at: number): number` — calendar-day difference (−1/0/+1).

- [ ] Tests: LA offset −480 on 2026-12-01, −420 on 2026-07-01; Kathmandu +345; `zonedToUtc('America/Los_Angeles', 2026,12,1,16,0)` = `Date.UTC(2026,11,2,0,0)`; `formatOffset(345)` = `UTC+5:45`.
- [ ] Implement, tests pass, commit.

### Task 3: Parser (`src/time/parse.ts`, data in `src/time/aliases.ts`)

**Interfaces – Produces:** `parseQuery(input: string, now: number, refZone: string): ParseResult` where
`ParseResult = { ok: true; at: number; zone: string; zoneLabel: string; hadTime: boolean } | { ok: false; error: string; badToken?: string }`.
`ZONE_ALIASES: Record<string, {tz: string; label: string}>`, `findZone(token: string): {tz, label} | null` (aliases → offsets `utc+5`, `+05:30` → `Etc/GMT` or fixed-offset marker → city segments of `Intl.supportedValuesOf('timeZone')` → curated city list).

Fixed offsets that are not whole hours use a synthetic zone string `+05:45` handled by tz helpers (Intl accepts `+05:45` offset zones in modern engines; tz helpers special-case `^[+-]\d\d:\d\d$`).

- [ ] Tests (now = 2026-12-01T10:00Z, ref = Europe/Bratislava): `4 pm pt` → 2026-12-02T00:00Z; `4pm pt` with now in July → 23:00Z same day; `16:00 tokyo` → 07:00Z; `noon utc` → 12:00Z; `12am utc` → 00:00Z; `4:30pm in new york`; `zajtra 9:00` (ref zone); `fri 10am cet`; `utc+5:45 9am`; `4pm xyz` → error badToken `xyz`; `Europe/Paris 8`; `teraz`.
- [ ] Implement tokenizer → classify each token (time / ampm / day / zone / filler) → resolve date in target zone; tests pass; commit.

### Task 4: Sun position (`src/astro/sun.ts`)

**Produces:** `subsolarPoint(at: number): [lon: number, lat: number]` (NOAA approximation).
- [ ] Tests: June solstice 2026-06-21T12:00Z lat ≈ 23.44 ± 0.1, lon ≈ 0 ± 1; Dec solstice lat ≈ −23.44.
- [ ] Implement, commit.

### Task 5: Store + URL (`src/state.ts`)

**Produces:** `store.get(): State`, `store.set(patch: Partial<State>)`, `store.subscribe(fn)`; `State = { at: number; live: boolean; refZone: string; cities: City[]; hoverZone: string|null }`; hash format `#t=<iso>&z=<iana>` (no `t` when live).

### Task 6: Map (`src/map/map.ts`)

Equirectangular projection fit to viewport; layers: zone fills (hue by `zone` offset, alternating lightness), zone strokes, land (world-atlas 110m) as subtle overlay, graticule, night = `geoCircle().center(antisolar).radius(90 - k)` for k ∈ {0, 6, 12, 18}, sun marker, city dots + labels, hour ruler along top (one cell per 15° band, hour at band centre computed from UTC + offset). Hover → tooltip; click → `store.set({refZone})` using `tz_name1st` or nominal `Etc/GMT` zone.

### Task 7: Time tape, command bar, city panel (`src/ui/*.ts`)

- Tape: pointer drag with velocity, inertia decay, wheel, ←/→ (15 min), Shift = 1 h, snap 15 min on release, `Now` button sets `live: true`. Big readout of ref-zone time + date + offset.
- Command bar: `/` or ⌘K opens; live preview with `parseQuery`; Enter → animate `at` (easeOutCubic 600 ms) and set `refZone`; error → shake + underline bad token; "+" adds the zone as a pinned city.
- City panel: list of `cities` with time, ±day, 24h bar with work hours and current marker, remove button; localStorage `timescape.cities`.

### Task 8: Verify + publish

- [ ] `npm test`, `npm run build`, open in browser, check all interactions.
- [ ] README with screenshot, MIT licence, `gh repo create timescape --public --source . --push`.
