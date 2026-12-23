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
/** The orbs look: the middle of the country instead, clear of the cities. */
const MIDDLE: [number, number] = [39.5, -98.35];

/** The orbs look has no drawings but Decamp's map: each silo's projects hang
 * below it as orbs (`drop`: its radius). In project order, each on the side
 * its ties to other silos lead off to. All one size, evenly placed. */
const SUB = 64;
const hung = (s: number) => ({
  recording: {
    orbs: true,
    s,
    spots: [
      { x: -196, y: 178, drop: SUB }, // Studios
      { x: 0, y: 268, drop: SUB }, // Music
      { x: 196, y: 178, drop: SUB }, // The Label
    ],
  },
  creators: {
    orbs: true,
    s,
    spots: [
      { x: 170, y: 206, drop: SUB }, // Willow
      { x: -170, y: 206, drop: SUB }, // Song Seed
    ],
  },
  label: {
    orbs: true,
    s,
    spots: [
      { x: -236, y: 112, drop: SUB }, // Linernotes
      { x: 236, y: 112, drop: SUB }, // Maison
      { x: -92, y: 262, drop: SUB }, // Portrait
      { x: 92, y: 262, drop: SUB }, // Quarter Millie Martini
    ],
  },
});

export interface Drawing {
  id: 'wide' | 'tall';
  net: Network;
  /** radius of the opening ring the discs start in */
  ring: number;
}

/** calm: smooth hairline curves in place of the wandering hyphae (the trial looks);
 * big: larger nodes, and only the real connections between them, for the orbs */
const build = (calm: boolean, big = false): Drawing[] => [
  {
    id: 'wide',
    net: grow(pillars, {
      w: 1000,
      h: 620,
      at: big
        ? [
            // two by two, with room for something in the middle
            { x: 235, y: 130 },
            { x: 765, y: 130 },
            { x: 235, y: 432 },
            { x: 765, y: 432 },
          ]
        : calm
        ? [
            { x: 185, y: 185 },
            { x: 680, y: 130 },
            { x: 310, y: 480 },
            { x: 815, y: 440 },
          ]
        : [
            { x: 250, y: 185 },
            { x: 655, y: 150 },
            { x: 280, y: 450 },
            { x: 735, y: 460 },
          ],
      reach: [150, 205],
      seed: 7,
      calm,
      tied: big,
      nodeR: big ? 92 : 42,
      // Decamp sits on Chicago, its base, on the whole US map (the view zooms
      // to fit the map when Decamp opens)
      maps: { decamp: { s: 0.75, center: big ? MIDDLE : CHICAGO } },
      // in the open middle, between the four nodes
      jukebox: calm ? undefined : { x: 492, y: 318, s: 0.82, ring: BUTTON_RING },
      art: big ? hung(0.62) : { recording: { id: 'silo-art', s: 0.62, spots: siloSlots }, label: { id: 'box-art', s: 1, spots: boxSlots, icon: ICON_R } },
      // Platforms grows into a willow
      tree: big ? undefined : { creators: { s: 1.25 } },
    }),
    ring: 120,
  },
  {
    id: 'tall',
    net: grow(pillars, {
      w: 600,
      h: 1180,
      at: big
        ? [
            { x: 125, y: 200 },
            { x: 475, y: 200 },
            { x: 125, y: 790 },
            { x: 475, y: 790 },
          ]
        : calm
        ? [
            { x: 170, y: 190 },
            { x: 430, y: 420 },
            { x: 185, y: 740 },
            { x: 420, y: 1000 },
          ]
        : [
            { x: 200, y: 200 },
            { x: 295, y: 472 },
            { x: 200, y: 760 },
            { x: 400, y: 1010 },
          ],
      reach: [115, 150],
      seed: 11,
      calm,
      tied: big,
      nodeR: big ? 108 : 52,
      charW: 13.2,
      labels: 'stack',
      maps: { decamp: { s: 0.6, center: big ? MIDDLE : CHICAGO } },
      // on the right, between Decamp and Sandbox
      jukebox: calm ? undefined : { x: 455, y: 700, s: 0.95, ring: BUTTON_RING },
      art: big ? hung(0.72) : { recording: { id: 'silo-art', s: 0.72, spots: siloSlots }, label: { id: 'box-art', s: 0.9, spots: boxSlots, icon: ICON_R } },
      tree: big ? undefined : { creators: { s: 1.2 } },
    }),
    ring: 130,
  },
];
export const drawings = build(false);
export const glowDrawings = build(true);
export const orbDrawings = build(true, true);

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
