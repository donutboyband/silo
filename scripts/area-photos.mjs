// The closer look at one area (Decamp Records's Studios): its piece of the big
// pictures from us-photos.mjs, turned so north is straight up, 8 pixels to a
// map unit (twice theirs, so the turn doesn't blur them). Writes
// src/features/mycelium/assets/<area>-{day,night}.webp.
//   node --experimental-strip-types scripts/area-photos.mjs Chicagoland
// The areas, and the box round each, are in features/mycelium/lib/areas.ts.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { areaMap } from '../src/features/mycelium/lib/areas.ts';

const name = process.argv[2] ?? 'Chicagoland';
const { view: box, lean, back } = areaMap(name, JSON.parse(readFileSync('node_modules/us-atlas/counties-albers-10m.json', 'utf8')));
const dir = 'src/features/mycelium/assets/';
const [FROM, TO] = [4, 8];
const [width, height] = [box.w * TO, box.h * TO];
for (const time of ['day', 'night']) {
  const { data, info } = await sharp(`${dir}us-${time}-4x.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x, y, c) => data[(Math.min(info.height - 1, Math.max(0, y)) * info.width + Math.min(info.width - 1, Math.max(0, x))) * info.channels + c];
  const out = Buffer.alloc(width * height * 3);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const [u, v] = back([box.x + (i + 0.5) / TO, box.y + (j + 0.5) / TO]).map((n) => n * FROM - 0.5);
      const [a, b] = [Math.floor(u), Math.floor(v)];
      const [p, q] = [u - a, v - b];
      for (let c = 0; c < 3; c++)
        out[(j * width + i) * 3 + c] = Math.round((px(a, b, c) * (1 - p) + px(a + 1, b, c) * p) * (1 - q) + (px(a, b + 1, c) * (1 - p) + px(a + 1, b + 1, c) * p) * q);
    }
  await sharp(out, { raw: { width, height, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(`${dir}${name.toLowerCase()}-${time}.webp`);
}
console.log(name, box, `turned ${((-lean * 180) / Math.PI).toFixed(2)} degrees`);
