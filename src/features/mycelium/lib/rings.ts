// The rings that open round a project with `rings` in content/catalog.ts
// (Music): each has so many places, evenly round it. Signings take some, the
// rest stay open. Shared by the drawing (lib/grow.ts, MyceliumNet.astro) and
// the browser (rings.client.ts, threads.client.ts). Sizes are shares of the
// radius of the orb in the middle.

/** how far out, how many places, how fast it drifts (radians a
 * second; all alike, so nobody drifts over somebody else's name), where it starts */
export const RINGS = [
  { far: 1.84, places: 24, drift: 0.008, from: 1.25 },
  { far: 2.73, places: 36, drift: 0.008, from: -0.22 },
  { far: 3.62, places: 48, drift: 0.008, from: -0.55 },
] as const;
/** the radius of a signing's orb, and of an open place */
export const TAKEN = 0.33, OPEN = 0.105;

/** which place the i-th of `n` signings takes: spread evenly round */
export const placeOf = (ring: number, i: number, n: number) => Math.floor(RINGS[ring].places / n) * i;

/** Where a place is, from the middle. `e`: how far out it's come, 0 to 1 (it
 * unwinds on the way); `time` in seconds. */
export function ringAt(ring: number, place: number, r: number, e = 1, time = 0) {
  const { far, places, drift, from } = RINGS[ring];
  const a = -Math.PI / 2 + from + (place / places) * Math.PI * 2 + time * drift - (1 - e) * 1.5;
  return { x: Math.cos(a) * far * r * e, y: Math.sin(a) * far * r * e };
}
