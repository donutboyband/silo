// Sandbox's box, seen from straight above like the silos and the record: a
// rim, its walls dropping away to the floor, and the projects' app icons lying
// on it either side of the node. Clean, ruler-straight lines. Drawn around
// (0, 0), where the node's centre goes.
import { pillars } from '@shared/content/catalog';
import type { Pt } from './grow';
import type { Art } from './sketch';

const COL = 112; // the icons' columns sit this far either side of the node
const ROW = 138; // and the rows this far apart
/** Half an icon's width. */
export const ICON_R = 42;

/** Where the projects' icons lie, in order: either side of the node first,
 * then the row below it, then the row above. Each has its name under it. */
export const boxSlots: Pt[] = [
  { x: -COL, y: -12 },
  { x: COL, y: -12 },
  ...[ROW, -ROW].flatMap((y) => [-COL, COL, 0].map((x) => ({ x, y: y - 12 }))),
];

// one row deep until there's a third project
const rows = pillars.find((p) => p.key === 'label')!.items.length > 2 ? 3 : 1;
/** Half the floor's width and height. */
const FLOOR = { w: 188, h: 84 + ((rows - 1) / 2) * ROW };
const WALL = 24; // how far the walls lean out from the floor to the rim
const LIP = 7; // how thick the rim is

/** A rounded rectangle, `out` bigger than the floor all round. */
const rect = (out: number, r: number) => {
  const w = FLOOR.w + out;
  const h = FLOOR.h + out;
  const a = `a${r} ${r} 0 0 1`;
  return `M${-w + r} ${-h}H${w - r}${a} ${r} ${r}V${h - r}${a} ${-r} ${r}H${-w + r}${a} ${-r} ${-r}V${-h + r}${a} ${r} ${-r}Z`;
};

export function boxArt(): Art {
  // the walls' corners, from the floor up to the rim
  const corners = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sy) => `M${sx * (FLOOR.w - 3)} ${sy * (FLOOR.h - 3)}L${sx * (FLOOR.w + WALL - 5)} ${sy * (FLOOR.h + WALL - 5)}`),
  );
  return {
    body: rect(WALL + LIP, 22) + rect(0, 10),
    outline: rect(WALL + LIP, 22) + rect(WALL, 16),
    detail: rect(0, 10) + corners.join(''),
  };
}
