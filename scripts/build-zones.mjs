// Downloads Natural Earth time zones (public domain) and simplifies them into
// a small TopoJSON file for the app. Run with: npm run zones
import { mkdir, writeFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const SRC =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_time_zones.geojson';
const CACHE = '.cache/ne_10m_time_zones.geojson';
const OUT = 'public/data/zones.json';

await mkdir('.cache', { recursive: true });
try {
  await access(CACHE);
} catch {
  console.log('Downloading', SRC);
  const res = await fetch(SRC);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  await writeFile(CACHE, Buffer.from(await res.arrayBuffer()));
}

execFileSync(
  'npx',
  [
    'mapshaper',
    CACHE,
    '-filter-fields', 'zone,name,tz_name1st,time_zone,places',
    '-simplify', '6%', 'keep-shapes',
    '-rename-layers', 'zones',
    '-o', OUT, 'format=topojson', 'quantization=100000', 'force',
  ],
  { stdio: 'inherit' },
);
console.log('Wrote', OUT);
