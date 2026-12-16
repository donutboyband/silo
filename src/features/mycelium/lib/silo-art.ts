// Silo Recording's three silos, seen from straight above: one circle per
// part (The Studio, The Label, Artist Residency), each a different size, drawn
// at build time as wobbly hand-drawn lines. Each has rings and radial seams
// like a grain bin's roof, and a cap in the middle, so they rhyme with the
// record in the middle of the drawing. The seams turn slowly, each silo at
// its own speed (`spin`). Each project's dot sits in the middle of its silo,
// with its name under the circle. Drawn around (0, 0), where the node's centre goes;
// about 560 x 340 units, all below the node.
import { poly, type Pt } from './grow';
import { sketcher, type Art } from './sketch';

const CY = 150; // the silos' centres sit this far below the node

// the middle one sits lower, so the three names under them step down rather
// than run into each other on the narrow (phone) drawing
const silos = [
  { x: -225, y: CY, r: 62, seams: 8, turn: 90 }, // The Studio
  { x: 0, y: CY + 52, r: 80, seams: 12, turn: -140 }, // The Label
  { x: 225, y: CY, r: 48, seams: 6, turn: 70 }, // Artist Residency
];

/** Where each project's dot goes: the middle of its silo, on the cap, with
 * its name hung just below the rim (`drop`). In project order. */
export const siloSlots: (Pt & { drop: number })[] = silos.map((s) => ({ x: s.x, y: s.y, drop: s.r }));

export function siloArt(hand = 1, seed = 3): Art {
  const { sketch, arc } = sketcher(seed, hand);
  const outline: string[] = [];
  const detail: string[] = [];
  const body: string[] = [];
  const spin: NonNullable<Art['spin']> = [];

  silos.forEach(({ x, y: cy, r, seams, turn }) => {
    const ring = (cx: number, rr: number, n = 28) => arc(cx, cy, rr, rr, 0, Math.PI * 2, n);
    body.push(`${poly(ring(x, r))}Z`);
    // the rim, gone over twice like a quick pen sketch
    outline.push(sketch(ring(x, r), 0.6, 8), sketch(ring(x + 0.8, r + 1.2), 0.9, 11));
    // rings stepping in toward the cap
    [0.78, 0.55].forEach((f) => detail.push(sketch(ring(x, r * f, 22), 0.4, 7)));
    // the cap in the middle
    outline.push(sketch(ring(x, r * 0.16, 10), 0.2, 4));

    // the seams, from the cap's ring out to just short of the rim: these turn
    const lines: string[] = [];
    for (let i = 0; i < seams; i++) {
      const a = (i / seams) * Math.PI * 2 + 0.2;
      const p = (k: number) => ({ x: x + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k });
      lines.push(sketch([p(0.3), p(0.93)], 0.35, 7));
    }
    spin.push({ cx: x, cy, d: lines.join(''), dur: Math.abs(turn), dir: Math.sign(turn) });
  });

  return { body: body.join(''), outline: outline.join(''), detail: detail.join(''), spin };
}
