// Decamp Mag's orbs hold its cities' skylines (painted by features/portrait)
// in place of petals: all of them in its own orb, one in each city's.
import { renderer, type Row } from '@features/portrait/render.client';
import { cities, everywhere, row, skyline } from '@features/portrait/skylines';

/** Which picture an orb holds, by its path (see lib/petals.ts): 0 is all of
 * them, then one per city; -1 for none (a city that hasn't been painted yet). */
export function pictureIn(path: string) {
  if (path === 'decamp') return 0;
  if (!path.startsWith('decamp/')) return -1;
  const i = cities.findIndex((c) => path.slice(7).startsWith(c.name));
  return i < 0 || i > 2 ? -1 : i + 1; // (the orbs' shader has room for four)
}

/** and the picture of what's left in Decamp Mag's orb as its cities pull out */
export const LEFT = 4;

/** seconds between one picture and the next: they barely move, and each is a lot of paint */
const BEAT = 1 / 16;

/** Keeps the pictures that are in view moving, one at a time, handing each to
 * `use` once it's painted. */
export function skylines(use: (i: number, picture: HTMLCanvasElement) => void) {
  const brush = renderer();
  if (!brush) return null;
  const scenes = [everywhere(), ...cities.slice(0, 3).map(skyline)];
  const seeds = [12.6, 3, 14, 25];
  const wanted = new Set<number>();
  const done = new Set<number>();
  let turn = 0, last = -1;
  const paint = (i: number, t: number) => {
    brush.paint(scenes[i], 1024, 9, t, 1, seeds[i], true);
    use(i, brush.canvas);
    done.add(i);
  };
  let was = '';
  return {
    /** Decamp Mag's orb while its cities are out, or on their way: each takes
     * its row of the skyline with it. `where` finds one: how far from the
     * middle, and its size, with this orb's radius as 1 (up is +y). False if
     * they're all still in. */
    leave(where: (city: string) => { x: number; y: number; r: number } | undefined, t: number) {
      let any = false;
      const rows = cities.slice(0, 3).map((c, i): Row => {
        const at = row(i), to = where(c.name);
        const far = to ? Math.hypot(to.x, to.y) : 0;
        if (!to || far < 0.001) return { from: at, x: at.x, y: at.y, size: 1, shows: 9 };
        any = true;
        // it gathers into the shape it has in the small one, before that's past the edge
        const p = Math.min(1, far / 0.85), e = p * p * (3 - 2 * p);
        const mix = (a: number, b: number) => a + (b - a) * e;
        const bend = 0.82; // (how the glass shows the picture: orbs.client.ts)
        return {
          from: at,
          x: mix(at.x, to.x * bend),
          y: mix(at.y, to.y * bend),
          size: mix(1, to.r / at.k),
          shows: far > 1.3 + to.r ? 0 : mix(1.9, to.r * bend),
        };
      });
      if (!any) return false;
      const key = rows.map((r) => (r.shows ? `${r.x.toFixed(3)} ${r.y.toFixed(3)} ${r.size.toFixed(3)}` : '-')).join();
      if (key !== was) {
        was = key;
        brush.paint(scenes[0], 1024, 9, t, 1, seeds[0], true, rows);
        use(LEFT, brush.canvas);
      }
      return true;
    },
    /** say one's in view; it's painted there and then if it never has been */
    want(i: number, t: number) {
      wanted.add(i);
      if (!done.has(i)) paint(i, t);
    },
    /** once a frame */
    tick(t: number) {
      const list = [...wanted];
      wanted.clear();
      if (!list.length || t - last < BEAT) return;
      last = t;
      paint(list[turn++ % list.length], t);
    },
  };
}
