// Turns a list of things that happened into a picture. Knows nothing about
// who the list belongs to: entries and a palette in, brush marks out. The same
// list always makes the same picture, and adding to it only ever paints on top:
// each entry's marks come from its own words and from where the ones before it
// landed. It lays a thin veil first, so older ones sink back but never go.

export interface Entry {
  /** which of the subject's kinds of thing it is: 0 to 3 */
  kind: number;
  name: string;
}
export type Style = 'dark' | 'petals' | 'garden';
type RGB = [number, number, number];
type Ramp = [string, string, string]; // edge, middle, core

export interface Palette {
  /** the dark: ground, sky, and the glow along the horizon */
  night: [string, string, string];
  warm: Ramp;
  cool: Ramp;
  /** the pale: three washes that run into each other */
  wash: [string, string, string];
  petals: string[];
}

/** One mark, in a picture that runs from -1 to 1 both ways. */
export interface Mark {
  x: number;
  y: number;
  /** half its length and half its width */
  w: number;
  h: number;
  turn?: number;
  /** how out of focus: a share of its size, or for a box a distance */
  soft: number;
  shape: 'petal' | 'box' | 'stroke';
  curve?: number;
  alpha: number;
  /** 0 paint, 1 light */
  glow?: number;
  sway?: number;
  ramp: Ramp;
}
export interface Scene {
  style: Style;
  palette: Palette;
  marks: Float32Array;
  count: number;
}
/** numbers per mark, as render.client.ts reads them */
export const STRIDE = 28;

export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

