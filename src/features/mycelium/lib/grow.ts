// Draws the homepage network at build time, all of it as mycelium: a faint
// web of forking hyphae around and between the four nodes, and, when a node
// opens, a wandering strand out to each of its projects with hair-fine forks.
//
// A fixed seed means the same drawing on every build, so the page ships plain
// SVG paths and no drawing code.

import type { Pillar, PillarKey } from '@shared/content/catalog';
import { placeOnMap } from './usmap';

export type Pt = { x: number; y: number };

export interface Line {
  d: string;
  /** stroke width in viewBox units */
  w: number;
  /** stroke opacity */
  o?: number;
  /** which silo's colour it takes (web only) */
  c?: PillarKey;
  /** when it starts drawing, ms after its node opens */
  delay?: number;
  /** how long it takes to draw, ms */
  dur?: number;
}

export interface Tip {
  x: number;
  y: number;
  lx: number;
  ly: number;
  anchor: 'start' | 'end' | 'middle';
  name: string;
  /** what the label says, when it's shorter than the name (places on the phone map) */
  text?: string;
  /** the project's own website, if it has one and is out: the dot opens it */
  url?: string;
  soon?: boolean;
  delay: number;
}

export interface Node {
  key: PillarKey;
  name: string;
  x: number;
  y: number;
  /** where the node's name sits, relative to its centre */
  labelDy: number;
  /** a drawing behind the colony, shown while it's open: DeCamp's US map
   * (placed by its top-left corner) or Silo Recording's silo (by the node) */
  backdrop?: { id: string; x: number; y: number; s: number };
  lines: Line[];
  tips: Tip[];
}

/** A thread tying two projects in different silos together (catalog
 * `links`). It shows while either silo is open; clicking it goes to the other. */
export interface Bridge {
  a: { node: PillarKey; name: string; x: number; y: number };
  b: { node: PillarKey; name: string; x: number; y: number };
  lines: Line[];
  /** the main thread alone, for the click target */
  hit: string;
}

/** The jukebox (a record), its silo buttons (round the rim, each on the side
 * facing its node; relative to the record, before scaling), and a strand from
 * each button to its node, grown when that silo's music is picked. */
export interface Jukebox {
  x: number;
  y: number;
  s: number;
  buttons: { key: PillarKey; x: number; y: number }[];
  threads: { key: PillarKey; lines: Line[] }[];
}

