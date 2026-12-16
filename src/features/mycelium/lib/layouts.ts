// The two homepage drawings: a wide one, and a tall one for phones (CSS shows
// one). Each says where the four nodes sit, how far their roots reach, and
// where Decamp's US map goes.
import { pillars } from '@shared/content/catalog';
import { grow, type Network } from './grow';
import { boxSlots, ICON_R } from './box-art';
import { siloSlots } from './silo-art';
import { BUTTON_RING } from './jukebox-art';

/** Decamp's base: its node sits on Chicago on the map. */
const CHICAGO: [number, number] = [41.8781, -87.6298];

export interface Drawing {
  id: 'wide' | 'tall';
  net: Network;
  /** radius of the opening ring the discs start in */
  ring: number;
}

/** calm: smooth hairline curves in place of the wandering hyphae (the glow look) */
const build = (calm: boolean): Drawing[] => [
  {
    id: 'wide',
    net: grow(pillars, {
      w: 1000,
      h: 620,
      at: [
        { x: 250, y: 185 },
        { x: 655, y: 150 },
        { x: 280, y: 450 },
        { x: 735, y: 460 },
      ],
      reach: [150, 205],
      seed: 7,
      calm,
      nodeR: 42,
      // Decamp sits on Chicago, its base, on the whole US map (the view zooms
      // to fit the map when Decamp opens)
      maps: { decamp: { s: 0.75, center: CHICAGO } },
      // in the open middle, between the four nodes
      jukebox: { x: 492, y: 318, s: 0.82, ring: BUTTON_RING },
      art: { recording: { id: 'silo-art', s: 0.62, spots: siloSlots }, label: { id: 'box-art', s: 1, spots: boxSlots, icon: ICON_R } },
      // Platforms grows into a willow
      tree: { creators: { s: 1.25 } },
    }),
    ring: 120,
  },
  {
    id: 'tall',
    net: grow(pillars, {
      w: 600,
      h: 1180,
      at: [
        { x: 200, y: 200 },
        { x: 295, y: 472 },
        { x: 200, y: 760 },
        { x: 400, y: 1010 },
      ],
      reach: [115, 150],
      seed: 11,
      calm,
      nodeR: 52,
      charW: 13.2,
      labels: 'stack',
      maps: { decamp: { s: 0.6, center: CHICAGO } },
      // on the right, between Decamp and Sandbox
      jukebox: { x: 455, y: 700, s: 0.95, ring: BUTTON_RING },
      art: { recording: { id: 'silo-art', s: 0.72, spots: siloSlots }, label: { id: 'box-art', s: 0.9, spots: boxSlots, icon: ICON_R } },
      tree: { creators: { s: 1.2 } },
    }),
    ring: 130,
  },
];
export const drawings = build(false);
export const glowDrawings = build(true);

// The way in: the four discs start tucked into the record (the jukebox),
// small and unseen, then burst out of it to their places once a silo's music
// is picked. Without a record they start overlapped in a ring round the
// middle. For node i: how far to shift it from its spot, and its scale.
const RING = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const startInRing = (net: Network, i: number, r: number) => {
  const n = net.nodes[i];
  if (net.jukebox) return { dx: Math.round(net.jukebox.x - n.x), dy: Math.round(net.jukebox.y - n.y), k: 0.2 };
  return {
    dx: Math.round(net.w / 2 + RING[i][0] * r - n.x),
    dy: Math.round(net.h / 2 + RING[i][1] * r - n.y),
    k: Math.round((r / net.nodeR) * 100) / 100,
  };
};
