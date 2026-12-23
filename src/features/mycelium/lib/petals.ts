// What's inside the orbs: one petal for each real thing. A studio is a petal;
// the Studios orb holds both studios' petals; Silo Recording's holds every
// petal under it. It's the same petal wherever it turns up. They come from the
// lists in content/catalog.ts: add an artist there and a petal joins The
// Label's orb and Silo Recording's. (One day the lists will come from Portrait.)
import { pillars } from '@shared/content/catalog';

/** as the shader wants it: [x, y, turn, length] and [r, g, b, shape] */
export interface Petal {
  at: [number, number, number, number];
  look: [number, number, number, number];
  /** the thing it is: `recording/Studios#0` */
  id: string;
}
/** the most one orb shows; past that, the newest */
export const MOST = 12;

/** each silo's petal colours, a pair per project: its things run from one to the other */
const tints: Record<string, [string, string][]> = {
  recording: [['#fffaf0', '#f4b92e'], ['#e4471c', '#f58a3c'], ['#2f5488', '#f2a99a']],
  decamp: [['#fffdf0', '#fffdf0'], ['#5a43b0', '#5a43b0'], ['#f0a24e', '#f0a24e']],
  creators: [['#fffdf4', '#fffdf4'], ['#ee6f98', '#ee6f98']],
  label: [['#ff8fcb', '#ff8fcb'], ['#fbfcff', '#fbfcff']],
};
const mix = (a: string, b: string, t: number) =>
  [1, 3, 5].map((i) => (parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t) / 255) as [number, number, number];

interface One {
  id: string;
  look: Petal['look'];
  turn: number;
}
const inside = new Map<string, One[]>();
for (const silo of pillars) {
  const all: One[] = [];
  // Decamp Mag's are its cities; a project with no list is a petal itself
  silo.items.forEach((item, k) => {
    const pair = tints[silo.key][k % tints[silo.key].length];
    const things = item.list?.length ?? 1;
    const own = Array.from({ length: things }, (_, i): One => {
      // whole number: the kind of petal; the rest: how this one's cut
      const cut = things > 1 ? i / (things - 1) : 0.5;
      return { id: `${silo.key}/${item.name}#${i}`, look: [...mix(...pair, cut), (k % 3) + 0.1 + 0.8 * cut], turn: k * 2.1 + i * 2.4 + 0.5 };
    });
    own.forEach((one, i) => inside.set(`${silo.key}/${item.name}#${i}`, [one]));
    inside.set(`${silo.key}/${item.name}`, own);
    all.push(...own);
  });
  inside.set(silo.key, all);
  // what's on a project's outer rings and nowhere else (The Label's singles)
  silo.items.forEach((item, k) =>
    item.rings?.forEach((ring, n) =>
      ring.list?.forEach((_, i) => {
        const id = `${silo.key}/${item.name}#${i}@${n}`;
        inside.set(id, [{ id, look: [...mix(...tints[silo.key][k % tints[silo.key].length], 0.3 + 0.2 * i), 0.5], turn: n + i * 2.4 }]);
      }),
    ),
  );
}

const laid = new Map<string, Petal[]>();
/** The petals in an orb: `recording`, `recording/Studios` or `recording/Studios#0`. */
export function petalsIn(path: string): Petal[] {
  let out = laid.get(path);
  if (!out) {
    const ones = (inside.get(path) ?? []).slice(-MOST);
    const n = ones.length;
    // scattered loosely round the middle, and smaller the more there are
    const size = 0.74 / Math.pow(n, 0.3);
    out = ones.map(({ id, look, turn }, i) => {
      const r = n === 1 ? 0 : n < 5 ? 0.36 : 0.66 * Math.sqrt((i + 0.4) / n);
      const a = n < 5 ? (i / n) * Math.PI * 2 + 2.5 : i * 2.4 + 0.8;
      return { id, look, at: [Math.cos(a) * r, Math.sin(a) * r, turn, size] };
    });
    laid.set(path, out);
  }
  return out;
}
