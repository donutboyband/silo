// TRIAL: Decamp Mag's cities as painted skylines, in the Petals style. Made of
// the same marks as compose.ts. Each city paints itself into a frame (where,
// how big), so one can fill an orb or all of them can stack up in one.
import { rgb, rng, type Mark, type Palette, type Scene } from './compose';

type Look = Omit<Partial<Mark>, 'ramp'>;
const SHAPES = { petal: 0, box: 1, stroke: 2 };

/** A brush working in a frame `k` times the size, with its middle at x, y. */
function hand(out: number[], n: number, name: string, k = 1, x0 = 0, y0 = 0) {
  const rand = rng(name);
  const reach = 1.3 / k; // past the orb's edge, however small the frame
  const between = (a: number, b: number) => a + (b - a) * rand();
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)];
  const put = (shape: Mark['shape'], x: number, y: number, w: number, h: number, color: string, o: Look = {}) => {
    const c = rgb(color);
    const soft = o.soft ?? (shape === 'box' ? 0.005 : 0.3);
    out.push(
      x0 + x * k, y0 + y * k, x0 + x * k, y0 + y * k - 0.1,
      w * k, h * k, o.turn ?? 0, shape === 'box' ? soft * Math.sqrt(k) : soft,
      SHAPES[shape], o.curve ?? 0, o.alpha ?? 1, o.glow ?? 0,
      rand() * 6.283, o.sway ?? 0, n, rand(),
      ...c, 0, ...c, 0, ...c, 0,
    );
  };
  /** a straight line */
  const line = (ax: number, ay: number, bx: number, by: number, thick: number, color: string, alpha = 1) =>
    put('box', (ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2, thick, color, { turn: Math.atan2(by - ay, bx - ax), alpha, soft: 0.006 });
  /** a haze across it all */
  const mist = (y: number, tall: number, color: string, alpha: number) => {
    for (const x of [-0.7, -0.1, 0.5]) put('petal', x + between(-0.1, 0.1), y, 0.95, tall, color, { soft: 0.98, alpha, sway: 0.012 });
  };
  /** land up to a ridge, in upright strokes */
  const land = (ridge: (x: number) => number, foot: number, colors: string[], alpha = 1) => {
    for (let x = -reach; x < reach; x += 0.024) {
      const top = ridge(x);
      put('box', x, (top + foot) / 2, 0.021, (top - foot) / 2, colors[0], { soft: 0.012, alpha });
    }
    for (let i = 0; i < 60 * reach; i++) {
      const x = between(-reach, reach), top = ridge(x), len = between(0.1, 0.34);
      const lean = Math.atan2(ridge(x + 0.03) - ridge(x - 0.03), 0.06);
      put('stroke', x, top - len * 0.3 - rand() * (top - foot) * 0.75, len, between(0.012, 0.045), pick(colors), { turn: lean + between(-0.2, 0.2), alpha: between(0.3, 0.75), soft: 0.5, curve: between(-0.2, 0.2) });
    }
  };
  /** a building: a few wide pulls of paint, down from the top, bleeding out below */
  const block = (x: number, foot: number, w: number, h: number, colors: string[]) => {
    const pulls = Math.max(1, Math.round(w / 0.062)), each = w / pulls;
    const bleed = between(0.06, 0.2);
    for (let i = 0; i < pulls; i++) {
      const top = foot + h + between(-0.035, 0.02), px = x + ((i + 0.5) / pulls - 0.5) * w;
      const c = i === 0 ? colors[1] : i === pulls - 1 && pulls > 1 ? colors[2] : colors[0];
      put('box', px, (top + foot) / 2 + 0.03, each * 0.54, (top - foot) / 2 - 0.03, c, { soft: 0.018, alpha: 0.8, turn: between(-0.02, 0.02) });
      put('stroke', px + between(-0.006, 0.006), (top + foot - bleed) / 2, (top - foot + bleed) / 2, each * between(0.55, 0.75), c, { turn: -1.571 + between(-0.035, 0.035), alpha: 0.85, soft: 0.28, curve: between(-0.02, 0.02) });
    }
    // where the brush was picked up and put down again
    for (let i = 0; i < 2 + w * 14; i++)
      put('stroke', x + between(-0.5, 0.5) * w, foot + h * between(0.2, 0.75), h * between(0.2, 0.45), between(0.006, 0.02), pick(colors), { turn: -1.571 + between(-0.08, 0.08), alpha: between(0.35, 0.8), soft: 0.5 });
  };
  /** something that comes to a point: one flick upwards */
  const spire = (x: number, foot: number, w: number, h: number, color: string) => {
    put('stroke', x, foot + h * 0.42, h * 0.62, w * 0.42, color, { turn: 1.571 + between(-0.03, 0.03), alpha: 0.92, soft: 0.3 });
  };
  const petals = (many: number, colors: string[], top: number, foot: number) => {
    for (let i = 0; i < many; i++) {
      const near = rand() < 0.14, s = near ? between(0.05, 0.1) : between(0.01, 0.036);
      put('petal', between(-0.9, 0.9), between(foot, top), s, s * between(0.45, 0.7), pick(colors), { turn: rand() * 6.3, soft: near ? 0.8 : between(0.15, 0.4), alpha: near ? 0.45 : between(0.7, 1), sway: between(0.015, 0.04) });
    }
  };
  /** water, or a street at dusk: long flat strokes */
  const flat = (top: number, foot: number, colors: string[], many = 90) => {
    put('box', 0, (top + foot) / 2, reach, (top - foot) / 2, colors[0], { soft: 0.02 });
    for (let i = 0; i < many * reach; i++)
      put('stroke', between(-reach, reach), between(foot, top), between(0.14, 0.5), between(0.006, 0.034), pick(colors), { alpha: between(0.35, 0.85), soft: 0.5, turn: between(-0.03, 0.03), curve: between(-0.03, 0.03), sway: 0.006 });
  };
  const leaves = (x: number, y: number, wide: number, tall: number, colors: string[], many: number) => {
    for (let i = 0; i < many * 0.4; i++) {
      const a = rand() * 6.283, r = Math.sqrt(rand());
      put('petal', x + Math.cos(a) * r * wide, y + Math.sin(a) * r * tall, between(0.025, 0.07), between(0.014, 0.034), pick(colors), { turn: rand() * 3, soft: 0.35, alpha: between(0.6, 1), sway: 0.003 });
    }
  };
  return { put, mist, line, land, block, spire, petals, flat, leaves, between };
}
type Hand = ReturnType<typeof hand>;