export interface Network {
  w: number;
  h: number;
  /** radius of the node discs */
  nodeR: number;
  web: Line[];
  nodes: Node[];
  bridges: Bridge[];
  jukebox?: Jukebox;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const P = (p: Pt) => `${r1(p.x)} ${r1(p.y)}`;
const polar = (o: Pt, ang: number, d: number): Pt => ({ x: o.x + Math.cos(ang) * d, y: o.y + Math.sin(ang) * d });

/** Numbers for a path, as short as SVG allows: "0.5" -> ".5", no space before "-". */
const pack = (ns: number[]) =>
  ns
    .map((n) => String(r1(n)).replace(/^(-?)0\./, '$1.'))
    .reduce((out, t) => out + (out && !t.startsWith('-') ? ' ' : '') + t, '');

/** A polyline as one relative lineto run. The steps are taken between the
 * rounded points, so rounding doesn't add up along the line. */
export const poly = (pts: Pt[]) => {
  const q = pts.map((p) => ({ x: r1(p.x), y: r1(p.y) }));
  const steps = q.slice(1).flatMap((p, i) => [p.x - q[i].x, p.y - q[i].y]);
  return `M${pack([q[0].x, q[0].y])}l${pack(steps)}`;
};

export function grow(
  pillars: Pillar[],
  layout: {
    w: number;
    h: number;
    at: Pt[];
    reach: [number, number];
    seed: number;
    charW?: number;
    /** radius of the node discs (they carry the silo marks) */
    nodeR?: number;
    labels?: 'side' | 'stack';
    /** per silo: a drawing (by its id in Mycelium.astro) centred on the node,
     * at scale s. spots: where its projects sit in the drawing, in order
     * (a spot's `drop`: how far below it, in the drawing's units, its name
     * hangs, e.g. clear of the silo it sits in the middle of)
     * (relative to the node, before scaling), e.g. Sandbox's toys. */
    art?: Partial<Record<PillarKey, { id: string; s: number; spots?: (Pt & { drop?: number })[] }>>;
    /** the jukebox (a record): where it sits, its scale, and how far out
     * (before scaling) the silo buttons sit round it */
    jukebox?: { x: number; y: number; s: number; ring: number };
    /** per silo: a US map its places land on, at scale s, placed so the
     * node sits on `center` [lat, lon]. */
    maps?: Partial<Record<PillarKey, { s: number; center: [number, number] }>>;
    /** per silo: its hyphae grow up into a weeping tree (Platforms: a
     * willow), at scale s, its projects at the ends of two limbs */
    tree?: Partial<Record<PillarKey, { s: number }>>;
  },
): Network {
  const rand = rng(layout.seed);
  const { w, h } = layout;
  const at = layout.at;
  const center = { x: w / 2, y: h / 2 };
  const pad = 26;
  const inside = (p: Pt) => p.x >= pad && p.x <= w - pad && p.y >= pad && p.y <= h - pad;
  const clamp = (p: Pt): Pt => ({ x: Math.min(w - pad, Math.max(pad, p.x)), y: Math.min(h - pad, Math.max(pad, p.y)) });
  const charW = layout.charW ?? 9.4;
  const nodeR = layout.nodeR ?? 13;
  // node names sit just outside the disc: below it for top nodes, above for bottom
  const labelDyFor = (o: Pt) => (o.y < center.y ? nodeR + 40 : -(nodeR + 22));
  const stack = layout.labels === 'stack';
  const labelW = (s: string) => s.length * charW + 14;

  // ---------------------------------------------------------------- the web
  // Hyphae: hair-fine threads that wander and keep forking into finer hairs,
  // like mycelium spreading through soil. Each node has a light halo of them
  // in its colour, and two faint threads link the nodes (top pair and bottom
  // pair), each fading from one node's colour to the other's halfway along.
  const web: Line[] = [];

  /** a wandering thread from `o`, heading `ang`, about `len` long */
  function hypha(o: Pt, ang: number, len: number, wd: number, depth: number, c: string, op: number) {
    const pts: Pt[] = [o];
    let p = o;
    let a = ang;
    for (let d = 0; d < len; d += 6) {
      a += (rand() - 0.5) * 0.35;
      p = polar(p, a, 6);
      if (!inside(p)) break;
      pts.push(p);
    }
    if (pts.length < 3) return;
    web.push({ d: poly(pts), w: wd, o: op, c });
    if (depth <= 0) return;
    // forks every so often, off to either side at a sharp angle
    for (let k = 3; k < pts.length - 2; k += 3 + Math.floor(rand() * 4)) {
      if (rand() < 0.55) {
        const prev = pts[k - 1];
        const dir = Math.atan2(pts[k].y - prev.y, pts[k].x - prev.x);
        hypha(pts[k], dir + (rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.4), len * (0.3 + rand() * 0.25), wd * 0.75, depth - 1, c, op * 0.85);
      }
    }
  }

  at.forEach((o, i) => {
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + rand() * 0.7;
      // start at the disc's edge, so the threads aren't hidden under it
      hypha(polar(o, ang, nodeR * 0.9), ang, 80 + rand() * 80, 0.55, 2, pillars[i].key, 0.34);
    }
  });

