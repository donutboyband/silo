// The jukebox, drawn as a vinyl record at build time in wobbly hand-drawn
// lines like the silos and the sandbox: a rim, grooves and a spindle. The
// centre label, the name printed round it and the four silo buttons round the
// rim are markup (MyceliumNet.astro), since they change with what's playing.
// It sits in the open middle of the homepage drawing; picking a silo spins
// the record and grows a strand from that silo's button to its node. Drawn
// around (0, 0).
import { poly, type Pt } from './grow';
import { sketcher, type Art } from './sketch';

export const RECORD_R = 64;
export const LABEL_R = 22;
/** how far from the centre the silo buttons sit, and their radius */
export const BUTTON_RING = RECORD_R + 22;
export const BUTTON_R = 12;

const circle = (arc: ReturnType<typeof sketcher>['arc'], r: number, n = 24): Pt[] => arc(0, 0, r, r, 0, Math.PI * 2, n);

export function jukeboxArt(hand = 1, seed = 9): Art {
  const { sketch, arc } = sketcher(seed, hand);
  const outline: string[] = [];
  const detail: string[] = [];

  // the rim, gone over twice like a quick pen sketch
  outline.push(sketch(circle(arc, RECORD_R, 28), 0.7, 7), sketch(circle(arc, RECORD_R + 1.2, 28), 1, 10));
  // the label's edge and the spindle hole
  outline.push(sketch(circle(arc, LABEL_R + 2, 16), 0.4, 5), sketch(circle(arc, 2.4, 6), 0.1, 2));
  // grooves: rings that don't quite close, so the spin shows
  for (let r = LABEL_R + 9; r < RECORD_R - 3; r += 4.2) {
    const gap = 0.25 + ((r * 7) % 5) / 10;
    detail.push(sketch(arc(0, 0, r, r, r * 0.37, r * 0.37 + Math.PI * 2 - gap, 22), 0.35, 6));
  }
  // a sheen: two short bright arcs across the grooves
  outline.push(sketch(arc(0, 0, RECORD_R - 10, RECORD_R - 10, -2.3, -1.7, 5), 0.2, 4));
  outline.push(sketch(arc(0, 0, RECORD_R - 18, RECORD_R - 18, 0.85, 1.3, 4), 0.2, 4));

  return { body: `${poly(circle(arc, RECORD_R, 28))}Z`, outline: outline.join(''), detail: detail.join('') };
}
