// The closer look at one area (Decamp Records's Studios): its piece of the big
// pictures from us-photos.mjs, 4 pixels to a map unit. Writes
// src/features/mycelium/assets/<area>-{day,night}.webp.
//   node scripts/area-photos.mjs Chicagoland
// The areas, and the box round each, are in features/mycelium/lib/areas.ts.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { areaMap } from '../src/features/mycelium/lib/areas.ts';

const name = process.argv[2] ?? 'Chicagoland';
const { x, y, w, h } = areaMap(name, JSON.parse(readFileSync('node_modules/us-atlas/counties-albers-10m.json', 'utf8')));
const dir = 'src/features/mycelium/assets/';
for (const time of ['day', 'night'])
  await sharp(`${dir}us-${time}-4x.webp`).extract({ left: x * 4, top: y * 4, width: w * 4, height: h * 4 }).webp({ lossless: true, effort: 6 }).toFile(`${dir}${name.toLowerCase()}-${time}.webp`);
console.log(name, { x, y, w, h });