interface City {
  key: string;
  name: string;
  wash: Palette['wash'];
  paint: (h: Hand) => void;
}

export const cities: City[] = [
  {
    key: 'kalamazoo',
    name: 'Kalamazoo',
    wash: ['#b9aee2', '#d9c8e6', '#f7dcae'],
    paint({ put, mist, block, spire, petals, leaves, between }) {
      const y = -0.3;
      const violet = ['#6d5bb0', '#9786d6', '#3f3180'], plum = ['#8a5a96', '#b98ac0', '#573368'], brick = ['#b9604a', '#e2977a', '#7a3434'], cream = ['#e8cfa6', '#fff0d0', '#b58f86'];
      // far off, low roofs
      for (const [x, w, h] of [[-0.8, 0.2, 0.16], [-0.32, 0.16, 0.24], [0.06, 0.12, 0.3], [0.38, 0.16, 0.22], [0.76, 0.24, 0.17]]) put('box', x, y + h / 2, w / 2, h / 2, '#a597d4', { alpha: 0.75, soft: 0.012 });
      // the State Hospital's water tower: a castle on its own
      block(-0.56, y, 0.12, 0.58, brick);
      put('box', -0.56, y + 0.59, 0.07, 0.035, brick[2], { alpha: 0.75, soft: 0.022 });
      block(-0.56, y + 0.63, 0.085, 0.12, brick);
      spire(-0.56, y + 0.75, 0.115, 0.13, '#4b3a80');
      // the Kalamazoo Building, stepping in as it climbs
      block(-0.12, y, 0.25, 0.46, cream);
      block(-0.12, y + 0.46, 0.18, 0.12, cream);
      block(-0.12, y + 0.58, 0.11, 0.08, cream);
      // the hotel
      block(0.21, y, 0.2, 0.52, violet);
      // a church
      block(0.5, y, 0.085, 0.3, plum);
      spire(0.5, y + 0.3, 0.09, 0.3, '#54408f');
      for (const [x, w, h, c] of [[-0.37, 0.16, 0.2, plum], [0.03, 0.12, 0.17, brick], [0.36, 0.14, 0.24, brick], [0.68, 0.2, 0.2, violet], [-0.8, 0.22, 0.13, violet]] as const) block(x, y, w, h, c as string[]);
      // the street, wet, giving some of it back before it melts away
      const street = ['#8877c4', '#a895dc', '#e9b98c', '#6956ab', '#cbb6e6', '#e2977a', '#fff0d0'];
      mist(y - 0.12, 0.2, '#a895dc', 0.75);
      for (let i = 0; i < 130; i++) {
        const down = between(0, 1) ** 1.6;
        put('stroke', between(-0.95, 0.95), y - 0.01 - down * 0.5, between(0.06, 0.26), between(0.004, 0.016), street[Math.floor(between(0, 6.99))], { alpha: 0.85 * (1 - down * 0.8), soft: 0.5, turn: between(-0.05, 0.05), sway: 0.006 });
      }
      leaves(-0.72, y + 0.02, 0.14, 0.05, ['#e9a04a', '#c9662e', '#f3cb74'], 50);
      leaves(0.6, y + 0.01, 0.16, 0.045, ['#e9a04a', '#c9662e', '#f3cb74'], 50);
      petals(46, ['#fffaf0', '#f0a24e', '#fff0c4', '#5a43b0'], 0.75, -0.8);
    },
  },
  {
    key: 'asheville',
    name: 'Asheville',
    wash: ['#a9c6e6', '#cfdcec', '#f8d3c4'],
    paint({ put, mist, land, block, spire, petals, leaves }) {
      const y = -0.34;
      // the Blue Ridge, one behind another
      land((x) => 0.2 + 0.1 * Math.sin(x * 2.6 + 0.6) + 0.05 * Math.sin(x * 6.1), -0.5, ['#a3bfe2', '#b9d0ea', '#8fafd8'], 0.85);
      land((x) => 0.06 + 0.09 * Math.sin(x * 3.1 + 2.6) + 0.035 * Math.sin(x * 7.7 + 1), -0.6, ['#7699cc', '#8fb0da', '#6385bd'], 0.92);
      land((x) => -0.09 + 0.07 * Math.sin(x * 3.7 + 4.6) + 0.02 * Math.sin(x * 10), -0.7, ['#4f74ab', '#6b90c2', '#3f6296'], 0.95);
      const pink = ['#ecb6a4', '#ffdccb', '#bd7d80'], stone = ['#d9cdbb', '#f6eedd', '#998f9c'], brick = ['#b8604c', '#e0907a', '#7d3a3e'], slate = ['#6d7fa8', '#94a7cb', '#44557f'];
      // the Jackson Building: slim, with its little tower
      block(-0.44, y, 0.105, 0.5, stone);
      block(-0.44, y + 0.5, 0.062, 0.09, stone);
      spire(-0.44, y + 0.59, 0.064, 0.12, '#5b6f9f');
      // City Hall: pink, eight-sided, a tiled roof in steps
      block(-0.1, y, 0.27, 0.36, pink);
      block(-0.1, y + 0.36, 0.19, 0.09, pink);
      for (const [c, w, up, tall] of [['#d9532f', 0.1, 0.47, 0.03], ['#e2673c', 0.07, 0.52, 0.035], ['#c9482e', 0.042, 0.57, 0.035]] as const) put('box', -0.1, y + up, w, tall, c, { alpha: 0.9, soft: 0.02 });
      put('stroke', -0.1, y + 0.505, 0.1, 0.014, '#3f8a7a', { alpha: 0.85 });
      spire(-0.1, y + 0.62, 0.066, 0.07, '#c9482e');
      // the courthouse beside it
      block(0.2, y, 0.23, 0.43, stone);
      block(0.2, y + 0.43, 0.16, 0.1, stone);
      // the basilica's dome and its two towers
      block(0.55, y, 0.2, 0.17, brick);
      put('petal', 0.55, y + 0.18, 0.105, 0.075, '#c98a5e', { soft: 0.08 });
      for (const x of [0.45, 0.65]) {
        block(x, y, 0.045, 0.26, brick);
        put('petal', x, y + 0.265, 0.026, 0.032, '#4f8a80', { soft: 0.1 });
      }
      for (const [x, w, h, c] of [[-0.68, 0.18, 0.17, brick], [-0.3, 0.13, 0.2, slate], [0.02, 0.09, 0.15, brick], [0.37, 0.1, 0.18, slate], [0.8, 0.14, 0.13, stone]] as const) block(x, y, w, h, c as string[]);
      // the woods it sits in
      mist(y + 0.02, 0.12, '#dbe6f2', 0.5);
      land((x) => y + 0.02 + 0.025 * Math.sin(x * 9), -1.05, ['#7fa67c', '#a5c48c', '#5b8566']);
      leaves(0, y + 0.01, 0.95, 0.05, ['#5f8a5c', '#9cbf74', '#3f6a4c', '#e08a4c'], 170);
      leaves(0, -0.65, 0.9, 0.26, ['#5f8a5c', '#9cbf74', '#3f6a4c', '#e08a4c', '#f3c56c'], 170);
      petals(46, ['#fffaf0', '#f3a0a8', '#ffd9cc', '#e4673c'], 0.75, -0.75);
    },
  },
  {
    key: 'catskill',
    name: 'Catskill',
    wash: ['#f2cfa4', '#f9e3bd', '#c3d3dc'],
    paint({ put, mist, line, land, block, spire, petals, flat, leaves }) {
      const y = -0.2;
      // the mountains, long and high
      land((x) => 0.3 - 0.22 * Math.abs(x + 0.28) ** 1.3 + 0.055 * Math.sin(x * 5.2 + 1) + 0.02 * Math.sin(x * 13), -0.4, ['#93a9c4', '#b0c1d4', '#7d95b6'], 0.9);
      land((x) => 0.1 + 0.13 * Math.sin(x * 2.3 + 0.2) + 0.03 * Math.sin(x * 8), -0.4, ['#5f8296', '#7fa0ac', '#4b6c84'], 0.95);
      land((x) => y + 0.07 + 0.045 * Math.sin(x * 3.6 + 1.2) + 0.012 * Math.sin(x * 15), -0.45, ['#4f7a5e', '#79a070', '#d98a4a'], 1);
      mist(y + 0.12, 0.14, '#fbe6c0', 0.45);
      // the Hudson
      flat(y - 0.02, -1.05, ['#8fb2c4', '#b4cdd4', '#f3cf9e', '#6d95ae', '#fbe6c0'], 130);
      // the village, stepping down to the water
      const white = ['#f6ecdc', '#ffffff', '#b8b4c0'], red = ['#b5553f', '#dc8468', '#7c3636'], ochre = ['#e0ac5c', '#f7d28e', '#a0703e'];
      const house = (x: number, foot: number, w: number, h: number, c: string[], roof: string) => {
        put('stroke', x, foot + h * 0.4, w * 0.62, h * 0.55, c[0], { alpha: 0.9, turn: -0.06 });
        put('stroke', x, foot + h * 1.05, w * 0.6, h * 0.24, roof, { alpha: 0.9, turn: 0.05 });
      };
      house(0.86, y, 0.13, 0.1, ochre, '#5a5470');
      house(0.7, y + 0.03, 0.12, 0.13, red, '#4a5674');
      house(0.36, y + 0.02, 0.12, 0.1, white, '#8a4a44');
      block(0.53, y, 0.075, 0.28, white);
      spire(0.53, y + 0.28, 0.08, 0.27, '#4a6a78');
      house(0.6, y - 0.03, 0.12, 0.1, ochre, '#8a4a44');
      house(0.45, y - 0.03, 0.11, 0.1, red, '#4a5674');
      house(0.24, y - 0.02, 0.1, 0.08, red, '#4a5674');
      leaves(0.5, y - 0.02, 0.42, 0.03, ['#4f7a5e', '#e39a4a', '#c85f34', '#8fb070'], 90);
      // the Rip Van Winkle Bridge
      const deck = -0.13, steel = '#3f5a7c', peaks = [-0.62, -0.2];
      for (const p of [-0.94, -0.62, -0.2, 0.05]) put('stroke', p, (deck - 0.42) / 2, (deck + 0.42) / 2 + 0.02, 0.02, '#e6dccd', { turn: -1.571, alpha: 0.85, soft: 0.35 });
      for (const p of peaks) {
        put('stroke', p, deck + 0.085, 0.24, 0.013, steel, { curve: -0.5, alpha: 0.95, soft: 0.35 });
        for (const x of [-0.11, 0, 0.11]) line(p + x, deck, p + x * 0.8, deck + (x ? 0.09 : 0.14), 0.004, steel, 0.6);
      }
      put('stroke', -0.45, deck, 0.72, 0.016, steel, { alpha: 0.95, soft: 0.3 });
      // and it all again in the water
      for (const p of [-0.94, -0.62, -0.2, 0.05, 0.53]) put('stroke', p, -0.52, 0.13, 0.013, p > 0.5 ? '#fff6e6' : '#6b7f9c', { turn: 1.571, alpha: 0.5, soft: 0.6, sway: 0.004 });
      petals(46, ['#fffaf0', '#f2a45c', '#ffffff', '#c85f34', '#7b6bb8'], 0.75, -0.8);
    },
  },
];

