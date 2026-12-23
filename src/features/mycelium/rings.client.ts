// Music's rings (the orbs look; lib/rings.ts). Picked, its orb comes to the
// middle and rings of small ones unwind out of it: a painted orb for each
// signing, and pale glass for every place still open. Point at a signing, or at
// its row on the page, and the orb in the middle says who it is.
import { find } from '@shared/lib/eggs';
import { caption } from './smalls.client';
import { OPEN, RINGS, TAKEN, ringAt } from './lib/rings';

interface Small { x: number; y: number; r: number; grown: number }
interface Tools {
  /** paints one orb, in canvas pixels; returns nothing */
  orb: (holds: string, x: number, y: number, r: number, alpha: number, shift: number, loud: number) => void;
  /** four plain ones side by side, each `size` square, to copy */
  plain: (size: number) => CanvasImageSource;
}

export function rings(root: HTMLElement) {
  const all = [...root.querySelectorAll<SVGGElement>('.rings')].map((g) => {
    const { node, name } = g.dataset as Record<string, string>;
    const svg = g.ownerSVGElement!;
    const tip = [...svg.querySelectorAll<SVGGElement>(`.colony[data-node="${node}"] .tip`)].find((t) => t.dataset.name === name)!;
    const hits = [...g.querySelectorAll<SVGCircleElement>('.ring-hit')].map((el) => ({
      el,
      text: el.nextElementSibling as SVGTextElement,
      ring: Number(el.dataset.ring),
      place: Number(el.dataset.place),
      holds: el.dataset.holds!,
      bud: el.dataset.bud,
      name: el.dataset.name!,
      on: 0,
    }));
    return { g, svg, node, name, hits, r: Number(g.dataset.r), says: tip.querySelector('.tip-label tspan')!, core: svg.querySelector<SVGGElement>(`.colony[data-node="${node}"] .node`)! };
  });
  let hot = ''; // the signing pointed at
  const met = new Set<string>();
  const point = (to: string) => {
    hot = to;
    if (to && !met.has(to) && met.add(to).size === new Set(all[0].hits.map((h) => h.holds)).size) find('roll-call');
    for (const a of all) {
      const text = a.hits.find((h) => h.holds === to)?.name ?? a.name;
      if (a.says.textContent !== text) a.says.textContent = text;
    }
  };
  for (const a of all) for (const h of a.hits) {
    h.el.addEventListener('pointerenter', () => point(h.holds));
    h.el.addEventListener('pointerleave', () => point(''));
    h.el.addEventListener('focus', () => point(h.holds));
    h.el.addEventListener('blur', () => point(''));
  }
  // and the rows on the page
  root.querySelectorAll<HTMLElement>('.drop-list > li[data-holds]').forEach((li) => {
    li.addEventListener('pointerenter', () => point(li.dataset.holds!));
    li.addEventListener('pointerleave', () => point(''));
  });

  const shown = RINGS.map(() => 1); // a ring's list open on the page: the others step back
  let p = 0; // how far out they all are
  const LONG = 1.9;
  /** `at`: page to canvas pixels. `middle`: how far the orb is from its silo's, in page pixels. */
  return (g: CanvasRenderingContext2D, dt: number, time: number, mouse: { x: number; y: number }, lead: number, dpr: number,
    lines: { parted: Map<string, { x: number; y: number }>; arrived: Map<string, number>; buds: (Small & { el: Element })[] }, tools: Tools) => {
    const a = all.find((a) => a.svg.checkVisibility());
    if (!a) return;
    const path = `${a.node}/${a.name}`;
    const picked = root.classList.contains('focused') && root.querySelector<HTMLElement>('.focus:not([hidden]) details[open]')?.dataset.drop === a.name;
    const on = picked && (lines.arrived.get(path) ?? 0) > 0.97;
    p = dt ? Math.min(1, Math.max(0, p + (on ? dt / LONG : -dt / 0.5))) : Number(on);
    all.forEach((b) => b.g.classList.toggle('on', on));
    if (!on && hot) point('');
    if (!p) return;

    const ring = root.querySelector<HTMLElement>(`#focus-${a.node} details[open] details[open][data-ring]`)?.dataset.ring;
    shown.forEach((v, k) => (shown[k] += ((ring === undefined || Number(ring) === k ? 1 : 0.3) - v) * (dt ? Math.min(1, dt * 6) : 1)));
    const m = a.svg.getScreenCTM()!;
    const core = a.core.transform.baseVal.getItem(0).matrix;
    const off = lines.parted.get(path) ?? { x: 0, y: 0 };
    const X = core.e * m.a + m.e + off.x, Y = core.f * m.d + m.f + off.y; // the middle, in the window
    const unit = a.r * m.a;
    const out = (ring: number, place: number) => {
      const u = Math.min(1, Math.max(0, (p * LONG - ring * 0.28 - (place / RINGS[ring].places) * 0.35) / 0.95));
      return 1 - (1 - u) ** 3;
    };

    // the open places
    const taken = new Set(a.hits.map((h) => `${h.ring}/${h.place}`));
    const names: { x: number; y: number; w: number }[] = []; // (no open places under those)
    a.hits.forEach((h) => {
      const q = ringAt(h.ring, h.place, unit, 1, time);
      names.push({ x: X + q.x, y: Y + q.y + unit * TAKEN + 13, w: h.name.length * 3.6 + 5 });
    });
    const S = Math.ceil(unit * OPEN * 1.8 * dpr) * 2 + 4;
    const pic = tools.plain(S);
    RINGS.forEach((ring, k) => {
      for (let i = 0; i < ring.places; i++) {
        if (taken.has(`${k}/${i}`)) continue;
        const e = out(k, i);
        if (e < 0.02) continue;
        const q = ringAt(k, i, unit, e, time);
        const x = X + q.x, y = Y + q.y;
        const under = Math.max(...names.map((n) => Math.min(1, Math.max(0, 1 - (Math.max(Math.abs(x - n.x) - n.w, Math.abs(y - n.y) - 7) - 3) / 8))));
        // they swell as the pointer goes by, and a slow breath runs outwards
        const near = Math.exp(-((x - mouse.x) ** 2 + (y - mouse.y) ** 2) / (unit * 0.55) ** 2);
        const breath = 0.5 + 0.5 * Math.sin(time * 0.9 - k * 1.1 + (i / ring.places) * Math.PI * 4);
        const size = (S * (0.3 + 0.7 * e) * (1 + 0.1 * breath + 0.6 * near)) / 1.8;
        g.globalAlpha = (1 - under) * shown[k] * Math.min(1, e * 1.5) * Math.min(1, 0.62 - k * 0.1 + 0.14 * breath + 0.4 * near);
        g.drawImage(pic, (i % 4) * S, 0, S, S, x * dpr - size / 2, (y + lead) * dpr - size / 2, size, size);
      }
    });
    // the signings
    a.hits.forEach((h, i) => {
      h.on += ((hot === h.holds ? 1 : 0) - h.on) * Math.min(1, dt * 7);
      const bud = h.bud ? lines.buds.find((b) => (b.el as SVGElement).dataset.bud === h.bud) : undefined;
      const e = h.bud ? (bud?.grown ?? 0) : out(h.ring, h.place);
      if (e < 0.02) return;
      const q = ringAt(h.ring, h.place, unit, e, time);
      const [x, y] = bud ? [bud.x, bud.y] : [X + q.x, Y + q.y];
      const r = unit * TAKEN * (0.3 + 0.7 * e) * (1 + 0.22 * h.on);
      tools.orb(h.holds, x, y, r, Math.min(1, e * 3) * Math.max(shown[h.ring], h.on), 1.7 * (i + 1), 0.14 * h.on);
      h.el.setAttribute('cx', (q.x / m.a).toFixed(1));
      h.el.setAttribute('cy', (q.y / m.a).toFixed(1));
      caption(h.text, q.x / m.a, q.y / m.a, r / m.a, m.a);
      h.text.style.opacity = Math.max(shown[h.ring], h.on).toFixed(2);
    });
    g.globalAlpha = 1;
  };
}
