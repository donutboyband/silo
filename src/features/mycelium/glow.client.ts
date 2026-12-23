// The glow look while a silo plays: its block brightens and swells with the
// sound, and its bands of colour slide about. `level` is how loud it is right
// now, 0 to 1. Returns a function that settles it back.
import { reduceMotion as reduce } from '@shared/lib/reveal';

export function glowWith(root: HTMLElement, key: string, level: () => number) {
  const stops = [...root.querySelectorAll<SVGStopElement>(`#glow-${key} stop`)];
  const home = stops.map((s) => Number(s.getAttribute('offset')));
  const tiles = [...root.querySelectorAll<SVGGElement>(`.colony[data-node="${key}"] .node-body`)];
  const set = (v: number) => tiles.forEach((t) => t.style.setProperty('--level', v.toFixed(3)));
  if (reduce.matches) {
    set(0.5);
    return () => set(0);
  }
  let loud = 0; // follows the sound: up fast, down slowly
  let flow = 0; // how far along the bands' drift is; stands still in silence
  let live = true;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const to = live ? level() : 0;
    loud += (to - loud) * Math.min(1, dt * (to > loud ? 14 : 3.5));
    flow += dt * (0.5 + loud * 3.2);
    set(loud);
    const sway = Math.min(1, loud * 2.2);
    stops.forEach((s, i) => {
      const inner = i > 0 && i < stops.length - 1;
      if (inner) s.setAttribute('offset', (home[i] + Math.sin(flow + i * 1.9) * 0.13 * sway).toFixed(4));
    });
    if (live || loud > 0.005) requestAnimationFrame(frame);
    else if (!live) {
      set(0);
      stops.forEach((s, i) => s.setAttribute('offset', String(home[i])));
    }
  };
  requestAnimationFrame(frame);
  return () => void (live = false);
}
