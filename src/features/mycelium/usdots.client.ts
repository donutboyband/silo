// Decamp's map as a grid of round dots, like old newsprint: made in the browser
// from NASA's pictures (scripts/us-photos.mjs). By day a dot is the colour of
// the ground there, bigger where it's darker. By night there's a second dot for
// the city lights, bigger where they're brighter. sunmap.client.ts lights them.
const W = 975, H = 610; // the map's own box
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Dot {
  x: number;
  y: number;
  ground: string;
  size: number; // share of the space between dots
  light: number;
  /** how much of it there is: less and less towards the edge of a closer look */
  here: number;
}

/** the piece of the map the pictures cover, how many pixels to a map unit to
 * read them at, and how far apart the dots are at a scale (css pixels to a unit) */
export interface Piece {
  x: number; y: number; w: number; h: number;
  fine: number;
  cell: (scale: number) => number;
  /** close in: the ground's own differences drawn out, and only the brightest
   * lights full size, or it's all one green and its city one white block */
  close?: boolean;
}
export const WHOLE: Piece = { x: 0, y: 0, w: W, h: H, fine: 2, cell: (s) => (s < 0.5 ? 10 : 5) };

type Picture = HTMLImageElement | ImageBitmap;
function measure(day: Picture, night: Picture, land: Path2D, of: Piece, cell: number): Dot[] {
  const [w, h] = [of.w * of.fine, of.h * of.fine];
  const read = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    (c.width = w), (c.height = h);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.setTransform(of.fine, 0, 0, of.fine, -of.x * of.fine, -of.y * of.fine);
    draw(g);
    return g.getImageData(0, 0, w, h).data;
  };
  const ground = read((g) => g.drawImage(day, of.x, of.y, of.w, of.h));
  const lights = read((g) => g.drawImage(night, of.x, of.y, of.w, of.h));
  const shape = read((g) => g.fill(land));
  const out: Dot[] = [];
  // close in, how light this ground runs, from its darkest to its palest
  let [low, high] = [0, 255];
  if (of.close) {
    const all: number[] = [];
    for (let k = 0; k < shape.length; k += 28) if (shape[k + 3] > 127) all.push(0.3 * ground[k] + 0.55 * ground[k + 1] + 0.15 * ground[k + 2]);
    all.sort((a, b) => a - b);
    [low, high] = [all[(all.length * 0.03) | 0], all[(all.length * 0.97) | 0]];
  }
  const n = cell * of.fine;
  for (let y = 0; y + n <= h; y += n)
    for (let x = 0; x + n <= w; x += n) {
      // close in, the land has no edge of its own: it thins out to nothing
      const here = of.close ? 1 - smooth(0.36, 1.06, Math.hypot((2 * (x + n / 2)) / w - 1, (2 * (y + n / 2)) / h - 1)) : 1;
      if (here < 0.03) continue;
      let on = 0, r = 0, g = 0, b = 0, lit = 0, top = 0;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = ((y + j) * w + x + i) * 4;
          if (shape[k + 3] < 128) continue;
          on++;
          (r += ground[k]), (g += ground[k + 1]), (b += ground[k + 2]);
          // lamps are warm and the dark land is navy, so red alone tells them apart
          const l = of.close ? clamp((lights[k + 2] - 58) / 197) ** 1.5 : clamp((lights[k] - 70) / 170);
          lit += l;
          if (l > top) top = l;
        }
      const share = on / (n * n);
      if (share < 0.35) continue;
      (r /= on), (g /= on), (b /= on);
      // richer than the photo, or the gaps between dots wash it out
      const grey = 0.3 * r + 0.55 * g + 0.15 * b;
      const pale = clamp((grey - low) / (high - low));
      const dark = of.close ? 0.72 - 0.44 * pale : 1 - grey / 255;
      const lift = of.close ? 0.8 + 0.62 * pale : 0.98;
      const rich = [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, (grey + (v - grey) * 1.55) * lift))));
      out.push({
        x: of.x + (x + n / 2) / of.fine,
        y: of.y + (y + n / 2) / of.fine,
        ground: `rgb(${rich.join(' ')})`,
        size: (0.36 + 0.58 * smooth(0.25, 0.72, dark)) * (0.65 + 0.35 * share),
        light: of.close ? 0.92 * (lit / on) ** 0.75 : clamp(0.86 * (lit / on) ** 0.8 + 0.26 * top - 0.17),
        here,
      });
    }
  return out;
}

