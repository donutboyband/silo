// The sky behind the frosted glass: it follows the visitor's own clock, from a
// morning glow through plain day to sunset, and on into a deep blue night.
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

/** The light through the day. `at`: 0 is sunrise, 1 sunset. Colours from the
 * top down, then the sun's own and how strongly it comes through. */
const LIGHT = [
  { at: -0.2, top: '#0e1826', mid: '#152636', low: '#213644', sun: '#8fa9bd', glow: 0 },
  { at: -0.11, top: '#1f2c4a', mid: '#3c4568', low: '#7a5f74', sun: '#c98a78', glow: 0.25 },
  { at: -0.05, top: '#7f8dba', mid: '#c0a3bd', low: '#eeb09f', sun: '#ffb492', glow: 0.7 },
  { at: 0.03, top: '#cfd2e6', mid: '#f5d3cb', low: '#ffb892', sun: '#ff9f62', glow: 1 },
  { at: 0.16, top: '#d3e0ee', mid: '#f7e9d6', low: '#ffdca6', sun: '#ffd27a', glow: 0.95 },
  { at: 0.36, top: '#c9dff2', mid: '#e6eff4', low: '#f6f3ea', sun: '#fff3c8', glow: 0.9 },
  { at: 0.64, top: '#c9dff2', mid: '#e8eff2', low: '#f8f1e4', sun: '#fff0be', glow: 0.9 },
  { at: 0.82, top: '#d6dcea', mid: '#f8e0bf', low: '#ffc986', sun: '#ffb545', glow: 1 },
  { at: 0.95, top: '#c3b3df', mid: '#f7adb1', low: '#ff955f', sun: '#ff5f38', glow: 1 },
  { at: 1.03, top: '#7c79b4', mid: '#c98aa6', low: '#ef8a68', sun: '#ff7a55', glow: 0.8 },
  { at: 1.1, top: '#232c50', mid: '#4a4068', low: '#8a5560', sun: '#c96f5c', glow: 0.35 },
  { at: 1.2, top: '#0e1826', mid: '#152636', low: '#213644', sun: '#8fa9bd', glow: 0 },
].map((l) => ({ ...l, top: hex(l.top), mid: hex(l.mid), low: hex(l.low), sun: hex(l.sun) }));

export interface Sky {
  top: RGB;
  mid: RGB;
  low: RGB;
  sun: RGB;
  glow: number;
  x: number; // where the sun is: 0 to 1 across, and up from the bottom
  y: number;
  disc: number; // how much of a body it has: the moon's only a light
  night: number; // 0 pale enough for dark ink, 1 dark
}

/** Sunrise and sunset, in hours on the clock: by the season, as at Decamp's own
 * latitude (nothing asks where the visitor is). */
export function daylight(now: Date) {
  const day = (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / 864e5;
  const tilt = -0.4093 * Math.cos((2 * Math.PI * (day + 10)) / 365);
  const half = (Math.acos(-Math.tan(0.738) * Math.tan(tilt)) * 12) / Math.PI;
  const winter = Math.max(...[0, 6].map((m) => new Date(now.getFullYear(), m, 1).getTimezoneOffset()));
  const noon = now.getTimezoneOffset() < winter ? 13.4 : 12.4; // summer time
  return { rise: noon - half, set: noon + half };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function skyAt(hour: number, { rise, set }: { rise: number; set: number }): Sky {
  const long = set - rise;
  let s = (hour - rise) / long;
  // the small hours belong to whichever of dawn or dusk is nearer
  const since = (hour - set + 24) % 24, night = 24 - long;
  const dark = since < night;
  if (dark) s = since < night / 2 ? 1 + since / long : (since - night) / long;
  const k = Math.min(1.2, Math.max(-0.2, s));
  const i = Math.max(0, LIGHT.findIndex((l) => l.at >= k) - 1);
  const a = LIGHT[i], b = LIGHT[i + 1];
  const t = smooth(a.at, b.at, k);
  const blend = (p: RGB, q: RGB) => p.map((v, n) => v + (q[n] - v) * t) as RGB;
  const sky = { top: blend(a.top, b.top), mid: blend(a.mid, b.mid), low: blend(a.low, b.low), sun: blend(a.sun, b.sun), glow: a.glow + (b.glow - a.glow) * t };
  // once the sun's glow has gone, the moon takes the same path
  const n = since / night;
  const past = s > 0.5 ? s - 1.2 : -0.2 - s;
  const moon = dark && past > 0 ? smooth(0, 0.12, past) * smooth(0.15, 0.35, n) * (1 - smooth(0.65, 0.85, n)) * 0.36 : 0;
  const along = moon ? n : s;
  const bright = sky.mid[0] * 0.3 + sky.mid[1] * 0.59 + sky.mid[2] * 0.11;
  return { ...sky, glow: sky.glow + moon, disc: moon ? 0.12 : 1, night: 1 - smooth(0.38, 0.6, bright), x: 0.1 + 0.8 * along, y: 0.06 + 0.74 * Math.sin(Math.PI * Math.min(1.3, Math.max(-0.3, along))) };
}
