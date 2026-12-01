# Timescape — design

Date: 2026-12-01 · Status: approved

## Intent

A local web app that makes time across the world *tangible*. You scrub a time
tape, and a full-screen map with time-zone lines shows what time it is
everywhere. The point is the UX: it should feel good to touch, not like a form.
Published on GitHub as open source (MIT).

## Goals

- Full-screen map is the main (and only) screen. The map stays fixed — no
  sun-centred rotation mode.
- Time-zone polygons, coloured by offset, with visible boundary lines.
- Hour ruler above the map: the local hour for each 15° band at the chosen moment.
- Night shadow with twilight bands (civil/nautical/astronomical) that moves
  with the chosen moment; a sun marker at the subsolar point.
- Hover a zone → tooltip with its local time. Click a zone → it becomes the
  reference zone.
- Bottom time tape: drag with inertia, mouse wheel, arrow keys, 15-min snap,
  "Now" button returning to live (ticking) time.
- Command bar (opens with `/`): type `4 pm pt` and it understands it. Rule-based
  parsing of the most common formats, no AI. Live preview while typing; Enter
  animates the tape to that moment and makes that zone the reference.
  On failure: shake + mark the part it did not understand.
- City panel over the map: pinned cities with local time, ±day badge,
  day/night state, work-hours bar. Add via the command bar / search, persisted
  in localStorage.
- State (moment + reference zone) in the URL hash so a moment can be shared.

## Non-goals

- No backend, no accounts, no AI parsing.
- No exact political time-zone boundaries with DST in the polygons (see Constraints).
- No mobile-first layout (should not break on mobile, but desktop is the target).

## Anti-goals

- Feeling like a generic converter form. If the map and tape are not the
  centre of the experience, it failed.
- Wrong times. City/zone times must be computed by IANA rules (Intl), DST included.

## Constraints

- Zone polygons: Natural Earth `ne_10m_time_zones` (public domain), simplified
  with mapshaper into TopoJSON. These encode *standard* offsets and are
  simplified; times shown for cities and parsed zones use IANA via `Intl`.
- Land outlines: `world-atlas` (npm).

## Approaches considered

1. **Vanilla TS + d3-geo + SVG (picked).** Small, fast, full control of the
   feel; SVG makes hover/click on polygons trivial; d3's `geoCircle` gives the
   night shadow for free.
2. React + react-simple-maps. More structure, but heavier and fights custom
   gesture code (tape inertia).
3. Canvas/WebGL globe. Spectacular but much more work, and the user wants a
   fixed map, not a globe.

## Parser formats (command bar)

- Time: `4pm`, `4 pm`, `4p`, `4:30pm`, `4.30 pm`, `16:00`, `16h`, `1630`,
  `noon`, `midnight`, `poludnie`, `polnoc`, `now`/`teraz`.
- Zone abbreviations: `PT/PST/PDT`, `ET/EST/EDT`, `CT/CST/CDT`, `MT/MST/MDT`,
  `AKT`, `HT/HST`, `GMT`, `UTC`, `Z`, `BST`, `WET`, `CET/CEST`, `EET/EEST`,
  `MSK`, `IST` (India), `PKT`, `ICT`, `SGT`, `HKT`, `CST`→US Central, `JST`,
  `KST`, `AWST`, `ACST`, `AEST/AEDT`, `NZST/NZDT`, `BRT`, `ART`.
  Generic and specific abbreviations both map to the IANA zone (PT/PST/PDT →
  America/Los_Angeles); DST is computed for the date.
- Offsets: `UTC+2`, `GMT-5`, `+05:30`, `utc+5:45`.
- Cities / IANA names: `tokyo`, `new york`, `Europe/Paris`, plus every
  `Intl.supportedValuesOf('timeZone')` city segment.
- Day: `today/dnes`, `tomorrow/zajtra`, `yesterday/včera`, weekday names
  (`mon`, `friday`, `pondelok`, `pi`…) → next occurrence.
- Filler words ignored: `in`, `at`, `v`, `vo`, `o`.
- No zone given → reference zone.

## Left to the builder

Visual palette, exact typography, animation easing, list of default cities,
default work hours (9–17).
