// The closer look at one state (Decamp Records's Studios): its piece of the big
// pictures from us-photos.mjs, 4 pixels to a map unit. Writes
// src/features/mycelium/assets/<state>-{day,night}.webp.
//   node scripts/state-photos.mjs Illinois
// The box is worked out just as stateMap does it (features/mycelium/lib/usmap.ts).
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

const name = process.argv[2] ?? 'Illinois';
const us = JSON.parse(readFileSync('node_modules/us-atlas/states-albers-10m.json', 'utf8'));
const shape = feature(us, us.objects.states).features.find((f) => f.properties.name === name);
const [[l, t], [r, b]] = geoPath().bounds(shape);
const [x, y] = [Math.floor(l) - 2, Math.floor(t) - 2];
const [w, h] = [Math.ceil(r) + 2 - x, Math.ceil(b) + 2 - y];
const dir = 'src/features/mycelium/assets/';
for (const time of ['day', 'night'])
  await sharp(`${dir}us-${time}-4x.webp`).extract({ left: x * 4, top: y * 4, width: w * 4, height: h * 4 }).webp({ quality: 92, effort: 6 }).toFile(`${dir}${name.toLowerCase()}-${time}.webp`);
console.log(name, { x, y, w, h });
