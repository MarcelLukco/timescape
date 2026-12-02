# timescape

**A tactile world clock.** Scrub time across a full-screen time-zone map, type
“4 pm PT” and see what that means everywhere — before you press Enter.

**[Try it live → marcellukco.github.io/timescape](https://marcellukco.github.io/timescape/)**

![timescape — June 22, 16:00 in Bratislava](docs/screenshot.png)

## What makes it different

- **Colour = local time of day.** Every time-zone polygon is painted by the hour
  it currently shows: deep indigo at night, rose at dawn, sky blue at noon,
  gold and orange at golden hour. Drag the tape and the colours flow west across
  the planet.
- **Real sunlight on top.** The night shadow (with civil, nautical and
  astronomical twilight) is computed from the sun’s actual position, so you can
  see the gap between *clock time* and *sun time* — hover anywhere and the
  tooltip shows the local solar time under your cursor.
- **A time tape you can throw.** Drag it with inertia, scroll it, click a spot
  to jump there, or use the keyboard. It snaps to 15 minutes and is coloured
  by the reference zone’s hours.
- **Meeting sweet spots.** A green band on the tape marks the slots where
  *every* pinned city is inside working hours (Mon–Fri, 9–17).
- **Type it like you’d say it.** A rule-based parser (no AI, no network)
  understands the formats people actually use — with a live preview of the
  result in your pinned cities while you type.
- **Shareable moments.** The chosen moment and reference zone live in the URL
  hash; `?q=4pm%20pt` opens the app with a query already typed in.

## The command bar

Press <kbd>/</kbd> (or <kbd>⌘K</kbd>) and type. <kbd>⏎</kbd> goes there,
<kbd>⇧⏎</kbd> goes there *and* pins the place.

| You type | It understands |
| --- | --- |
| `4 pm pt`, `4pm PST`, `4p pdt` | 16:00 Pacific Time (DST resolved for the date) |
| `16:00 tokyo`, `16h tokio`, `1630 jst` | Tokyo, 24-hour forms |
| `4:30 p.m. in new york` | multi-word cities, filler words |
| `zajtra 9:00 v londýne` | Slovak day words and inflected city names |
| `fri 10am cet`, `piatok 10:00` | next occurrence of a weekday |
| `noon utc+5:45`, `9am gmt-5`, `+05:30` | fixed UTC offsets, incl. 30/45-minute ones |
| `Europe/Paris 8` | any IANA zone name |
| `tokyo` | just switch the reference zone, keep the moment |

Abbreviations map to a real IANA zone, so `PST` in July still means “what Los
Angeles uses”. Anything it does not understand is highlighted instead of being
silently ignored.

## Keyboard

| Key | Action |
| --- | --- |
| <kbd>←</kbd> <kbd>→</kbd> | ±15 minutes |
| <kbd>⇧</kbd> + <kbd>←</kbd> <kbd>→</kbd> | ±1 hour |
| <kbd>↑</kbd> <kbd>↓</kbd> | ±1 day |
| <kbd>N</kbd> | back to now (live) |
| <kbd>/</kbd> | type a time |

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints. Other scripts:

```bash
npm test         # parser, time-zone math and sun position tests (Vitest)
npm run build    # static build into dist/ — host it anywhere (main deploys to GitHub Pages)
npm run zones    # re-download and re-simplify the time-zone polygons
```

## How it works

- **Vanilla TypeScript + Vite**, no framework. A tiny store
  ([`src/state.ts`](src/state.ts)) holds the moment, reference zone and pinned
  cities; the map, tape, command bar and city panel subscribe to it.
- **Map:** [d3-geo](https://github.com/d3/d3-geo) renders an equirectangular
  SVG. The night shadow is four `geoCircle`s around the antisolar point.
- **Times:** every displayed time goes through `Intl.DateTimeFormat` with IANA
  zones ([`src/time/tz.ts`](src/time/tz.ts)), so daylight saving is always right.
- **Parser:** [`src/time/parse.ts`](src/time/parse.ts) tokenises the input and
  classifies each token as time, am/pm, day, zone or filler; zone phrases are
  matched longest-first against curated aliases, UTC offsets, IANA names and
  every city segment `Intl.supportedValuesOf('timeZone')` knows.
- **Sun:** NOAA approximation of the subsolar point
  ([`src/astro/sun.ts`](src/astro/sun.ts)).

## Data

- Time-zone polygons: [Natural Earth](https://www.naturalearthdata.com/)
  `ne_10m_time_zones` (public domain), simplified with
  [mapshaper](https://github.com/mbloch/mapshaper). They describe *standard*
  offsets and are generalised — the colours use the polygon’s representative
  IANA zone, and cities/parsed times always use exact IANA rules.
- Land and borders: [world-atlas](https://github.com/topojson/world-atlas)
  (derived from Natural Earth).

## License

[MIT](LICENSE)
