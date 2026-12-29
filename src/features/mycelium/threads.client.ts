// The orbs look: the lines between projects, for the glass to draw
// (glass.client.ts). There's one line per connection and it's never swapped or
// redrawn: its two ends are held by the two orbs, so as a silo opens and its
// projects travel out, or home again, or you go from one silo to another, it
// stretches and bends with them. The drawing's own paths (<path class="thread">)
// are only used for the shape it settles into: one on the map (.web), one with
// the silo open (.bridge, .hyphae). Without WebGL those paths show instead.
import type { Strand } from './glass.client';
import { orbs } from './lib/orbs';
import { ringAt } from './lib/rings';

type Pt = { x: number; y: number };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

const N = 32; // steps along each line
/** seconds a silo's projects stay put once you've travelled on to another */
const LINGER = 1.8;

/** One end of a line: a project, a silo itself, or something small that
 * branches off a project (`stem`) once that's in its place. */
interface End {
  silo: string;
  name: string;
  home: Pt; // where it is on the map
  moon?: SVGGElement; // the orb that travels
  out: Pt; // and how far it goes
  p: number; // how far out it is, evenly (0 to 1), and eased
  e: number;
  off: Pt | null; // where it is mid-flight, from home
  stem?: End;
  bud?: SVGCircleElement;
  /** on a map that rolls out: how much of it has to be out to get here, 0 to 1 */
  past?: number;
  /** on a ring round it: which place (lib/rings.ts) */
  place?: number;
}
interface Tether {
  a: End;
  b: End;
  inks: Float32Array; // the two orbs' colours, two each
  map: Pt[]; // its shape on the map, and with a silo open
  open: Pt[];
  web?: SVGPathElement; // on the map at all?
  hit?: SVGPathElement; // what's clicked to travel along it
  alpha: number;
  near: number; // how much only the near end is in sight
  side: number; // which end that is
  n: number;
}

