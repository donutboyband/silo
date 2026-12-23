// NASA's pictures of the US by night and by day, laid onto our map (Albers USA,
// 975x610), at 4 and 2 pixels to a map unit. Writes src/features/mycelium/assets/.
//   node scripts/us-photos.mjs <folder>
// The folder holds {night,day}-{w,e,ak,hi}.png from NASA GIBS
// (gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi, layers VIIRS_Black_Marble
// and BlueMarble_ShadedRelief) for the boxes below, at 120 pixels to a degree
// (Alaska 60). They're always shrunk to fit, never enlarged.
import sharp from 'sharp';
import { geoAlbersUsa } from 'd3-geo';

const from = process.argv[2];
const al = geoAlbersUsa().scale(1300).translate([487.5, 305]);
const BOXES = { w: [-126, 23, -96, 51], e: [-96, 23, -66, 51], ak: [-180, 50, -128, 73], hi: [-161, 18, -154, 23] };
const NAVY = [0.03, 0.055, 0.17], WARM = [1.1, 1.05, 0.98];
const K = 4, SUB = 2, W = 975 * K, H = 610 * K;

for (const time of ['night', 'day']) {
  const pics = {};
  for (const [k, box] of Object.entries(BOXES)) {
    const { data, info } = await sharp(`${from}/${time}-${k}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    pics[k] = { data, w: info.width, h: info.height, box };
  }
  const out = Buffer.alloc(W * H * 3);
  const sum = [0, 0, 0];
  const add = (lon, lat) => {
    const p = lat > 51 || lon < -161 ? pics.ak : lat < 23 && lon < -140 ? pics.hi : lon < -96 ? pics.w : pics.e;
    const [l, b, r, t] = p.box;
    const x = Math.min(p.w - 1.001, Math.max(0, ((lon - l) / (r - l)) * p.w - 0.5));
    const y = Math.min(p.h - 1.001, Math.max(0, ((t - lat) / (t - b)) * p.h - 0.5));
    const X = x | 0, Y = y | 0, u = x - X, v = y - Y;
    for (let c = 0; c < 3; c++) {
      const i = (Y * p.w + X) * 3 + c, j = i + p.w * 3;
      sum[c] += (p.data[i] * (1 - u) + p.data[i + 3] * u) * (1 - v) + (p.data[j] * (1 - u) + p.data[j + 3] * u) * v;
    }
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      sum.fill(0);
      let n = 0;
      for (let j = 0; j < SUB; j++)
        for (let i = 0; i < SUB; i++) {
          const at = al.invert([(x + (i + 0.5) / SUB) / K, (y + (j + 0.5) / SUB) / K]);
          if (at) add(...at), n++;
        }
      for (let c = 0; c < 3; c++) {
        let v = n ? sum[c] / n / 255 : 0;
        // the dark land a deep navy rather than black; the day a bit brighter and warmer
        if (time === 'night') v = 1 - (1 - v) * (1 - NAVY[c]);
        else v = Math.min(1, v ** 0.74 * WARM[c]);
        out[(y * W + x) * 3 + c] = v * 255;
      }
    }
  const big = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  const dir = 'src/features/mycelium/assets/us-';
  await big.clone().webp({ quality: 86, effort: 6 }).toFile(`${dir}${time}-4x.webp`);
  await big.clone().resize(W / 2, H / 2, { kernel: 'lanczos3' }).sharpen({ sigma: 0.5 }).webp({ quality: 90, effort: 6 }).toFile(`${dir}${time}-2x.webp`);
}
