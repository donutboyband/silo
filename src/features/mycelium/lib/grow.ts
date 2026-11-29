// Draws the homepage network at build time, as roots: each node
// grows a thick limb out to every project, forking finer toward the tips, over
// fine grey rootlets that tie the four nodes together.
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
  /** stroke opacity (web only) */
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

export interface Network {
  w: number;
  h: number;
  /** radius of the node discs */
  nodeR: number;
  web: Line[];
  nodes: Node[];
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
const curve = (a: Pt, c1: Pt, c2: Pt, b: Pt) => `M${P(a)} C${P(c1)} ${P(c2)} ${P(b)}`;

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

/** A point on a cubic curve, for forking side branches off it. */
function onCurve(a: Pt, c1: Pt, c2: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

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
     * (relative to the node, before scaling), e.g. Sandbox's toys. */
    art?: Partial<Record<PillarKey, { id: string; s: number; spots?: Pt[] }>>;
    /** per silo: a US map box (top-left corner and scale) its places land on */
    maps?: Partial<Record<PillarKey, { x: number; y: number; s: number }>>;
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

  // ------------------------------------------------------- threads on a map
  // Their own random stream, so the other silos' roots stay as they were.
  const mrand = rng(layout.seed + 101);

  /** A hypha from a node to a place on its map. A place still to come gets a
   * perforated thread: short dashes, each its own subpath, so the draw-in
   * (pathLength 1) still runs along it end to end. */
  function mapThread(a: Pt, b: Pt, soon: boolean, delay: number, out: Line[], avoid: Pt[]) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    // bow to whichever side keeps it clear of the other places and their names
    const size = 8 + len * 0.09 + mrand() * 6;
    const clearance = (sign: number) => {
      let worst = Infinity;
      for (let t = 0.1; t < 0.95; t += 0.05) {
        const sway = Math.sin(t * Math.PI) * size * sign;
        const p = { x: a.x + (b.x - a.x) * t + nx * sway, y: a.y + (b.y - a.y) * t + ny * sway };
        for (const q of avoid) worst = Math.min(worst, Math.hypot(p.x - q.x, p.y - q.y));
      }
      return worst;
    };
    const bend = clearance(1) >= clearance(-1) ? size : -size;
    const pts: Pt[] = [];
    const n = Math.max(4, Math.round(len / 5));
    let off = 0;
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      off = off * 0.8 + (mrand() - 0.5) * 2.2;
      // pinned at both ends, wandering in between
      const sway = Math.sin(t * Math.PI) * (bend + off * 2.5);
      pts.push({ x: a.x + (b.x - a.x) * t + nx * sway, y: a.y + (b.y - a.y) * t + ny * sway });
    }
    const dur = 600 + len * 1.6;

    if (soon) {
      // dashes of 5 with gaps of 4, measured along the thread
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
          const from = { x: p.x + ((q.x - p.x) * u) / seg, y: p.y + ((q.y - p.y) * u) / seg };
          const to = { x: p.x + ((q.x - p.x) * (u + step)) / seg, y: p.y + ((q.y - p.y) * (u + step)) / seg };
          if (on) {
            if (!run.length) run.push(from);
            run.push(to);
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
      out.push({ d, w: 1.4, delay, dur });
      return;
    }

    out.push({ d: poly(pts), w: 1.8, delay, dur });
    // a few fine hairs off the thread, forking once
    const hair = (from: Pt, ang: number, l: number, wd: number, depth: number, at: number) => {
      const h: Pt[] = [from];
      let p = from;
      let g = ang;
      for (let s = 0; s < l; s += 4) {
        g += (mrand() - 0.5) * 0.4;
        p = polar(p, g, 4);
        h.push(p);
      }
      out.push({ d: poly(h), w: wd, delay: at, dur: 300 + l * 6 });
      if (depth > 0 && h.length > 4) {
        const k = 2 + Math.floor(mrand() * (h.length - 3));
        hair(h[k], g + (mrand() < 0.5 ? -1 : 1) * (0.5 + mrand() * 0.4), l * 0.5, wd * 0.7, depth - 1, at + 120);
      }
    };
    for (let k = 4; k < pts.length - 3; k += 5 + Math.floor(mrand() * 5)) {
      const dir = Math.atan2(pts[k + 1].y - pts[k].y, pts[k + 1].x - pts[k].x);
      hair(pts[k], dir + (mrand() < 0.5 ? -1 : 1) * (0.5 + mrand() * 0.5), 10 + mrand() * 14, 0.7, 1, delay + (k / pts.length) * dur);
    }
  }