export function threads(root: HTMLElement) {
  const sample = (p: SVGPathElement): Pt[] => {
    const len = p.getTotalLength();
    return Array.from({ length: N + 1 }, (_, i) => p.getPointAtLength((len * i) / N)).map(({ x, y }) => ({ x, y }));
  };
  const nets = [...root.querySelectorAll<SVGSVGElement>('.net')].map((svg) => {
    const ends = new Map<string, End>();
    const place = (g: SVGGElement) => {
      const m = g.transform.baseVal.getItem(0).matrix;
      return { x: m.e, y: m.f };
    };
    const end = ([silo, name]: string[]): End => {
      const id = `${silo}/${name}`;
      if (!ends.has(id) && name.includes('#')) {
        const bud = svg.querySelector<SVGCircleElement>(`[data-bud="${CSS.escape(id)}"]`)!;
        const stem = end([silo, name.split('#')[0]]);
        // it starts out inside its orb
        const out = { x: stem.out.x + bud.cx.baseVal.value, y: stem.out.y + bud.cy.baseVal.value };
        const area = [...svg.querySelectorAll<SVGGElement>('.area')].find((g) => g.dataset.node === silo && g.dataset.name === stem.name);
        let past: number | undefined;
        if (area) {
          const [x, , w] = area.dataset.box!.split(' ').map(Number);
          const s = area.transform.baseVal.getItem(1).matrix.a;
          const right = place(area).x + (x + w) * s;
          past = (right - (place(bud.closest<SVGGElement>('.tip')!).x + bud.cx.baseVal.value)) / (w * s);
        }
        ends.set(id, { silo, name, home: stem.home, out, p: 0, e: 0, off: null, stem, bud, past, place: bud.dataset.place ? Number(bud.dataset.place) : undefined });
      } else if (!ends.has(id)) {
        const moon = [...svg.querySelectorAll<SVGGElement>('.moon')].find((m) => m.dataset.name === name && m.dataset.node === silo);
        const body = moon?.querySelector<SVGGElement>('.moon-body') ?? undefined;
        const [x, y] = body ? body.dataset.out!.split(' ').map(Number) : [0, 0];
        ends.set(id, { silo, name, home: place(moon ?? svg.querySelector<SVGGElement>(`.colony[data-node="${silo}"] .node`)!), moon: body, out: { x, y }, p: 0, e: 0, off: null });
      }
      return ends.get(id)!;
    };
    const list: Tether[] = [];
    // the map's first, then the silos', which are the same ones or its own
    for (const el of svg.querySelectorAll<SVGPathElement>('path.thread')) {
      const who: string[][] = JSON.parse(el.dataset.who!);
      const [a, b] = who.map(end);
      const inks = el.dataset.ends!.split(' ').flatMap((k) => [...rgb(orbs[k].line), ...rgb(orbs[k].fleck)]);
      const pts = sample(el);
      const web = !!el.closest('.web');
      const same = list.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
      const hit = el.closest('.bridge')?.querySelector<SVGPathElement>('.bridge-hit') ?? undefined;
      if (same) {
        same.open = same.a === a ? pts : pts.reverse();
        same.hit = hit;
        continue;
      }
      const straight = pts.map((_, i) => ({ x: mix(a.home.x, b.home.x, i / N), y: mix(a.home.y, b.home.y, i / N) }));
      list.push({ a, b, inks: new Float32Array(inks), map: web ? pts : straight, open: pts, web: web ? el : undefined, hit, alpha: 0, near: 0, side: 0, n: list.length });
    }
    const cores = new Map([...svg.querySelectorAll<SVGGElement>('.colony')].map((c) => [c.dataset.node!, place(c.querySelector<SVGGElement>('.node')!)]));
    return { svg, cores, ends: [...ends.values()], list, fresh: true, settled: false };
  });

  /** the small ones, where they are now: for orbs.client.ts to paint */
  const buds: { el: SVGCircleElement; x: number; y: number; r: number; grown: number }[] = [];
  /** every orb that comes out of another, by its path (lib/petals.ts): how far
   * from that one's middle it is, and its radius, in page pixels */
  const parted = new Map<string, { x: number; y: number; r: number }>();
  /** Decamp Mag's orb, off across its map (sunmap.client.ts): how far from its place */
  const ride = new Map<string, Pt>();
  /** how much of an open project's map has rolled out (sunmap.client.ts) */
  const roll = { out: 0 };
  /** and how far each project's got to its place, 0 to 1 */
  const arrived = new Map<string, number>();
  let clock = 0;
  let focus = '', since = 0;
  /** in page pixels from the window's corner */
  const draw = (dt: number) => {
    const lines: Strand[] = [];
    buds.length = 0;
    parted.clear();
    clock += dt;
    const net = nets.find((n) => n.svg.checkVisibility());
    nets.forEach((n) => n !== net && (n.fresh = true));
    if (!net) return lines;
    const now = root.classList.contains('focused') ? (net.svg.querySelector<SVGGElement>('.colony.open')?.dataset.node ?? '') : '';
    since = now === focus ? since + dt : 0;
    focus = now;
    const jump = net.fresh || !dt; // no moving there: be there
    net.fresh = false;
    const intro = root.classList.contains('intro');
    let moving = false;

    // where the orbs are
    for (const o of net.ends) {
      if (!o.moon && !o.stem) o.off = ride.get(o.silo) ?? null;
      if (!o.moon) continue;
      const to = o.silo === focus ? 1 : 0;
      const t = getComputedStyle(o.moon).transform;
      o.off = null;
      if (jump) o.p = o.e = to;
      else if (t !== 'none' && !(focus && !to)) {
        const m = new DOMMatrixReadOnly(t);
        o.off = { x: m.e, y: m.f };
        if (to || o.e) o.e = Math.min(1, Math.max(0, (m.e * o.out.x + m.f * o.out.y) / (o.out.x ** 2 + o.out.y ** 2 || 1)));
        o.p = 0.5 - Math.sin(Math.asin(1 - 2 * o.e) / 3); // (smooth, backwards)
        moving = true;
      } else if (o.p !== to && (to || !focus || since > LINGER)) {
        o.e = smooth((o.p = toward(o.p, to, dt / 0.9)));
        moving = true;
      }
    }

    const m = net.svg.getScreenCTM()!;
    // the one picked on the page: only its small ones are out
    const opens = new Set([...net.svg.querySelectorAll<SVGGElement>('.rings, .area')].map((g) => `${g.dataset.node}/${g.dataset.name}`));
    const picked = root.querySelector<HTMLElement>('.focus:not([hidden]) details[open]')?.dataset.drop;
    for (const o of net.ends) {
      if (!o.moon) continue;
      const at = o.off ?? { x: o.out.x * o.e, y: o.out.y * o.e };
      const core = net.cores.get(o.silo)!;
      const r = o.moon.querySelector('circle')!.r.baseVal.value * mix(1, Number(o.moon.dataset.out!.split(' ')[2]), o.e);
      arrived.set(`${o.silo}/${o.name}`, o.p);
      parted.set(`${o.silo}/${o.name}`, { x: (o.home.x + at.x - core.x) * m.a, y: (o.home.y + at.y - core.y) * m.d, r: r * m.a });
    }
    for (const o of net.ends) {
      if (!o.stem || !o.bud) continue;
      // out once its orb has arrived, and back in as it leaves
      const s = o.stem;
      const to = s.silo === focus && s.p > 0.97 && o.name.startsWith(`${picked}#`) && (o.past === undefined || roll.out > o.past) ? 1 : 0;
      if (o.p !== to) moving = true;
      o.p = jump ? to : toward(o.p, to, dt / (to ? (o.past === undefined ? 1.1 : 0.7) : 0.35));
      o.e = 1 - (1 - o.p) ** 3;
      const at = s.off ?? { x: s.out.x * s.e, y: s.out.y * s.e };
      // (on a map it comes up where it is, once the map's got there)
      const rel = o.past !== undefined
        ? { x: o.out.x - s.out.x, y: o.out.y - s.out.y }
        : o.place === undefined
        ? { x: (o.out.x - s.out.x) * o.e, y: (o.out.y - s.out.y) * o.e }
        : ringAt(0, o.place, Number(net.svg.querySelector<SVGGElement>('.rings')!.dataset.r), o.e, clock);
      o.off = { x: at.x + rel.x, y: at.y + rel.y };
      // (its petals are still in its orb until then, and leave as it comes up)
      const gone = o.past === undefined ? 1 : o.e;
      parted.set(`${o.silo}/${o.name}`, { x: rel.x * gone * m.a, y: rel.y * gone * m.d, r: o.bud.r.baseVal.value * m.a * (0.3 + 0.7 * o.e) });
      if (o.p > 0) buds.push({ el: o.bud, x: (o.home.x + o.off.x) * m.a + m.e, y: (o.home.y + o.off.y) * m.d + m.f, r: o.bud.r.baseVal.value * m.a, grown: o.e });
    }
    for (const l of net.list) {
      const ours = l.a.silo === focus || l.b.silo === focus;
      const cross = l.a.silo !== l.b.silo;
      // (Decamp Mag's orb is the sun over its map: nothing's tied to that)
      const sun = focus === 'decamp' && [l.a, l.b].some((o) => o.silo === 'decamp' && !o.moon && !o.stem);
      // (with Music's rings or Studios' map open, only what came out of it is still here)
      const alone = focus && picked && !l.b.stem && opens.has(`${focus}/${picked}`);
      // (with a silo open, only what joins two orbs you can see: one to another silo
      // stays on its orbs as you go in, fading as it does)
      const want = intro || sun || alone ? 0 : focus ? (ours && !cross ? 1 : 0) : l.web ? 1 : 0;
      const side = l.b.silo === focus ? 1 : 0;
      const wasNear = l.near, wasAlpha = l.alpha;
      // (on the way in it draws itself out along its path instead)
      l.alpha = jump || (want && l.web && !focus && !l.near && l.alpha === 0) ? want : toward(l.alpha, want, dt / (cross && focus ? 1.1 : 0.7));
      l.near = jump ? (focus && cross ? 1 : 0) : toward(l.near, focus && cross && ours ? 1 : focus ? l.near : 0, dt / 0.9);
      if (cross && ours) l.side = jump || !wasNear ? side : toward(l.side, side, dt / 1.5);
      if (l.near !== wasNear || l.alpha !== wasAlpha || (cross && ours && l.side !== side)) moving = true;

      const [ea, eb] = [l.a.moon ? l.a.e : l.b.e, l.b.moon ? l.b.e : l.a.e];
      // one that's only there with its silo open is drawn out by its orb
      const alpha = l.b.stem ? smooth(Math.min(1, l.b.p * 4)) : smooth(l.alpha) * (l.web ? 1 : smooth(Math.min(1, Math.max(ea, eb) * 2.5)));
      if (alpha < 0.01) continue;
      const dash = l.web ? parseFloat(getComputedStyle(l.web).strokeDashoffset) || 0 : 0;
      const t1 = Math.min(1, 1 - dash);
      if (t1 < 0.01) continue;

      // each end sits on its orb; between them it leans from one shape to the other
      const [A, B, C, D] = [l.map[0], l.map[N], l.open[0], l.open[N]];
      const shift = (o: End, e: number, from: Pt, to: Pt): Pt =>
        o.off ? { x: o.off.x + e * (to.x - from.x - o.out.x), y: o.off.y + e * (to.y - from.y - o.out.y) } : { x: e * (to.x - from.x), y: e * (to.y - from.y) };
      const da = shift(l.a, ea, A, C), db = shift(l.b, eb, B, D);
      const pts = new Float32Array((N + 1) * 2);
      const local: Pt[] = [];
      let len = 0;
      for (let i = 0; i <= N; i++) {
        const t = i / N, e = mix(ea, eb, t);
        const bend = (k: 'x' | 'y') => l.map[i][k] + mix(da[k], db[k], t) + e * (l.open[i][k] - l.map[i][k] - mix(C[k] - A[k], D[k] - B[k], t));
        const p = { x: bend('x'), y: bend('y') };
        local.push(p);
        pts[i * 2] = p.x * m.a + m.e;
        pts[i * 2 + 1] = p.y * m.d + m.f;
        if (i) len += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      }
      if (l.hit && focus && ours && !moving && !net.settled) l.hit.setAttribute('d', `M${local.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`);
      lines.push({ pts, len, inks: l.inks, t1, alpha, near: smooth(l.near), v: smooth(l.side), reach: Math.min(0.9, (400 * m.a) / len), turn: clock * 0.13 + l.n * 1.9, n: l.n });
    }
    net.settled = !moving;
    return lines;
  };
  return Object.assign(draw, { buds, parted, ride, roll, arrived, time: () => clock });
}