const scene = (marks: number[], wash: Palette['wash']): Scene => ({
  style: 'petals',
  palette: { night: ['#000000', '#000000', '#000000'], warm: ['#ffffff', '#ffffff', '#ffffff'], cool: ['#ffffff', '#ffffff', '#ffffff'], wash, petals: [] },
  marks: new Float32Array(marks),
  count: marks.length / 28,
});
export const skyline = (c: City) => {
  const out: number[] = [];
  c.paint(hand(out, 0, c.name));
  return scene(out, c.wash);
};
/** Where each city's row sits when they're all in one orb: its middle and its size. */
export const row = (i: number) => ({ x: [0.02, 0.1, -0.1][i % 3], y: -0.3 + i * 0.36, k: 0.78 - i * 0.07 });
/** All of them in one orb: the first city nearest, each new one a row further back. */
export const everywhere = () => {
  const out: number[] = [];
  const rows = cities.map((c, i) => ({ c, i })).reverse();
  for (const { c, i } of rows) {
    const { x, y, k } = row(i);
    const h = hand(out, i, c.name, k, x, y); // (numbered, so a row can leave: render.client.ts)
    c.paint(h);
    // haze between this row and the next one forward
    if (i) h.mist(-0.52, 0.24, ['#f3dcc8', '#cfc4ea'][i % 2], 0.8);
  }
  return scene(out, ['#c4b6e4', '#e2d2e8', '#f8e0b4']);
};