  // ---------------------------------------------------------------- the nodes
  const nodes: Node[] = pillars.map((p, i) => {
    const o = at[i];
    const out = Math.atan2(o.y - center.y, o.x - center.x);
    const lines: Line[] = [];
    const tips: Tip[] = [];
    // map threads wait until the labels are placed, so they can steer round them
    const threads: { pt: Pt; soon: boolean; delay: number }[] = [];
    const n = p.items.length;
    const spread = Math.min(2.4, 0.72 * n);
    const DRAW = 900;

    // A node with a backdrop (a map, a drawing) draws it first; roots grow after.
    const box = layout.maps?.[p.key];
    const art = layout.art?.[p.key];
    const lag = box || art ? 350 : 0;

    // where each project sits: on the map at its real spot, on its spot in
    // the drawing (a toy in the sandbox), or fanned outward
    const tipPts = p.items.map((it, k) => {
      const spot = art?.spots?.[k];
      if (spot) {
        const pt = { x: o.x + spot.x * art!.s, y: o.y + spot.y * art!.s };
        return {
          it,
          ang: Math.atan2(pt.y - o.y, pt.x - o.x),
          pt,
          right: !stack && spot.x > 0,
          left: !stack && spot.x < 0,
          above: stack ? false : undefined,
        };
      }
      if (box && it.at) {
        const m = placeOnMap(it.at);
        const pt = { x: box.x + m.x * box.s, y: box.y + m.y * box.s };
        const side = it.labelSide ?? 'right';
        const sideOk = !stack && (side === 'left' || side === 'right');
        return {
          it,
          ang: Math.atan2(pt.y - o.y, pt.x - o.x),
          pt,
          right: sideOk && side === 'right',
          left: sideOk && side === 'left',
          above: stack ? it.labelSideTall !== 'below' : side === 'above',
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
      return { it, ang, pt: { x, y: raw.y }, right, left, above: undefined as boolean | undefined };
    });

    {
      // roots: a thick limb to each project, forking finer as it goes
      const limb = (a: Pt, b: Pt, wd: number, delay: number, depth: number) => {
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const c1 = polar(a, ang + (rand() - 0.5) * 0.5, d * 0.35);
        const c2 = polar(a, ang + (rand() - 0.5) * 0.3, d * 0.7);
        lines.push({ d: curve(a, c1, c2, b), w: wd, delay, dur: 420 + depth * 120 });
        if (depth <= 0) return;
        const forks = 2 + Math.floor(rand() * 2);
        for (let k = 0; k < forks; k++) {
          const t = 0.3 + rand() * 0.55;
          const from = onCurve(a, c1, c2, b, t);
          const fa = ang + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.55);
          const end = polar(from, fa, d * (0.25 + rand() * 0.25));
          if (inside(end)) limb(from, end, wd * 0.55, delay + t * (420 + depth * 120), depth - 1);
        }
      };
      // Places on a map get one hypha each, wandering like the web: solid with
      // a few fine hairs where we've been, perforated where we're going next.
      // Toys in a drawing get one gentle unforked root.
      tipPts.forEach(({ pt, it }, k) =>
        box
          ? threads.push({ pt, soon: !!it.soon, delay: lag + k * 80 })
          : art?.spots?.[k]
            ? limb(o, pt, 2.4, lag + k * 80, 0)
            : limb(o, pt, 3.2, lag + k * 80, 2),
      );
    }

    tipPts.forEach(({ it, ang, pt, right, left, above }, k) => {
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
        ly: right || left ? 5 : up ? (stack ? -16 : -14) : stack ? 32 : 24,
        anchor: right ? 'start' : left ? 'end' : 'middle',
        name: it.name,
        text: text === it.name ? undefined : text,
        soon: it.soon,
        delay: lag + DRAW - 100 + k * 80,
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

    // Each map thread steers clear of every dot but its own, and every name.
    const nameAt = (t: Tip) => {
      const lw = labelW(t.text ?? t.name);
      const l = t.anchor === 'start' ? t.x + t.lx : t.anchor === 'end' ? t.x + t.lx - lw : t.x + t.lx - lw / 2;
      const y = t.y + t.ly - 6;
      return [0.1, 0.5, 0.9].map((f) => ({ x: l + lw * f, y }));
    };
    threads.forEach(({ pt, soon, delay }) => {
      const avoid = tips.flatMap((t) => [...(t.x === r1(pt.x) && t.y === r1(pt.y) ? [] : [{ x: t.x, y: t.y }]), ...nameAt(t)]);
      mapThread(o, pt, soon, delay, lines, avoid);
    });

    return {
      key: p.key,
      name: p.name,
      x: o.x,
      y: o.y,
      labelDy: labelDyFor(o),
      backdrop: box ? { id: 'usmap', ...box } : art ? { id: art.id, x: o.x, y: o.y, s: art.s } : undefined,
      lines,
      tips,
    };
  });

  return { w, h, nodeR, web, nodes };
}