export function rng(words: string) {
  let a = 2166136261;
  for (const c of words) a = Math.imul(a ^ c.codePointAt(0)!, 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function compose(entries: Entry[], style: Style, palette: Palette): Scene {
  const out: number[] = [];
  const spots: { x: number; y: number }[] = [];
  const seen = new Map<string, number>();

  entries.forEach((entry, n) => {
    const key = `${entry.kind}:${entry.name.trim().toLowerCase()}`;
    const again = seen.get(key) ?? 0; // the same words twice still differ
    seen.set(key, again + 1);
    const rand = rng(`${key}#${again}`);
    const between = (a: number, b: number) => a + (b - a) * rand();
    const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];

    // where it goes: the roomiest of a few places it likes
    let at = { x: 0, y: 0 };
    let best = -1;
    for (let i = 0; i < 14; i++) {
      const r = (n ? 0.74 : 0.26) * Math.sqrt(rand()), a = rand() * Math.PI * 2;
      const p = { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.9 };
      const room = Math.min(1, ...spots.map((s) => Math.hypot(s.x - p.x, s.y - p.y)));
      if (room > best) [best, at] = [room, p];
    }
    spots.push(at);
    // the first ones are big; later ones find their size among them
    const s = 1 / (1 + n * 0.05);
    const lit = 1 / (1 + n * 0.09); // and their glow adds less, or it all burns out

    const add = (m: Mark) => {
      out.push(
        m.x, m.y, at.x, at.y,
        m.w, m.h, m.turn ?? 0, m.soft,
        { petal: 0, box: 1, stroke: 2 }[m.shape], m.curve ?? 0, m.alpha, m.glow ?? 0,
        rand() * 6.283, m.sway ?? 0, n, rand(),
        ...rgb(m.ramp[0]), 0, ...rgb(m.ramp[1]), 0, ...rgb(m.ramp[2]), 0,
      );
    };

    // the veil
    if (n > 2) {
      const ground = style === 'petals' ? palette.wash[n % 2] : palette.night[[0, 2, 1][n % 3]];
      const wide = 0.26 + 0.4 * s;
      add({ x: at.x, y: at.y, w: wide, h: wide * 0.8, turn: rand() * 3, soft: 0.85, shape: 'petal', alpha: style === 'petals' ? 0.36 : 0.5, ramp: [ground, ground, ground] });
    }

    if (style === 'dark') lights();
    else strokes(style === 'garden');

    /** After dark: lights left on, out of focus. */
    function lights() {
      const { warm, cool } = palette;
      const hot = rand() < 0.7 ? warm : cool;
      const halo = (size: number, alpha: number, ramp: Ramp) =>
        add({ x: at.x, y: at.y, w: size, h: size, soft: 0.98, shape: 'petal', alpha: alpha * lit, glow: 1, ramp: [ramp[0], ramp[0], ramp[0]] });
      const turn = between(-0.16, 0.16);
      if (entry.kind === 0) {
        // a lit doorway, and its light across the floor
        const h = 0.4 * s, w = h * between(0.32, 0.46);
        halo(h * 2.1, 0.3, warm);
        add({ x: at.x, y: at.y, w, h, turn, soft: 0.045 * s + 0.012, shape: 'box', alpha: 1, glow: 0.35, ramp: warm });
        add({ x: at.x + w * 0.3, y: at.y + h * 0.3, w: w * 0.36, h: h * 0.24, turn, soft: 0.03 * s, shape: 'box', alpha: 0.75, ramp: [warm[1], warm[1], warm[1]] });
        add({ x: at.x - w * 0.9, y: at.y - h * 0.34, w: w * 0.4, h: h * 0.12, turn, soft: 0.04 * s, shape: 'box', alpha: 0.8, ramp: [warm[0], warm[0], warm[0]] });
        const side = at.x > 0 ? -1 : 1;
        add({ x: at.x + side * h * 0.85, y: at.y - h * 1.22, w: h * 1.25, h: h * 0.3, turn: -0.3 * side, soft: 0.8, shape: 'petal', alpha: 0.85 * (0.3 + 0.7 * lit), glow: 0.8, ramp: [warm[0], warm[0], warm[1]] });
      } else if (entry.kind === 1) {
        // a lamp
        const r = between(0.1, 0.16) * (0.5 + s * 0.6);
        halo(r * 4.4, 0.42, hot);
        halo(r * 2.2, 0.5, hot);
        add({ x: at.x, y: at.y, w: r, h: r * between(1.1, 1.7), turn: between(-0.6, 0.6), soft: 0.75, shape: 'petal', alpha: 1, glow: 0.5, ramp: hot });
      } else if (entry.kind === 2) {
        // something going past
        const w = between(0.3, 0.46) * (0.45 + s * 0.6), tilt = between(-0.22, 0.12);
        halo(w * 1.3, 0.3, warm);
        for (const [dy, k, a] of [[0, 1, 1], [-0.2, 0.62, 0.85], [0.17, 0.4, 0.7]])
          add({ x: at.x + between(-0.2, 0.2) * w, y: at.y + dy * w, w: w * k, h: w * 0.075, turn: tilt, soft: 0.022 + 0.02 * s, shape: 'box', alpha: a, glow: 0.6, ramp: a === 1 ? hot : warm });
        add({ x: at.x + w * 0.4, y: at.y - w * 0.22, w: w * 1.9, h: w * 0.06, turn: tilt - 0.1, soft: 0.05, shape: 'box', alpha: 0.6 * lit, glow: 1, ramp: [warm[0], warm[0], warm[0]] });
      } else {
        // a row of small windows
        const c = between(0.055, 0.08) * (0.6 + s * 0.6);
        halo(c * 5, 0.32, cool);
        [cool, warm, cool].forEach((ramp, i) =>
          add({ x: at.x + (i - 1) * c * 1.9, y: at.y + (i - 1) * -c * 0.45 + between(-0.4, 0.4) * c, w: c * 0.8, h: c * between(1, 1.6), turn, soft: 0.018 + c * 0.2, shape: 'box', alpha: 1, glow: 0.4, ramp }),
        );
      }
    }

    /** Petals: paint on a pale wash. Night garden: the same hand, in light. */
    function strokes(night: boolean) {
      const { petals, warm, cool } = palette;
      const one = (c: string): Ramp => [c, c, c];
      const tones = night ? [warm, rand() < 0.45 ? cool : warm, [warm[0], warm[0], warm[1]] as Ramp] : [pick(petals), pick(petals), petals[0]].map(one);
      const glow = night ? 0.75 : 0;
      const k = 0.5 + s * 0.65;
      const some = (many: number) => Math.round(many * (0.4 + 0.6 * s));
      const petal = (x: number, y: number, size: number, turn: number, tone = pick(tones)) => {
        // now and then one's close to the eye, big and out of focus
        const near = rand() < (night ? 0.12 : 0.04);
        const z = near ? between(2.4, 4) : 1;
        add({
          x, y, turn,
          w: size * z, h: size * z * between(0.5, 0.85),
          soft: near ? 0.85 : between(0.12, night ? 0.6 : 0.4),
          shape: 'petal', alpha: near ? 0.4 : between(0.65, 1), glow, sway: between(0.012, 0.035), ramp: tone,
        });
      };
      const stroke = (x: number, y: number, w: number, h: number, turn: number, curve: number, alpha: number, tone = pick(tones), soft = 0.3) =>
        add({ x, y, w, h, turn, curve, soft, shape: 'stroke', alpha, glow, sway: 0.01, ramp: tone });

      // the ground it stains
      add({ x: at.x, y: at.y, w: 0.46 * k, h: 0.32 * k, turn: rand() * 3, soft: 0.98, shape: 'petal', alpha: night ? 0.4 * lit : 0.42, glow, sway: 0.01, ramp: night ? one(tones[1][0]) : tones[1] });

      if (entry.kind === 0) {
        // broad strokes, a gesture
        const lean = rand() * Math.PI;
        const bow = between(-0.35, 0.35);
        for (let i = 0; i < some(15); i++) {
          const off = between(-0.24, 0.24) * k, along = between(-0.12, 0.12) * k;
          stroke(
            at.x - Math.sin(lean) * off + Math.cos(lean) * along, at.y + Math.cos(lean) * off + Math.sin(lean) * along,
            between(0.1, 0.34) * k, between(0.008, 0.034) * k, lean + between(-0.22, 0.22), bow + between(-0.15, 0.15), between(0.45, 0.95), pick(tones), between(0.25, 0.6),
          );
        }
        for (let i = 0; i < 16; i++) {
          const a = rand() * 6.283, r = between(0.1, 0.4) * k;
          petal(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, between(0.008, 0.024), rand() * 3.14);
        }
      } else if (entry.kind === 1) {
        // a gust of petals
        const dir = rand() < 0.5 ? 1 : -1;
        for (let i = 0; i < some(80); i++) {
          const r = (0.03 + 0.42 * Math.pow(rand(), 0.75)) * k, a = rand() * 6.283;
          petal(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.85, between(0.009, 0.03) * (0.7 + k * 0.4), a + dir * 1.57 + between(-0.6, 0.6));
        }
      } else if (entry.kind === 2) {
        // grooves: long thin curves round a middle, broken up
        for (let i = 0; i < some(12); i++) {
          const r = (0.07 + 0.03 * i) * k, a = between(-0.9, 0.9) + (i % 2 ? Math.PI : 0) + n;
          const len = r * between(0.55, 0.95);
          stroke(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.8, len, between(0.003, 0.012), a + 1.57, 0.5 * (len / r), between(0.35, 0.9), pick(tones), 0.5);
        }
        for (let i = 0; i < some(26); i++) {
          const a = rand() * 6.283, r = between(0.02, 0.44) * k;
          petal(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, between(0.006, 0.02), a);
        }
      } else {
        // things that grew: stems, and what opened on them
        const stem = night ? cool : one(petals[petals.length - 1]);
        for (let i = 0; i < some(12); i++) {
          const x = at.x + between(-0.26, 0.26) * k, y = at.y + between(-0.14, 0.1) * k;
          const len = between(0.1, 0.24) * k, turn = 1.57 + between(-0.45, 0.45);
          stroke(x, y, len, between(0.004, 0.012), turn, between(-0.3, 0.3), 0.85, rand() < 0.7 ? stem : pick(tones), 0.35);
          const [tx, ty] = [x + Math.cos(turn) * len, y + Math.sin(turn) * len];
          if (rand() < 0.7) for (let j = 0; j < 5; j++) petal(tx + Math.cos(j * 1.257 + i) * 0.018, ty + Math.sin(j * 1.257 + i) * 0.018, between(0.011, 0.02), j * 1.257 + i, tones[0]);
        }
      }
    }
  });

  return { style, palette, marks: new Float32Array(out), count: out.length / STRIDE };
}