export function usDots(day: HTMLImageElement, night: HTMLImageElement, land: Path2D, of = WHOLE) {
  const grids = new Map<number, Dot[]>();
  let made: { scale: number; cell: number; day: HTMLCanvasElement; night: HTMLCanvasElement } | undefined;
  let asked = 0, since = 0;

  const draw = (scale: number, cell: number) => {
    if (!grids.has(cell)) grids.set(cell, measure(day, night, land, of, cell));
    const sheet = () => {
      const c = document.createElement('canvas');
      (c.width = Math.ceil(of.w * scale)), (c.height = Math.ceil(of.h * scale));
      const g = c.getContext('2d')!;
      g.setTransform(scale, 0, 0, scale, -of.x * scale, -of.y * scale);
      return { c, g };
    };
    const [a, b] = [sheet(), sheet()];
    const round = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => (g.beginPath(), g.arc(x, y, r, 0, Math.PI * 2), g.fill());
    for (const d of grids.get(cell)!) {
      a.g.fillStyle = d.ground;
      a.g.globalAlpha = b.g.globalAlpha = d.here;
      round(a.g, d.x, d.y, (d.size * cell * (0.4 + 0.6 * d.here)) / 2);
      if (d.light < 0.05) continue;
      // amber where it's faint, near white in the middle of a city
      const t = smooth(0.2, 0.9, d.light);
      const lamp = [242 + 13 * t, 142 + 98 * t, 56 + 140 * t].map(Math.round).join(' ');
      if (d.light > (of.close ? 0.8 : 0.4)) {
        const R = cell * (1.2 + 1.3 * d.light);
        const halo = b.g.createRadialGradient(d.x, d.y, 0, d.x, d.y, R);
        halo.addColorStop(0, `rgb(${lamp} / ${(of.close ? 0.035 : 0.11) * d.light})`);
        halo.addColorStop(1, `rgb(${lamp} / 0)`);
        b.g.fillStyle = halo;
        round(b.g, d.x, d.y, R);
      }
      b.g.fillStyle = `rgb(${lamp})`;
      round(b.g, d.x, d.y, (cell / 2) * (0.4 + 0.6 * d.here) * (of.close ? 0.14 + 0.76 * d.light : 0.3 + 0.68 * d.light));
    }
    made = { scale, cell, day: a.c, night: b.c };
  };

  /** Measures the dots before they're wanted: reading the pictures means unpacking
   * them, long enough to stop everything on a phone. Here the browser unpacks them
   * off to one side. If it can't, they're measured as the map's first drawn. */
  const ahead = async (scale: number) => {
    const cell = of.cell(scale);
    // (from the file, not the <img>, or it's done on the page's own time after all)
    const pics = await Promise.all([day, night].map(async (i) => createImageBitmap(await (await fetch(i.src)).blob())));
    if (!grids.has(cell)) grids.set(cell, measure(pics[0], pics[1], land, of, cell));
    pics.forEach((p) => p.close());
  };

  /** the two sheets of dots for a map drawn at `scale` pixels to a unit. While
   * the map's zooming the last ones are stretched; new ones follow once it's still. */
  const sheets = (scale: number, dpr: number) => {
    if (Math.abs(scale - asked) > 0.004) (asked = scale), (since = performance.now());
    if (!made || (Math.abs(made.scale - scale) > 0.004 && performance.now() - since > 160)) draw(scale, of.cell(scale / dpr));
    return made!;
  };
  return Object.assign(sheets, { ahead });
}