  // two faint links, gently wavering, coloured half and half
  for (const [i, j] of [
    [0, 1],
    [2, 3],
  ]) {
    const a = at[i];
    const b = at[j];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const pts: Pt[] = [];
    const n = Math.round(len / 8);
    let off = 0;
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      off = off * 0.85 + (rand() - 0.5) * 3;
      const sway = Math.sin(t * Math.PI) * (18 + off * 3);
      pts.push({ x: a.x + (b.x - a.x) * t + nx * sway, y: a.y + (b.y - a.y) * t + ny * sway });
    }
    const mid = Math.floor(pts.length / 2);
    web.push({ d: poly(pts.slice(0, mid + 1)), w: 0.5, o: 0.22, c: pillars[i].key });
    web.push({ d: poly(pts.slice(mid)), w: 0.5, o: 0.22, c: pillars[j].key });
    // a few hairs off the link
    for (let k = 4; k < pts.length - 4; k += 9 + Math.floor(rand() * 8)) {
      const dir = Math.atan2(pts[k + 1].y - pts[k].y, pts[k + 1].x - pts[k].x);
      hypha(pts[k], dir + (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.4), 18 + rand() * 22, 0.4, 1, pillars[k < mid ? i : j].key, 0.2);
    }
  }

  // ---------------------------------------------------------------- strands
  // A colony's threads look like the web: each project is reached by a hypha
  // that wanders toward it, and hair-fine forks branch off it as it goes.
  // Their own random stream, so the web stays as it was.
  const mrand = rng(layout.seed + 101);
  const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

  /** A line along `pts`, solid, or perforated (dashes of 5, gaps of 4, each
   * its own subpath, so the draw-in still runs along it end to end). */
  function trace(pts: Pt[], soon: boolean) {
    if (!soon) return poly(pts);
    let d = '';
    let pos = 0;
    let run: Pt[] = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const p = pts[k];
      const q = pts[k + 1];
      const seg = Math.hypot(q.x - p.x, q.y - p.y);
      let u = 0;
      while (u < seg) {
        const phase = pos % 9;
        const on = phase < 5;
        const step = Math.min(seg - u, on ? 5 - phase : 9 - phase);
        const at = (v: number) => ({ x: p.x + ((q.x - p.x) * v) / seg, y: p.y + ((q.y - p.y) * v) / seg });
        if (on) {
          if (!run.length) run.push(at(u));
          run.push(at(u + step));
          if (phase + step >= 5 - 1e-6) {
            d += poly(run);
            run = [];
          }
        }
        u += step;
        pos += step;
      }
    }
    if (run.length > 1) d += poly(run);
    return d;
  }

  /** A fine fork: wanders off at `ang` and may fork again. */
  function fork(out: Line[], from: Pt, ang: number, len: number, wd: number, op: number, depth: number, soon: boolean, delay: number) {
    const pts: Pt[] = [from];
    let p = from;
    let a = ang;
    for (let d = 0; d < len; d += 5) {
      a += (mrand() - 0.5) * 0.35;
      p = polar(p, a, 5);
      pts.push(p);
    }
    if (pts.length < 3) return;
    const dur = 250 + len * 7;
    out.push({ d: trace(pts, soon), w: wd, o: op, delay, dur });
    if (depth <= 0) return;
    for (let k = 2; k < pts.length - 1; k += 2 + Math.floor(mrand() * 3)) {
      if (mrand() < 0.5) {
        const dir = Math.atan2(pts[k].y - pts[k - 1].y, pts[k].x - pts[k - 1].x);
        const side = (mrand() < 0.5 ? -1 : 1) * (0.45 + mrand() * 0.4);
        fork(out, pts[k], dir + side, len * (0.35 + mrand() * 0.25), wd * 0.75, op * 0.85, depth - 1, soon, delay + (k / pts.length) * dur);
      }
    }
  }

  /** The strand from `a` to a project at `b`: a wandering walk of short
   * steps that steers in toward it, forking as it goes. A few walks are tried
   * and the one that keeps clearest of `avoid` (other dots, names) is kept.
   * Perforated for a project still to come. Returns how long it takes. */
  function strand(out: Line[], a: Pt, b: Pt, soon: boolean, delay: number, avoid: Pt[], hairs = 1) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(6, Math.round(len / 5));
    const walk = () => {
      let p = a;
      let g = Math.atan2(b.y - a.y, b.x - a.x) + (mrand() - 0.5) * 0.9;
      const pts: Pt[] = [a];
      for (let k = 1; k <= n; k++) {
        const want = Math.atan2(b.y - p.y, b.x - p.x);
        g += wrap(want - g) * (0.08 + 0.5 * (k / n) ** 2) + (mrand() - 0.5) * 0.6;
        p = polar(p, g, len / n);
        pts.push(p);
      }
      // land exactly on the project: spread the miss along the walk
      const ex = b.x - p.x;
      const ey = b.y - p.y;
      return pts.map((q, k) => ({ x: q.x + (ex * k) / n, y: q.y + (ey * k) / n }));
    };
    const clearance = (pts: Pt[]) => {
      let worst = Infinity;
      for (const p of pts) {
        if (Math.hypot(p.x - a.x, p.y - a.y) < 14 || Math.hypot(p.x - b.x, p.y - b.y) < 14) continue;
        for (const q of avoid) worst = Math.min(worst, Math.hypot(p.x - q.x, p.y - q.y));
      }
      return worst;
    };
    let pts = walk();
    let best = clearance(pts);
    for (let t = 0; t < 7; t++) {
      const c = walk();
      const cl = clearance(c);
      if (cl > best) [pts, best] = [c, cl];
    }
    const dur = 500 + len * 2;
    out.push({ d: trace(pts, soon), w: 1.2, o: soon ? 0.85 : 0.95, delay, dur });

    // hair-fine forks off the strand, kept short so they don't reach the names
    const reach = Math.min(40, Math.max(12, len * 0.22));
    for (let k = 3; k < pts.length - 3; k += 3 + Math.floor(mrand() * 4)) {
      if (mrand() < 0.55) {
        const dir = Math.atan2(pts[k + 1].y - pts[k].y, pts[k + 1].x - pts[k].x);
        const side = (mrand() < 0.5 ? -1 : 1) * (0.45 + mrand() * 0.4);
        fork(out, pts[k], dir + side, reach * (0.5 + mrand() * 0.5), 0.6, 0.6, hairs, soon, delay + (k / pts.length) * dur);
      }
    }
    return dur;
  }

  // ---------------------------------------------------------------- the willow
  // A colony that grows as a tree (Platforms): its hyphae rise from the node
  // as a trunk, split into limbs that fan up and out, split again and again
  // into finer threads, and the finest fall back down, weeping. The same
  // wandering steps, forks and draw-in as every other strand; nothing is
  // drawn but mycelium. Its own random stream, so nothing else changes.
  function willow(out: Line[], o: Pt, s: number, start: number) {
    const tr = rng(layout.seed + 303);
    const LIMBS = 6;
    /** where each limb ends and when it gets there: projects sit here */
    const ends: { pt: Pt; at: number }[] = [];

    /** a thread from `from` heading `ang`; `droop` pulls it down as it goes */
    function walk(from: Pt, ang: number, len: number, wobble: number, droop: number) {
      const pts: Pt[] = [from];
      let p = from;
      let a = ang;
      for (let d = 0; d < len; d += 5) {
        a += (tr() - 0.5) * wobble;
        a += wrap(Math.PI / 2 - a) * droop * (d / len);
        p = polar(p, a, 5);
        pts.push(p);
      }
      const last = pts.length > 1 ? Math.atan2(p.y - pts[pts.length - 2].y, p.x - pts[pts.length - 2].x) : ang;
      return { pts, end: p, ang: last };
    }

    // depth 3: limbs, 2: branches, 1: twigs, 0: the hanging strands
    const WIDTH = [0.5, 0.75, 1.05, 1.5];
    const OPAC = [0.55, 0.7, 0.85, 0.95];
    const DROOP = [0.36, 0.08, 0.04, 0.015];
    function branch(from: Pt, ang: number, len: number, depth: number, delay: number, limb: number) {
      const { pts, end, ang: a } = walk(from, ang, len, depth ? 0.26 : 0.2, DROOP[depth]);
      const dur = 220 + len * 5;
      out.push({ d: poly(pts), w: WIDTH[depth], o: OPAC[depth], delay, dur });
      if (depth === 3) ends[limb] = { pt: end, at: delay + dur };
      // hair-fine forks off the thicker threads, like every strand
      if (depth >= 2 || (depth === 1 && tr() < 0.5)) {
        for (let k = 4; k < pts.length - 2; k += 4 + Math.floor(tr() * 4)) {
          if (tr() < 0.5) continue;
          const dir = Math.atan2(pts[k].y - pts[k - 1].y, pts[k].x - pts[k - 1].x);
          const side = (tr() < 0.5 ? -1 : 1) * (0.5 + tr() * 0.4);
          const hair = walk(pts[k], dir + side, (8 + tr() * 10) * s, 0.3, 0.2);
          out.push({ d: poly(hair.pts), w: 0.45, o: 0.5, delay: delay + (k / pts.length) * dur, dur: 300 });
        }
      }
      if (depth === 0) return;
      // not every twig weeps, and those that do let down one or two strands
      const kids = depth === 3 ? 2 + Math.floor(tr() * 2) : depth === 1 ? Math.floor(tr() * 2.6) : tr() < 0.4 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const spread = (k - (kids - 1) / 2) * (0.35 + tr() * 0.4) + (tr() - 0.5) * 0.3;
        // the hanging strands are long: a willow's curtain
        const next = depth === 1 ? len * (0.9 + tr() * 2) : len * (0.55 + tr() * 0.35);
        branch(end, a + spread, next, depth - 1, delay + dur, limb);
      }
    }

    // the trunk: straight up out of the node, a little lean, thickest of all
    const tLen = (52 + tr() * 14) * s;
    const trunk = walk(polar(o, -Math.PI / 2, nodeR * 0.55), -Math.PI / 2 + (tr() - 0.5) * 0.25, tLen, 0.14, 0);
    const tDur = 250 + tLen * 5;
    out.push({ d: poly(trunk.pts), w: 2.1, o: 0.95, delay: start, dur: tDur });
    // the limbs fan from straight-ish up to well out to each side
    for (let l = 0; l < LIMBS; l++) {
      const t = l / (LIMBS - 1) - 0.5;
      const ang = -Math.PI / 2 + t * 2.2 + (tr() - 0.5) * 0.45;
      const len = (50 - Math.abs(t) * 18 + tr() * 32) * s;
      branch(trunk.end, ang, len, 3, start + tDur * 0.9, l);
    }
    return ends;
  }

  // ---------------------------------------------------------------- the nodes
  const nodes: Node[] = pillars.map((p, i) => {
    const o = at[i];
    const out = Math.atan2(o.y - center.y, o.x - center.x);
    const lines: Line[] = [];
    const tips: Tip[] = [];
    const threads: { pt: Pt; soon: boolean; name: string; via?: string }[] = [];
    const n = p.items.length;
    const spread = Math.min(2.4, 0.72 * n);
    const DRAW = 900;

    // A node with a backdrop (a map, a drawing) draws it first; roots grow after.
    const box = layout.maps?.[p.key];
    const art = layout.art?.[p.key];
    const lag = box || art ? 350 : 0;
    // the map moves so its centre (DeCamp: Chicago) lands on the node
    const home = box ? placeOnMap(box.center) : { x: 0, y: 0 };
    const onMap = (m: Pt) => ({ x: o.x + (m.x - home.x) * box!.s, y: o.y + (m.y - home.y) * box!.s });

    // a tree (Platforms' willow) grows first; its projects sit at the ends of
    // limbs, one either side of the trunk
    const tree = layout.tree?.[p.key];
    const limbEnds = tree ? willow(lines, o, tree.s, 0) : [];
    const limbFor = [1, 4, 0, 5, 2, 3];

    // where each project sits: on the map at its real spot, on its spot in
    // the drawing (a toy in the sandbox), at a limb's end, or fanned outward
    const tipPts = p.items.map((it, k) => {
      const limb = limbEnds[limbFor[k]];
      if (limb) {
        const pt = limb.pt;
        const right = !stack && pt.x > o.x;
        return { it, ang: Math.atan2(pt.y - o.y, pt.x - o.x), pt, right, left: !stack && !right, above: stack ? true : undefined, drop: 0 };
      }
      const spot = art?.spots?.[k];
      if (spot) {
        const pt = { x: o.x + spot.x * art!.s, y: o.y + spot.y * art!.s };
        const under = art!.id === 'sandbox-art' || art!.id === 'silo-art';
        return {
          it,
          ang: Math.atan2(pt.y - o.y, pt.x - o.x),
          pt,
          // in the sandbox and under the silos the name goes below its dot
          right: !stack && !under && spot.x > 0,
          left: !stack && !under && spot.x < 0,
          above: stack || under ? false : undefined,
          drop: (spot.drop ?? 0) * art!.s,
        };
      }
      if (box && it.at) {
        const m = placeOnMap(it.at);
        const pt = onMap(m);
        const side = it.labelSide ?? 'right';
        const sideOk = !stack && (side === 'left' || side === 'right');
        return {
          it,
          ang: Math.atan2(pt.y - o.y, pt.x - o.x),
          pt,
          right: sideOk && side === 'right',
          left: sideOk && side === 'left',
          above: stack ? it.labelSideTall !== 'below' : side === 'above',
          drop: 0,
        };
      }
      const t = n === 1 ? 0 : k / (n - 1) - 0.5;
      const ang = out + t * spread + (rand() - 0.5) * 0.12;
      const dist = layout.reach[0] + rand() * (layout.reach[1] - layout.reach[0]);
      const cos = Math.cos(ang);
      const right = !stack && cos > 0.35;
      const left = !stack && cos < -0.35;
      const lw = labelW(it.name);
      const raw = clamp(polar(o, ang, dist));
      const x = right ? Math.min(raw.x, w - 8 - lw) : left ? Math.max(raw.x, 8 + lw) : Math.min(w - lw / 2, Math.max(lw / 2, raw.x));
      return { it, ang, pt: { x, y: raw.y }, right, left, above: undefined as boolean | undefined, drop: 0 };
    });

    // Every project gets a strand, drawn once the labels are placed so it can
    // steer round them; a place can grow on from another place (`via`).
    tipPts.forEach(({ pt, it }, k) => {
      if (!limbEnds[limbFor[k]]) threads.push({ pt, soon: !!it.soon, name: it.name, via: it.via });
    });

    tipPts.forEach(({ it, ang, pt, right, left, above, drop }, k) => {
      const up = above ?? Math.sin(ang) <= 0;
      // the phone map is small: places drop their state there ("Kalamazoo")
      const text = stack && box && it.at ? it.name.split(',')[0] : it.name;
      // a centred label that would run off the drawing slides back in
      const half = labelW(text) / 2;
      const nudge = stack ? (it.labelNudgeTall ?? 0) : 0;
      const slide = right || left ? 0 : Math.min(w - 4 - half - pt.x, Math.max(4 + half - pt.x - nudge, nudge));
      tips.push({
        x: r1(pt.x),
        y: r1(pt.y),
        lx: right ? 12 : left ? -12 : r1(slide),
        ly: right || left ? 5 : up ? (stack ? -16 : -14) : (stack ? 32 : 24) + (drop ?? 0),
        anchor: right ? 'start' : left ? 'end' : 'middle',
        name: it.name,
        text: text === it.name ? undefined : text,
        url: !it.soon && it.url?.startsWith('http') ? it.url : undefined,
        soon: it.soon,
        delay: limbEnds[limbFor[k]] ? limbEnds[limbFor[k]].at - 150 : lag + DRAW - 100 + k * 80,
      });
    });

    // stacked labels can collide; flip a clashing one to the other side of its dot
    if (stack) {
      const box = (t: Tip) => {
        const lw = labelW(t.text ?? t.name);
        return { l: t.x - lw / 2, r: t.x + lw / 2, t: t.y + t.ly - 20, b: t.y + t.ly + 6 };
      };
      const clash = (a: Tip, b: Tip) => {
        const q1 = box(a);
        const q2 = box(b);
        return q1.l < q2.r && q2.l < q1.r && q1.t < q2.b && q2.t < q1.b;
      };
      // the node's own name is bigger type (about 1.3x), centred on the node
      const nw = labelW(p.name) * 1.3;
      const ny = o.y + labelDyFor(o);
      const nodeBox = { l: o.x - nw / 2, r: o.x + nw / 2, t: ny - 26, b: ny + 8 };
      const hitsNode = (a: Tip) => {
        const q = box(a);
        return q.l < nodeBox.r && nodeBox.l < q.r && q.t < nodeBox.b && nodeBox.t < q.b;
      };
      tips.forEach((t, k) => {
        if (hitsNode(t) || tips.slice(0, k).some((u) => clash(t, u))) t.ly = t.ly > 0 ? -16 : 32;
      });
    }

    // Each strand steers clear of every dot but its own, and every name.
    const nameAt = (t: Tip) => {
      const lw = labelW(t.text ?? t.name);
      const l = t.anchor === 'start' ? t.x + t.lx : t.anchor === 'end' ? t.x + t.lx - lw : t.x + t.lx - lw / 2;
      const y = t.y + t.ly - 6;
      return [0.1, 0.5, 0.9].map((f) => ({ x: l + lw * f, y }));
    };
    // Strands from the node first, then the ones that grow on from a place,
    // each starting once the thread it grows out of has arrived.
    const reached = new Map<string, { pt: Pt; at: number }>();
    [...threads.filter((t) => !t.via), ...threads.filter((t) => t.via)].forEach(({ pt, soon, name, via }) => {
      const from = via ? reached.get(via) : undefined;
      const a = from?.pt ?? o;
      const delay = from ? from.at : lag + reached.size * 80;
      const own = (t: Tip) => t.name === name || (from && t.name === via);
      const avoid = tips.flatMap((t) => [...(own(t) ? [] : [{ x: t.x, y: t.y }]), ...nameAt(t)]);
      const at = delay + strand(lines, a, pt, soon, delay, avoid, art?.spots ? 0 : 1);
      reached.set(name, { pt, at });
      const tip = tips.find((t) => t.name === name);
      if (tip) tip.delay = at - 150;
    });

    return {
      key: p.key,
      name: p.name,
      x: o.x,
      y: o.y,
      labelDy: labelDyFor(o),
      backdrop: box
        ? { id: 'usmap', x: r1(o.x - home.x * box.s), y: r1(o.y - home.y * box.s), s: box.s }
        : art ? { id: art.id, x: o.x, y: o.y, s: art.s } : undefined,
      lines,
      tips,
    };
  });

  // ---------------------------------------------------------------- bridges
  // Projects tied across silos get one long strand between their dots,
  // steering round the nodes and every other dot on the way.
  const bridges: Bridge[] = [];
  const tipAt = (name: string) => {
    for (const nd of nodes) {
      const t = nd.tips.find((t) => t.name === name);
      if (t) return { node: nd.key, name, x: t.x, y: t.y };
    }
  };
  pillars.forEach((p) =>
    p.items.forEach((it) =>
      it.links?.forEach((other) => {
        const a = tipAt(it.name);
        const b = tipAt(other);
        if (!a || !b || a.node === b.node) return;
        const avoid = [...nodes.map((n) => ({ x: n.x, y: n.y })), ...nodes.flatMap((n) => n.tips.map((t) => ({ x: t.x, y: t.y })))];
        const lines: Line[] = [];
        strand(lines, a, b, false, 0, avoid, 1);
        // a little quieter than a silo's own strands
        lines.forEach((l) => (l.o = (l.o ?? 1) * 0.8));
        bridges.push({ a, b, lines, hit: lines[0].d });
      }),
    ),
  );

  // ---------------------------------------------------------------- jukebox
  let jukebox: Jukebox | undefined;
  if (layout.jukebox) {
    const jb = layout.jukebox;
    // each button faces its node; buttons that would crowd are eased apart
    const angs = nodes.map((nd) => Math.atan2(nd.y - jb.y, nd.x - jb.x));
    const MIN = 0.85;
    for (let pass = 0; pass < 40; pass++) {
      for (let a = 0; a < angs.length; a++)
        for (let b = a + 1; b < angs.length; b++) {
          const d = wrap(angs[b] - angs[a]);
          if (Math.abs(d) < MIN) {
            const push = (MIN - Math.abs(d)) / 2 + 0.01;
            angs[a] -= Math.sign(d || 1) * push;
            angs[b] += Math.sign(d || 1) * push;
          }
        }
    }
    const buttons = nodes.map((nd, k) => ({ key: nd.key, x: r1(Math.cos(angs[k]) * jb.ring), y: r1(Math.sin(angs[k]) * jb.ring) }));
    jukebox = {
      x: jb.x,
      y: jb.y,
      s: jb.s,
      buttons,
      threads: nodes.map((nd, k) => {
        const lines: Line[] = [];
        const from = { x: jb.x + buttons[k].x * jb.s, y: jb.y + buttons[k].y * jb.s };
        const avoid = nodes.filter((m) => m !== nd).map((m) => ({ x: m.x, y: m.y }));
        avoid.push({ x: jb.x, y: jb.y });
        strand(lines, from, { x: nd.x, y: nd.y }, false, 0, avoid, 1);
        return { key: nd.key, lines };
      }),
    };
  }

  return { w, h, nodeR, web, nodes, bridges, jukebox };
}
