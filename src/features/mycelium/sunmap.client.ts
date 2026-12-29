// Decamp Mag's page: its orb is the sun, always above the map. It crosses from
// east to west through the country's day and drifts back, pale, overnight. The
// land is lit by where daylight really falls at that hour, and where it's dark
// it's the country from space at night (assets/us-night-*.webp), all of it in
// round dots (usdots.client.ts).
import { usDots, WHOLE, type Piece } from './usdots.client';

const RAD = Math.PI / 180;
const LAT = 39, LON = -98; // the middle of the country
const smooth = (x: number) => x * x * (3 - 2 * x);

// Some places on the drawn map (its own 975x610 box) to measure the daylight at.
const SPOTS: [lat: number, lon: number, x: number, y: number][] = [
  [47, -68, 927, 52],
  [42, -72, 896, 179],
  [35, -77, 846, 355],
  [27, -81, 802, 548],
  [31, -90, 614, 477],
  [46, -90, 593, 135],
  [39, -98, 463, 298],
  [28, -98, 458, 549],
  [48, -104, 376, 88],
  [33, -108, 272, 421],
  [41, -112, 228, 230],
  [47, -122, 99, 61],
  [37, -121, 55, 285],
  [34, -118, 91, 365],
];

/** The sun at an hour on the visitor's clock: how far it's tilted north, and
 * the longitude it's over. */
function sunOver(hour: number) {
  const now = new Date();
  const day = (now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 864e5;
  const tilt = -23.45 * Math.cos((2 * Math.PI * (day + 10)) / 365);
  const lon = (12 - hour - now.getTimezoneOffset() / 60) * 15;
  return { tilt, lon };
}

/** Where it is over the map, in the map's own box. */
function pathAt(hour: number) {
  const { tilt, lon } = sunOver(hour);
  const half = Math.acos(-Math.tan(LAT * RAD) * Math.tan(tilt * RAD)) / RAD + 27; // from the first coast's dawn to the last one's dusk, in degrees each side
  const past = ((((LON - lon + 180) % 360) + 360) % 360) - 180; // since noon in the middle
  const day = Math.abs(past) <= half;
  const a = Math.PI * (day ? (past + half) / (2 * half) : 1 + ((past - half + 360) % 360) / (360 - 2 * half));
  return { x: 478 + 461 * Math.cos(a), y: -8 - 26 * Math.abs(Math.sin(a)) };
}

/** The land's colour by how high the sun stands there, from 18 degrees below
 * the horizon (0) to 18 above (1). */
const LAND: [at: number, r: number, g: number, b: number, a: number][] = [
  [0, 66, 82, 134, 0.88],
  [0.32, 60, 72, 128, 0.86],
  [0.42, 42, 40, 92, 0.7],
  [0.48, 168, 88, 127, 0.46],
  [0.54, 255, 141, 92, 0.5],
  [0.68, 255, 208, 132, 0.58],
  [1, 250, 214, 142, 0.62],
];
const share = (deg: number) => Math.min(1, Math.max(0, (deg + 18) / 36));
/** `over`: laid over the picture of the land by day, so much thinner in full sun */
const colour = (at: number, over: boolean) => {
  const i = Math.min(LAND.length - 2, Math.max(0, LAND.findIndex((l) => l[0] >= at) - 1));
  const [p, q] = [LAND[i], LAND[i + 1]];
  const t = (at - p[0]) / (q[0] - p[0]);
  const [r, g, b, a] = [1, 2, 3, 4].map((k) => p[k] + (q[k] - p[k]) * t);
  return `rgb(${r.toFixed(0)} ${g.toFixed(0)} ${b.toFixed(0)} / ${(over ? a * (1 - 0.86 * smooth(Math.min(1, Math.max(0, (at - 0.5) / 0.4)))) : a).toFixed(3)})`;
};
/** the photo's all there below the first, and gone by the second */
const ON = 0.33, OFF = 0.5;

const heightAt = (hour: number, la: number, lo: number) => {
  const { tilt, lon } = sunOver(hour);
  return Math.asin(Math.sin(la * RAD) * Math.sin(tilt * RAD) + Math.cos(la * RAD) * Math.cos(tilt * RAD) * Math.cos((lo - lon) * RAD)) / RAD;
};

/** The sun's height over the drawn map, as a slope: where it's 18 degrees
 * under the horizon and where it's 18 over, a straight line between. */
function slopeAt(hour: number) {
  const high = SPOTS.map(([la, lo]) => heightAt(hour, la, lo));
  const mean = (f: (i: number) => number) => SPOTS.reduce((t, _, i) => t + f(i), 0) / SPOTS.length;
  const [mx, my, mh] = [mean((i) => SPOTS[i][2]), mean((i) => SPOTS[i][3]), mean((i) => high[i])];
  const X = (i: number) => SPOTS[i][2] - mx, Y = (i: number) => SPOTS[i][3] - my, H = (i: number) => high[i] - mh;
  const cov = (f: typeof X, g: typeof X) => mean((i) => f(i) * g(i));
  const xx = cov(X, X), yy = cov(Y, Y), xy = cov(X, Y), xh = cov(X, H), yh = cov(Y, H);
  const det = xx * yy - xy * xy;
  const gx = (xh * yy - yh * xy) / det, gy = (yh * xx - xh * xy) / det;
  const g2 = Math.max(1e-5, gx * gx + gy * gy);
  const end = (deg: number) => [mx + (gx * (deg - mh)) / g2, my + (gy * (deg - mh)) / g2] as const;
  return { from: end(-18), to: end(18) };
}

// Alaska and Hawaii, tucked in under the rest: lit on their own.
const INSETS = [
  { lat: 63, lon: -152, edge: [[-60, 445], [190, 445], [190, 505], [224, 505], [224, 645], [-60, 645]] },
  { lat: 20.8, lon: -157, edge: [[224, 515], [354, 515], [354, 645], [224, 645]] },
] as const;
const trace = (g: CanvasRenderingContext2D, edge: readonly (readonly [number, number])[]) => (edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), g.closePath());

