// The glow look's tiles: each silo, and each Sandbox app, is a block of
// blurred colour bands. Left to right, as [colour, position].
import type { PillarKey } from '@shared/content/catalog';

export const gradients: Record<string, [string, number][]> = {
  recording: [['#a08c62', 0], ['#b8682f', 0.24], ['#c04712', 0.5], ['#7d3f26', 0.76], ['#4f86a6', 1]],
  decamp: [['#7a72bd', 0], ['#a19bb6', 0.34], ['#dcd6a4', 0.72], ['#f0e8b4', 1]],
  creators: [['#d0a0ac', 0], ['#b28c83', 0.34], ['#567a2c', 0.64], ['#34530f', 1]],
  label: [['#cfa2c4', 0], ['#8f88de', 0.36], ['#3560d0', 0.7], ['#1f4fb4', 1]],
  Linernotes: [['#3f55cf', 0], ['#8a6fb8', 0.38], ['#d89a6a', 0.72], ['#e6c58a', 1]],
  Maison: [['#2432c4', 0], ['#6a3fb0', 0.3], ['#b5757f', 0.58], ['#5f927c', 1]],
};
/** A tile's width and height, in node radii: every silo its own proportions. */
export const tiles: Record<PillarKey, [number, number]> = {
  recording: [1.25, 1.75],
  decamp: [1.7, 1.15],
  creators: [1.4, 1.4],
  label: [1.35, 1.6],
};
export const gradId = (key: string) => `glow-${key.toLowerCase()}`;

/** On the way in the blocks wait in the middle, in a row (two rows on a
 * phone), to be picked; then they travel out to their places. */
export const lineup = (net: { w: number; h: number }, i: number) =>
  net.h > net.w
    ? { x: net.w / 2 + (i % 2 ? 125 : -125), y: 400 + Math.floor(i / 2) * 230, k: 1 }
    : { x: net.w / 2 + (i - 1.5) * 190, y: net.h * 0.42, k: 1 };
