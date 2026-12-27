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
}

/** a picture's pixels at 2 to a map unit */
function read(draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  (c.width = W * 2), (c.height = H * 2);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.scale(2, 2);
  draw(g);
  return g.getImageData(0, 0, W * 2, H * 2).data;
}

function measure(day: HTMLImageElement, night: HTMLImageElement, land: Path2D, cell: number): Dot[] {
  const ground = read((g) => g.drawImage(day, 0, 0, W, H));
  const lights = read((g) => g.drawImage(night, 0, 0, W, H));
  const shape = read((g) => g.fill(land));
  const out: Dot[] = [];
  const n = cell * 2;
  for (let y = 0; y + n <= H * 2; y += n)
    for (let x = 0; x + n <= W * 2; x += n) {
      let on = 0, r = 0, g = 0, b = 0, lit = 0, top = 0;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = ((y + j) * W * 2 + x + i) * 4;
          if (shape[k + 3] < 128) continue;
          on++;
          (r += ground[k]), (g += ground[k + 1]), (b += ground[k + 2]);
          // lamps are warm and the dark land is navy, so red alone tells them apart
          const l = clamp((lights[k] - 70) / 170);
          lit += l;
          if (l > top) top = l;
        }
      const share = on / (n * n);
      if (share < 0.35) continue;
      (r /= on), (g /= on), (b /= on);
      const dark = 1 - (0.3 * r + 0.55 * g + 0.15 * b) / 255;
      // richer than the photo, or the gaps between dots wash it out
      const grey = 0.3 * r + 0.55 * g + 0.15 * b;
      const rich = [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, (grey + (v - grey) * 1.55) * 0.98))));
      out.push({
        x: (x + n / 2) / 2,
        y: (y + n / 2) / 2,
        ground: `rgb(${rich.join(' ')})`,
        size: (0.36 + 0.58 * smooth(0.25, 0.72, dark)) * (0.65 + 0.35 * share),
        light: clamp(0.86 * (lit / on) ** 0.8 + 0.26 * top - 0.17),
      });
    }
  return out;
}

export function usDots(day: HTMLImageElement, night: HTMLImageElement, land: Path2D) {
  const grids = new Map<number, Dot[]>();
  let made: { scale: number; cell: number; day: HTMLCanvasElement; night: HTMLCanvasElement } | undefined;
  let asked = 0, since = 0;

  const draw = (scale: number, cell: number) => {
    if (!grids.has(cell)) grids.set(cell, measure(day, night, land, cell));
    const sheet = () => {
      const c = document.createElement('canvas');
      (c.width = Math.ceil(W * scale)), (c.height = Math.ceil(H * scale));
      const g = c.getContext('2d')!;
      g.scale(scale, scale);
      return { c, g };
    };
    const [a, b] = [sheet(), sheet()];
    const round = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => (g.beginPath(), g.arc(x, y, r, 0, Math.PI * 2), g.fill());
    for (const d of grids.get(cell)!) {
      a.g.fillStyle = d.ground;
      round(a.g, d.x, d.y, (d.size * cell) / 2);
      if (d.light < 0.05) continue;
      // amber where it's faint, near white in the middle of a city
      const t = smooth(0.2, 0.9, d.light);
      const lamp = [242 + 13 * t, 142 + 98 * t, 56 + 140 * t].map(Math.round).join(' ');
      if (d.light > 0.4) {
        const R = cell * (1.2 + 1.3 * d.light);
        const halo = b.g.createRadialGradient(d.x, d.y, 0, d.x, d.y, R);
        halo.addColorStop(0, `rgb(${lamp} / ${0.11 * d.light})`);
        halo.addColorStop(1, `rgb(${lamp} / 0)`);
        b.g.fillStyle = halo;
        round(b.g, d.x, d.y, R);
      }
      b.g.fillStyle = `rgb(${lamp})`;
      round(b.g, d.x, d.y, (cell / 2) * (0.3 + 0.68 * d.light));
    }
    made = { scale, cell, day: a.c, night: b.c };
  };

  /** the two sheets of dots for a map drawn at `scale` pixels to a unit. While
   * the map's zooming the last ones are stretched; new ones follow once it's still. */
  return (scale: number, dpr: number) => {
    if (Math.abs(scale - asked) > 0.004) (asked = scale), (since = performance.now());
    if (!made || (Math.abs(made.scale - scale) > 0.004 && performance.now() - since > 160)) draw(scale, scale / dpr < 0.5 ? 10 : 5);
    return made!;
  };
}
