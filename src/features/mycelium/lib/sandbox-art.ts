// A lo-fi sandbox, drawn at build time as wobbly hand-drawn lines: a wooden
// frame of boards seen a little from above, with sand and raked ripples, and
// one small toy per Sandbox project (Linernotes is a record sliding out of its
// sleeve, Maison a little house that plays music). Each project's dot sits at
// its toy's base, with its name under it. There's room for eight toys in
// three rows round Sandbox's node in the middle of the sand. Drawn around
// (0, 0); about 520 x 320 units, deep rather than wide so it fills the space
// beside the open page.
import type { Item } from '@shared/content/catalog';
import { poly, type Pt } from './grow';
import { sketcher, type Art } from './sketch';

// the frame: a trapezoid, narrower at the back (top) than the front
const BACK = -184;
const FRONT = 136;
const BACK_W = 196; // half widths
const FRONT_W = 232;
const PLANK = 15; // how wide the boards look from above
const DEPTH = 20; // how much of the front boards' face shows
const CLEAR = 46; // keep the middle this clear (the node's disc)

/** Where the projects' toys stand, in order: their dot goes at the toy's
 * base and their name under it. Three rows of three round the node in the
 * middle: either side of it first, then the front row, then the back. */
export const sandboxSlots: Pt[] = [
  { x: -122, y: 0 },
  { x: 122, y: 0 },
  { x: 0, y: 92 },
  { x: -122, y: 92 },
  { x: 122, y: 92 },
  { x: 0, y: -112 },
  { x: -118, y: -112 },
  { x: 118, y: -112 },
];
const TOY_K = 1.4; // the toys are drawn at this size
const TOY_W = 22 * TOY_K; // half the width a toy takes
const TOY_H = 34 * TOY_K; // how tall it stands above its dot

/** A point in the frame: u from -1 (left) to 1 (right), v from 0 (back) to 1 (front). */
const at = (u: number, v: number, inset = 0): Pt => {
  const y = BACK + inset + (FRONT - BACK - 2 * inset) * v;
  const half = BACK_W + (FRONT_W - BACK_W) * ((y - BACK) / (FRONT - BACK)) - inset * 1.1;
  return { x: u * half, y };
};
const mid = (a: Pt, b: Pt, t = 0.5): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const r1 = (n: number) => Math.round(n * 10) / 10;
const dot = (p: Pt) => `M${r1(p.x)} ${r1(p.y)}h0`;