export function sunMap(root: HTMLElement) {
  const nets = [...root.querySelectorAll<SVGSVGElement>('.net')].flatMap((svg) => {
    const node = svg.querySelector<SVGGElement>('.colony[data-node="decamp"] .node');
    const land = svg.querySelector<SVGUseElement>('.colony[data-node="decamp"] .backdrop');
    if (!node || !land) return [];
    const at = node.transform.baseVal.getItem(0).matrix;
    const [move, scale] = [0, 1].map((i) => land.transform.baseVal.getItem(i).matrix);
    return { svg, node, land, x: move.e - at.e, y: move.f - at.f, ox: move.e, oy: move.f, s: scale.a };
  });
  const land = new Path2D(document.querySelector('#usmap path')!.getAttribute('d')!);
  // NASA's pictures (scripts/us-photos.mjs), night then day, for the dots to be
  // made from. They're half a megabyte each, so they're fetched in a quiet moment
  // once they're past the way in, or when the map's first drawn.
  const srcs = document.querySelector<SVGGElement>('#usmap')!.dataset.photos!.split('|');
  const quiet = (does: () => void) => void (window.requestIdleCallback ?? setTimeout)(does);
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData; // (only if they go there)
  /** some land to draw: its shape, its pictures, its dots */
  const ground = (land: Path2D, srcs: string[], of: Piece) => {
    const [night, day] = [new Image(), new Image()];
    const dots = usDots(day, night, land, of);
    const load = () => {
      if (night.src) return;
      // (the whole country's a lot to measure, so that's done before it's opened)
      if (of === WHOLE) Promise.all([night, day].map((i) => new Promise((ok, no) => ((i.onload = ok), (i.onerror = no))))).then(() => quiet(() => dots.ahead(innerWidth / of.w).catch(() => {})), () => {});
      night.src = srcs[0];
      day.src = srcs[1];
    };
    if (!saving) root.classList.contains('intro') ? root.addEventListener('myc-in', () => quiet(load), { once: true }) : quiet(load);
    const ready = () => [night, day].every((i) => i.complete && i.naturalWidth > 0);
    return { land, of, load, ready, dots };
  };
  const whole = ground(land, srcs, WHOLE);
  // The area Studios opens into: a closer look at the same map.
  const areas = [...root.querySelectorAll<SVGGElement>('.area')].map((g) => {
    const [x, y, w, h] = g.dataset.box!.split(' ').map(Number);
    return { g, svg: g.ownerSVGElement!, path: `${g.dataset.node}/${g.dataset.name}`, name: g.dataset.area!.toLowerCase(), of: { x, y, w, h, fine: 8, cell: (s: number) => (s < 12 ? 0.375 : 0.25), close: true } };
  });
  const near = new Map<string, ReturnType<typeof ground>>();
  for (const s of areas) {
    if (near.has(s.name)) continue;
    near.set(s.name, ground(new Path2D(s.g.querySelector('path')!.getAttribute('d')!), document.querySelector<SVGGElement>('#usmap')!.dataset[s.name]!.split('|'), s.of));
  }
  const [dusk, sheet] = [document.createElement('canvas'), document.createElement('canvas')];
  const dg = dusk.getContext('2d')!;
  const sg = sheet.getContext('2d')!;
  let slope = slopeAt(12);
  let lit: { hour: number; of: unknown[] } = { hour: -99, of: [] }; // what `sheet` was last drawn for

  /** the land; `m` is the drawing's own place on this canvas */
  const paint = (g: CanvasRenderingContext2D, m: DOMMatrix, hour: number) => {
    const n = nets.find((n) => n.svg.checkVisibility());
    if (!n) return;
    const fade = Number(getComputedStyle(n.land).opacity) * (getComputedStyle(n.land).visibility === 'hidden' ? 0 : 1);
    if (fade < 0.01) return;
    g.save();
    g.globalAlpha = fade;
    g.setTransform(m.translate(n.ox, n.oy).scale(n.s));
    if (light(g, whole, hour)) g.setTransform(1, 0, 0, 1, 0, 0), g.drawImage(sheet, 0, 0);
    g.restore();
  };

  const WAIT = 0.3; // (the view's on its way there first)
  let wound = 0, out = 0; // how far the area's rolled out
  let now: (typeof areas)[number] | undefined; // and which
  /** one frame of it. `there`: its orb's in its place. How much of it there is, 0 to 1. */
  const unroll = (dt: number, there: (path: string) => boolean) => {
    const d = root.querySelector<HTMLElement>('.focus:not([hidden]) details[data-drop][open]');
    const path = root.classList.contains('focused') && d ? `${d.closest<HTMLElement>('.focus')!.dataset.pillar}/${d.dataset.drop}` : '';
    const open = areas.find((s) => s.path === path && s.svg.checkVisibility());
    if (open) now = open;
    const to = !!open && there(path);
    wound = dt ? Math.min(1, Math.max(0, wound + (to ? dt / 2.1 : -dt / 0.5))) : Number(to);
    out = Math.max(0, (wound - WAIT) / (1 - WAIT));
    areas.forEach((s) => s.g.classList.toggle('on', s === open && out > 0.5));
    return { out, far: smooth(out) };
  };
  /** the area, rolling out to the left from its orb, like a paper map */
  const paintArea = (g: CanvasRenderingContext2D, m: DOMMatrix, hour: number) => {
    if (!now || !out) return;
    const [move, scale] = [0, 1].map((i) => now!.g.transform.baseVal.getItem(i).matrix);
    g.save();
    g.setTransform(m.translate(move.e, move.f).scale(scale.a));
    slope = slopeAt(hour);
    if (light(g, near.get(now.name)!, hour)) {
      const at = g.getTransform();
      const { x, y, w, h } = now.of;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (out === 1) g.drawImage(sheet, 0, 0);
      else {
        const pad = at.a; // (the lights spill over the edge a little)
        const [right, top, wide, tall] = [Math.round(at.e + (x + w) * at.a + pad), Math.floor(at.f + y * at.d - pad), w * at.a + 2 * pad, Math.ceil(h * at.d + 2 * pad)];
        // flat as far as `edge`; the rest's still on the roll, which gets thinner as it goes
        const e = smooth(out);
        const R = wide * 0.085 * Math.sqrt(1 - e) + 0.5;
        const flat = Math.round((wide + R) * e - R * (1 - e));
        const edge = right - flat;
        if (flat > 0) g.drawImage(sheet, edge, top, flat, tall, edge, top, flat, tall);
        // the roll: round the far side and back over the top, a sliver at a time
        const N = 26;
        const from = Math.max(0, flat);
        for (let i = 0; i < N; i++) {
          const [a, b] = [(i / N) * Math.PI, ((i + 1) / N) * Math.PI];
          const [sa, sb] = [from + a * R, from + b * R];
          if (sa >= wide) break;
          const [xa, xb] = [right - from - Math.sin(a) * R, right - from - Math.sin(b) * R];
          const left = Math.min(xa, xb), thin = Math.abs(xb - xa) + 0.6;
          // (it lifts towards you, so it's a touch bigger, and dimmer where it turns away)
          const up = ((1 - Math.cos(b)) / 2) * R * 0.22;
          g.globalAlpha = Math.min(1, e * 8) * (0.5 + 0.5 * Math.abs(Math.cos((a + b) / 2)));
          g.drawImage(sheet, right - sb, top, sb - sa, tall, left, top - up, thin, tall + 2 * up);
        }
      }
    }
    g.restore();
  };

  /** the land with the light on it, onto `sheet`; `g` has its place, and gets a
   * plain one while the pictures aren't here yet (then it says no) */
  const light = (g: CanvasRenderingContext2D, { land, load, ready, dots, of }: ReturnType<typeof ground>, hour: number) => {
    const insets = INSETS.map((i) => share(heightAt(hour, i.lat, i.lon)));
    const within = (g: CanvasRenderingContext2D, i: number, draw: () => void) => {
      g.save();
      g.beginPath();
      trace(g, INSETS[i].edge);
      g.clip();
      draw();
      g.restore();
    };
    const rest = (g: CanvasRenderingContext2D, draw: () => void) => {
      g.save();
      g.beginPath();
      g.rect(-100, -100, 1200, 900);
      for (const { edge } of INSETS) trace(g, edge);
      g.clip('evenodd');
      draw();
      g.restore();
    };
    // the light on the land: gold, then orange, then dusk
    const wash = (g: CanvasRenderingContext2D, over: boolean) => {
      const fill = g.createLinearGradient(...slope.from, ...slope.to);
      for (const l of LAND) fill.addColorStop(l[0], colour(l[0], over));
      rest(g, () => ((g.fillStyle = fill), g.fillRect(0, 0, 975, 610)));
      INSETS.forEach((_, i) => within(g, i, () => ((g.fillStyle = colour(insets[i], over)), g.fillRect(-60, 0, 1100, 640))));
    };
    load();
    if (!ready()) {
      if (of.close) return false; // (it'd have hard edges)
      g.clip(land);
      wash(g, false);
      return false;
    }
    // On sheets of their own, at the screen's own pixels: the ground's dots with
    // the light on them, then the cities' dots where it's dark.
    const at = g.getTransform();
    const { width: w, height: h } = g.canvas;
    const pics = dots(at.a, devicePixelRatio);
    // (the light only creeps along: what's on the sheet still stands, unless the
    // map's moved or it's half a minute later)
    const same = [land, pics, w, h, at.a, at.d, at.e, at.f];
    if (Math.abs(hour - lit.hour) < 1 / 120 && same.every((v, i) => v === lit.of[i])) return true;
    lit = { hour, of: same };
    for (const [c, q] of [[sheet, sg], [dusk, dg]] as const) {
      if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'source-over';
      q.clearRect(0, 0, w, h);
      q.setTransform(at);
      q.imageSmoothingQuality = 'high';
    }
    const put = (g: CanvasRenderingContext2D, pic: HTMLCanvasElement) => g.drawImage(pic, of.x, of.y, pic.width / pics.scale, pic.height / pics.scale);
    put(sg, pics.day);
    sg.globalCompositeOperation = 'source-atop';
    wash(sg, true);
    sg.globalCompositeOperation = 'source-over';
    put(dg, pics.night);
    dg.globalCompositeOperation = 'destination-in';
    const mask = dg.createLinearGradient(...slope.from, ...slope.to);
    for (let i = 0; i <= 8; i++) mask.addColorStop(ON + ((OFF - ON) * i) / 8, `rgb(0 0 0 / ${1 - smooth(i / 8)})`);
    dg.fillStyle = mask;
    dg.fillRect(-20, -20, 1015, 650);
    rest(sg, () => (sg.setTransform(1, 0, 0, 1, 0, 0), sg.drawImage(dusk, 0, 0)));
    if (of === WHOLE) INSETS.forEach((_, i) => {
      const dark = smooth(Math.min(1, Math.max(0, (OFF - insets[i]) / (OFF - ON))));
      if (dark > 0.01) within(sg, i, () => ((sg.globalAlpha = dark), put(sg, pics.night)));
    });
    return true;
  };

  /** the cities' names sit on the picture, so they're light whatever the sky's doing */
  const dark = (el: Element) => (p > 0.5 && !!el.closest('.colony[data-node="decamp"] .tip')) || el.matches('.on-map');

  let p = root.querySelector('.colony.open[data-node="decamp"]') ? 1 : 0;

  /** `ride`: how far the orb is from its place, for the lines. `k`: 0 to 1, how much it's the sun. */
  const move = (hour: number, dt: number) => {
    const open = root.classList.contains('focused') && !!root.querySelector('.colony.open[data-node="decamp"]');
    p = dt ? Math.min(1, Math.max(0, p + (open ? dt / 1.4 : -dt / 0.85))) : Number(open);
    const k = smooth(p);
    if (!k) {
      nets.forEach((n) => n.node.style.translate && (n.node.style.translate = ''));
      return { k, ride: null };
    }
    const at = pathAt(hour);
    let ride: { x: number; y: number } | null = null;
    for (const n of nets) {
      const d = { x: (n.x + at.x * n.s) * k, y: (n.y + at.y * n.s) * k };
      n.node.style.translate = `${d.x.toFixed(2)}px ${d.y.toFixed(2)}px`;
      if (n.svg.checkVisibility()) ride = d;
    }
    slope = slopeAt(hour);
    return { k, ride };
  };
  return { move, paint, dark, unroll, paintArea };
}
