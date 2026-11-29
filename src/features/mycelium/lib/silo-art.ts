// Three lo-fi farm silos on one patch of ground, drawn at build time as
// wobbly hand-drawn lines, one per part of Silo Recording, each a different
// shape: a tall domed silo (The Studio), a squat grain bin with a cone roof
// (The Label) and a slim tower with a steep roof (Artist Residency). Each
// project's dot sits at its silo's door, the way Sandbox's sit on its toys.
// The node floats above the middle one. Drawn around (0, 0), where the node's
// centre goes; about 420 x 340 units, all below the node.
import { poly, type Pt } from './grow';
import { sketcher, type Art } from './sketch';

const GROUND = 240;

/** Where each silo stands (the middle of its base), in project order. */
export const siloSlots: Pt[] = [
  { x: -150, y: GROUND },
  { x: 0, y: GROUND },
  { x: 150, y: GROUND },
];

export function siloArt(seed = 3): Art {
  const { sketch, arc } = sketcher(seed);
  const outline: string[] = [];
  const detail: string[] = [];
  const body: string[] = [];

  /** walls from the ground up to `top`, half width w, under a roof (pts from left eave to right eave) */
  const silo = (cx: number, w: number, top: number, roof: Pt[], opts: { bands: number; ladder?: 'left' | 'right'; door: number }) => {
    const shell = [{ x: cx - w, y: GROUND }, { x: cx - w, y: top }, ...roof, { x: cx + w, y: top }, { x: cx + w, y: GROUND }];
    body.push(`${poly(shell)}Z`);
    // the outline, gone over twice like a quick pen sketch
    outline.push(sketch(shell, 0.9, 7), sketch(shell.map((p) => ({ x: p.x + 1.2, y: p.y - 1 })), 1.3, 10));
    // door, where the project's dot goes
    const d = opts.door;
    outline.push(sketch([{ x: cx - d, y: GROUND }, { x: cx - d, y: GROUND - d * 2.4 }, { x: cx + d, y: GROUND - d * 2.4 }, { x: cx + d, y: GROUND }], 0.5, 5));
    // bands, bowed so the walls read as round
    const gap = (GROUND - top) / (opts.bands + 1);
    for (let k = 1; k <= opts.bands; k++) {
      const y = top + gap * k;
      if (y > GROUND - d * 2.4 - 6) break;
      detail.push(sketch(Array.from({ length: 7 }, (_, i) => {
        const x = -w + (i / 6) * 2 * w;
        return { x: cx + x, y: y + 4 * (1 - (x / w) ** 2) };
      }), 0.6, 8));
    }
    // shading down the left wall
    for (let y = top + 8; y < GROUND - 6; y += 10) detail.push(sketch([{ x: cx - w + 2, y }, { x: cx - w + Math.min(14, w * 0.4), y: y - 9 }], 0.4, 20));
    // a ladder up one side
    if (opts.ladder) {
      const s = opts.ladder === 'right' ? 1 : -1;
      const rails = [cx + s * (w - 16), cx + s * (w - 7)];
      rails.forEach((x) => detail.push(sketch([{ x, y: top - 2 }, { x, y: GROUND }], 0.5, 10)));
      for (let y = top + 6; y < GROUND; y += 11) detail.push(sketch([{ x: rails[0], y }, { x: rails[1], y }], 0.3, 12));
    }
  };

  // The Studio: tall, domed, a vent on top
  {
    const cx = siloSlots[0].x;
    const w = 40;
    const top = 0;
    const dome = arc(cx, top, w, 38, Math.PI, Math.PI * 2, 10);
    silo(cx, w, top, dome, { bands: 6, ladder: 'right', door: 11 });
    const v = top - 38;
    outline.push(sketch([{ x: cx - 6, y: v + 2 }, { x: cx - 6, y: v - 9 }, { x: cx + 6, y: v - 9 }, { x: cx + 6, y: v + 2 }], 0.4, 4));
    outline.push(sketch([{ x: cx - 10, y: v - 8 }, { x: cx, y: v - 16 }, { x: cx + 10, y: v - 8 }], 0.4, 4));
  }

  // The Label: a squat, wide grain bin under a shallow cone, with a cap
  {
    const cx = siloSlots[1].x;
    const w = 58;
    const top = 180;
    silo(cx, w, top, [{ x: cx - w - 4, y: top + 2 }, { x: cx - 8, y: top - 26 }, { x: cx + 8, y: top - 26 }, { x: cx + w + 4, y: top + 2 }], { bands: 3, door: 10 });
    outline.push(sketch([{ x: cx - 8, y: top - 26 }, { x: cx - 8, y: top - 32 }, { x: cx + 8, y: top - 32 }, { x: cx + 8, y: top - 26 }], 0.3, 4));
    // corrugation: short ticks along the walls
    for (let x = cx - w + 8; x < cx + w - 4; x += 9) {
      if (Math.abs(x - cx) < 14) continue;
      detail.push(sketch([{ x, y: top + 6 }, { x, y: GROUND - 4 }], 0.4, 14));
    }
  }

  // Artist Residency: slim and tall under a steep peaked roof, with a window
  {
    const cx = siloSlots[2].x;
    const w = 26;
    const top = 30;
    silo(cx, w, top, [{ x: cx - w - 3, y: top + 1 }, { x: cx, y: top - 44 }, { x: cx + w + 3, y: top + 1 }], { bands: 5, ladder: 'left', door: 9 });
    // a lit window up near the roof, somewhere to stay
    const y = top + 22;
    outline.push(sketch([{ x: cx - 7, y }, { x: cx + 7, y }, { x: cx + 7, y: y + 14 }, { x: cx - 7, y: y + 14 }, { x: cx - 7, y }], 0.3, 4));
    detail.push(sketch([{ x: cx, y }, { x: cx, y: y + 14 }], 0.2, 4), sketch([{ x: cx - 7, y: y + 7 }, { x: cx + 7, y: y + 7 }], 0.2, 4));
  }

  // the ground they share, with grass
  outline.push(sketch([{ x: -210, y: GROUND }, { x: 210, y: GROUND + 1 }], 1.1, 8));
  for (const x of [-196, -112, -84, -40, 44, 96, 120, 192]) {
    detail.push(sketch([{ x: x - 4, y: GROUND - 7 }, { x, y: GROUND }, { x: x + 3, y: GROUND - 9 }], 0.4, 10));
  }

  return { body: body.join(''), outline: outline.join(''), detail: detail.join('') };
}