/** items: Sandbox's projects, in the order their slots are used. */
export function sandboxArt(items: Item[], seed = 5): Art {
  const { rand, sketch, arc } = sketcher(seed);
  const outline: string[] = [];
  const detail: string[] = [];
  const dots: string[] = [];
  // the toys are small, so they're drawn with a steadier hand than the frame,
  // and scaled by TOY_K about the dot they stand on
  let base: Pt = { x: 0, y: 0 };
  const neat = (pts: Pt[]) =>
    sketch(pts.map((p) => ({ x: base.x + (p.x - base.x) * TOY_K, y: base.y + (p.y - base.y) * TOY_K })), 0.15, 4);
  const box = (l: number, t: number, r: number, b: number): Pt[] => [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b },
    { x: l, y: t },
  ];

  // ---------------------------------------------------------------- frame
  const outer = [at(-1, 0), at(1, 0), at(1, 1), at(-1, 1)];
  const inner = [at(-1, 0, PLANK), at(1, 0, PLANK), at(1, 1, PLANK), at(-1, 1, PLANK)];
  const down = (p: Pt): Pt => ({ x: p.x, y: p.y + DEPTH });

  outline.push(
    sketch([...outer, outer[0]], 1, 8),
    sketch([...inner, inner[0]], 0.9, 8),
    // the front boards' face, the sides dropping to it
    sketch([outer[3], down(outer[3]), down(outer[2]), outer[2]], 1, 8),
  );
  // square corner blocks, a nail in each
  outer.forEach((p, i) => {
    const c = mid(p, inner[i], 0.5);
    const s = PLANK * 0.6;
    outline.push(sketch(box(c.x - s, c.y - s * 0.7, c.x + s, c.y + s * 0.7), 0.35, 5));
    dots.push(dot(c));
  });
  // a seam down each side's boards, and a little grain
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ]) {
    const seamA = mid(outer[a], inner[a]);
    const seamB = mid(outer[b], inner[b]);
    detail.push(sketch([mid(seamA, seamB, 0.06), mid(seamA, seamB, 0.94)], 0.6, 12));
    for (const t of [0.2, 0.62]) {
      const g0 = mid(mid(outer[a], outer[b], t), mid(inner[a], inner[b], t), 0.25);
      const g1 = mid(mid(outer[a], outer[b], t + 0.1), mid(inner[a], inner[b], t + 0.1), 0.25);
      detail.push(sketch([g0, g1], 0.4, 8));
    }
  }
  // the front face: board joints, nails, and shading
  for (const u of [-0.5, 0, 0.5]) {
    const top = at(u, 1);
    detail.push(sketch([top, down(top)], 0.4, 8));
    dots.push(dot({ x: top.x - 5, y: top.y + DEPTH / 2 }), dot({ x: top.x + 5, y: top.y + DEPTH / 2 }));
  }
  for (let x = outer[3].x + 8; x < outer[2].x - 4; x += 11) {
    detail.push(sketch([{ x, y: FRONT + DEPTH - 2 }, { x: x + 7, y: FRONT + 3 }], 0.4, 20));
  }
  // the ground it sits on, with a little grass at each end
  const ground = FRONT + DEPTH + 1;
  outline.push(sketch([{ x: -FRONT_W - 24, y: ground }, { x: FRONT_W + 28, y: ground + 1 }], 1, 9));
  for (const x of [-FRONT_W - 16, -FRONT_W - 8, FRONT_W + 10, FRONT_W + 20]) {
    detail.push(sketch([{ x: x - 4, y: ground - 7 }, { x, y: ground }, { x: x + 3, y: ground - 9 }], 0.4, 10));
  }

  // ---------------------------------------------------------------- toys
  // Each stands on its dot (x, y), about TOY_W either side and TOY_H tall.

  // Linernotes: a record sleeve, face on, with the record sliding out of its
  // right side, and the notes written on the sleeve.
  const record = ({ x, y }: Pt) => {
    const S = 26; // the sleeve is square
    const l = x - 19;
    const r = l + S;
    const b = y - 3;
    const t = b - S;
    const disc = { x: r, y: (t + b) / 2 };
    const R = S / 2 - 1;
    outline.push(
      // the part of the record out of the sleeve: half a disc
      neat(arc(disc.x, disc.y, R, R, -Math.PI / 2, Math.PI / 2, 14)),
      neat(box(l, t, r, b)),
    );
    detail.push(
      // grooves, and the record's label
      neat(arc(disc.x, disc.y, R - 3.5, R - 3.5, -Math.PI * 0.42, Math.PI * 0.42, 10)),
      neat(arc(disc.x, disc.y, R - 6.5, R - 6.5, -Math.PI * 0.4, Math.PI * 0.4, 8)),
      neat(arc(disc.x, disc.y, 3.2, 3.2, -Math.PI / 2, Math.PI / 2, 6)),
      // the notes: a heading, then lines of small print
      neat([{ x: l + 4, y: t + 6 }, { x: l + 15, y: t + 6 }]),
      ...[12, 16, 20].map((dy, i) => neat([{ x: l + 4, y: t + dy }, { x: r - 4 - (i % 2) * 5, y: t + dy }])),
    );
  };

  // Maison: a little house that plays music: a pitched roof, a door, a
  // round window like a speaker, and notes rising from the chimney.
  const house = ({ x, y }: Pt) => {
    const w = 14; // half width of the walls
    const b = y - 3;
    const eave = b - 17;
    const peak = eave - 13;
    outline.push(
      neat([{ x: x - w, y: eave }, { x: x - w, y: b }, { x: x + w, y: b }, { x: x + w, y: eave }]),
      neat([{ x: x - w - 4, y: eave + 1 }, { x, y: peak }, { x: x + w + 4, y: eave + 1 }]),
      // chimney, on the roof's right slope
      neat([{ x: x + 6, y: peak + 6 }, { x: x + 6, y: peak - 1 }, { x: x + 10, y: peak - 1 }, { x: x + 10, y: peak + 9 }]),
    );
    detail.push(
      // door
      neat([{ x: x - 9, y: b }, { x: x - 9, y: b - 10 }, { x: x - 3, y: b - 10 }, { x: x - 3, y: b }]),
      // a round window, a speaker's cone
      neat(arc(x + 6, b - 8.5, 4, 4, 0, Math.PI * 2, 10)),
      neat(arc(x + 6, b - 8.5, 1.4, 1.4, 0, Math.PI * 2, 6)),
      // sound rising from the chimney: two short waves
      ...[0, 1].map((k) =>
        neat(Array.from({ length: 5 }, (_, i) => ({ x: x + 8 + k * 5 + Math.sin(i * 1.4) * 1.6, y: peak - 4 - k * 2 - i * 2.2 }))),
      ),
    );
  };

  const toys = { house, record };
  const spots: Pt[] = [];
  items.forEach((it, k) => {
    const slot = sandboxSlots[k];
    if (!slot || !it.toy) return;
    base = slot;
    toys[it.toy](slot);
    spots.push(slot);
  });
  // a little sand heaped round each toy's base
  spots.forEach(({ x, y }) => detail.push(sketch(arc(x, y - 1, TOY_W + 4, 4, Math.PI * 0.1, Math.PI * 0.9, 10), 0.3, 5)));
  // keep the sand clear round each toy and the name under it
  const nearToy = (p: Pt) => spots.some((t) => Math.abs(p.x - t.x) < 64 && p.y > t.y - TOY_H - 6 && p.y < t.y + 30);

  // ---------------------------------------------------------------- sand
  // ripples raked across it, broken around the node and the toys
  for (const v of [0.08, 0.24, 0.4, 0.6, 0.76, 0.92]) {
    const pts = Array.from({ length: 29 }, (_, i) => {
      const u = -0.88 + (i / 28) * 1.76;
      const p = at(u, v, PLANK);
      return { x: p.x, y: p.y + Math.sin(u * 9 + v * 5) * 2 };
    });
    let run: Pt[] = [];
    pts.forEach((p) => {
      const free = Math.hypot(p.x, p.y) > CLEAR + 8 && !nearToy(p);
      if (free) run.push(p);
      if ((!free || p === pts[pts.length - 1]) && run.length > 2) {
        detail.push(sketch(run, 0.4, 7));
        run = [];
      } else if (!free) run = [];
    });
  }
  // grains: a light scatter, thicker toward the edges, thinning out by the node
  for (let k = 0; k < 300; k++) {
    const v = Math.sqrt(rand());
    const u = Math.sign(rand() - 0.5) * Math.sqrt(rand());
    const p = at(u, v, PLANK + 2);
    const d = Math.hypot(p.x, p.y);
    if (d < CLEAR || (d < CLEAR + 30 && rand() < 0.7) || nearToy(p)) continue;
    dots.push(dot(p));
  }

  const body = `${poly([outer[0], outer[1], outer[2], down(outer[2]), down(outer[3]), outer[3]])}Z`;
  return { body, outline: outline.join(''), detail: detail.join(''), dots: dots.join('') };
}
