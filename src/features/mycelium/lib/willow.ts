// Platforms' willow, seen from above: a round canopy of branching threads
// growing out of the node, which is its seed. It sits with the silos seen from
// above and the record. Every line is one smooth thread, so the drawing stays
// clean however many there are. Willow and Song Seed are at the ends of two
// of the main branches.
import { rng, type Line, type Pt } from './grow';

export interface TreeSpot {
  pt: Pt;
  side: 'left' | 'right';
  /** when its branch gets there, ms */
  at: number;
}

/** The canopy at scale 1: its radius, and where the threads leave the seed. */
export const CANOPY_R = 134;
const INNER_R = 24;
const THREADS = 380;
/** how far the threads sweep round as they reach out, the way a record turns */
const SWIRL = 0.75;
const TURN = Math.PI * 2;
const GOLDEN = 2.39996;

const r1 = (n: number) => Math.round(n * 10) / 10;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPt = (a: Pt, b: Pt, t: number): Pt => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });

/** A smooth curve through the points (Catmull-Rom, as cubic beziers). */
function smooth(pts: Pt[]) {
  let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const e = pts[Math.min(pts.length - 1, i + 2)];
    const q = [b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, c.x - (e.x - b.x) / 6, c.y - (e.y - b.y) / 6, c.x, c.y];
    d += `C${q.map(r1).join(' ')}`;
  }
  return d;
}

/** The drawing round the node at `o`, at scale s. */
export function willow(o: Pt, s: number, seed: number): { lines: Line[]; spots: TreeSpot[] } {
  const rand = rng(seed);
  const lines: Line[] = [];
  const place = (p: Pt): Pt => ({ x: o.x + p.x * s, y: o.y + p.y * s });

  // Points laid out in a sunflower spiral, so they fill the circle evenly,
  // each joined back to the nearest one closer in.
  type N = { r: number; a: number; up: number; kids: number[]; load: number };
  const ns: N[] = [{ r: 0, a: 0, up: -1, kids: [], load: 0 }];
  for (let i = 1; i <= THREADS; i++) {
    const a = (((i * GOLDEN + (rand() - 0.5) * 0.12) % TURN) + TURN) % TURN;
    ns.push({ r: mix(INNER_R, CANOPY_R, Math.sqrt(i / THREADS)) + (rand() - 0.5) * 3, a, up: 0, kids: [], load: 0 });
  }
  const at = (i: number): Pt => {
    const { r, a } = ns[i];
    const turned = a + SWIRL * (r / CANOPY_R) ** 1.4;
    return { x: Math.cos(turned) * r, y: Math.sin(turned) * r };
  };
  for (let i = 1; i < ns.length; i++) {
    let best = Infinity;
    for (let j = 0; j < i; j++) {
      if (j && ns[j].r > ns[i].r - 5) continue;
      const p = at(i);
      const q = at(j);
      // stepping sideways costs more than stepping inward
      const da = j ? Math.abs(Math.atan2(Math.sin(ns[i].a - ns[j].a), Math.cos(ns[i].a - ns[j].a))) : 0;
      const cost = Math.hypot(p.x - q.x, p.y - q.y) + da * ns[i].r * 0.9;
      if (cost < best) [best, ns[i].up] = [cost, j];
    }
    ns[ns[i].up].kids.push(i);
  }
  // how many threads share each step of the way
  for (let i = ns.length - 1; i > 0; i--) {
    ns[i].load += 1;
    ns[ns[i].up].load += ns[i].load;
  }

  // One thread per run: follow the busiest way out, then start a new thread
  // at every other fork. Thicker where more share the way.
  const moved = new Map<number, Pt>();
  const where = (i: number) => moved.get(i) ?? at(i);
  /** where the main branches end */
  const ends: Pt[] = [];
  function run(from: number, first: number) {
    const ids = [from, first];
    const forks: [number, number][] = [];
    for (let n = first; ns[n].kids.length; ) {
      const [next, ...rest] = [...ns[n].kids].sort((a, b) => ns[b].load - ns[a].load);
      rest.forEach((k) => forks.push([n, k]));
      ids.push(next);
      n = next;
    }
    // relaxed, so it flows rather than zigzags; its forks start where it now runs
    let pts = ids.map(where);
    for (let pass = 0; pass < 3; pass++)
      pts = pts.map((p, k) => (k === 0 || k === pts.length - 1 ? p : mixPt(p, mixPt(pts[k - 1], pts[k + 1], 0.5), 0.5)));
    ids.forEach((id, k) => moved.set(id, pts[k]));
    // leave the parent thread at a glancing angle
    if (ns[from].up > 0) pts[0] = mixPt(pts[0], where(ns[from].up), 0.25);

    const { load } = ns[first];
    const r0 = ns[from].r;
    lines.push({
      d: smooth(pts.map(place)),
      w: Math.min(2, 0.4 + Math.sqrt(load) * 0.26),
      o: Math.min(0.95, 0.5 + load * 0.04),
      delay: Math.round((r0 / CANOPY_R) * 1200),
      dur: Math.round(400 + (ns[ids[ids.length - 1]].r - r0) * 9),
    });
    if (load > 7) ends.push(pts[pts.length - 1]);
    forks.forEach(([n, k]) => run(n, k));
  }
  ns[0].kids.forEach((k) => run(0, k));

  const nearest = (x: number, y: number) =>
    place(ends.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b)));
  return {
    lines,
    spots: [
      { pt: nearest(92, -92), side: 'right', at: 1700 },
      { pt: nearest(-92, -92), side: 'left', at: 1700 },
    ],
  };
}
