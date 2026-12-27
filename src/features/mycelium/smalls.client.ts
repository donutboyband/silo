// The small orbs that branch off a project (the orbs look): a name under each,
// always the same size on screen however close in we are. One with a list of its
// own (Campaigns) opens in turn: it goes to the left of the space, its own orbs
// line up down its right, and out of each comes a banner: a sneak peek of that
// one. The stack scrolls (and goes round and round). threads.client.ts says where the small ones are, orbs.client.ts
// paints them.

/** the one that's open: its radius and its middle, in shares of the space it's in */
export const DEEP = { r: 0.076, x: 0.105 };
/** its stack, in shares of its radius: how far off the line of orbs is, and for
 * the one in front and for the rest, how big the orb and how tall the banner */
const LINE = 2.05, ORB = [0.54, 0.34], TALL = [2.35, 1.4], GAP = 0.2;
/** PLACEHOLDER: the colours each campaign's painted in (lib/orbs.ts) */
const PAINT = ['portrait', 'linernotes', 'maison', 'quarter-millie-martini', 'decamp'];
const smooth = (t: number) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));

export interface Kid {
  holds: string; key: string; name: string;
  x: number; y: number; r: number; alpha: number; on: number; shift: number;
  /** its banner: how long it's come out, how long it'll be, how tall; `front`: 1 for the one in front */
  wide: number; full: number; tall: number; front: number;
}

interface Bud { el: SVGCircleElement; x: number; y: number; r: number; grown: number }
interface Lines { buds: Bud[]; parted: Map<string, { x: number; y: number; r: number }> }

/** the one that's open in its turn: `recording/The Label#0` */
export function deepIn(root: ParentNode): string | undefined {
  const d = root.querySelector<HTMLElement>('.focus:not([hidden]) details[data-drop][open] details[data-entry][open]');
  return d ? `${d.closest<HTMLElement>('.focus')!.dataset.pillar}/${d.closest<HTMLElement>('[data-drop]')!.dataset.drop}#${d.dataset.entry}` : undefined;
}

/** puts a name under its orb: x, y and r in the drawing's units, `px` how many pixels one is */
export function caption(text: SVGTextElement, x: number, y: number, r: number, px: number) {
  const small = innerWidth < 700; // (a phone)
  text.style.fontSize = `${((small ? 9 : 11.5) / px).toFixed(2)}px`;
  if (text.classList.contains('on-map')) {
    // to one side, its two lines level with the orb
    const side = text.getAttribute('text-anchor') === 'end' ? -1 : 1;
    for (const t of text.children) t.setAttribute('x', (x + side * (r + 7 / px)).toFixed(1));
    return text.setAttribute('y', (y - (small ? 1 : 2) / px).toFixed(1));
  }
  text.setAttribute('x', x.toFixed(1));
  text.setAttribute('y', (y + r + (small ? 13 : 17) / px).toFixed(1));
}

export function smalls(root: HTMLElement) {
  const all = [...root.querySelectorAll<SVGGElement>('.small')].map((g) => {
    const t = { g, svg: g.ownerSVGElement!, path: g.dataset.path!, from: g.dataset.in, n: Number(g.dataset.n), of: Number(g.dataset.of), says: g.dataset.name ?? '', hit: g.querySelector('circle')!, strip: g.querySelector('rect'), name: g.querySelector('text'), over: false, on: 0 };
    const over = (to: boolean) => () => (t.over = to);
    g.addEventListener('pointerenter', over(true));
    g.addEventListener('pointerleave', over(false));
    g.addEventListener('focus', over(true));
    g.addEventListener('blur', over(false));
    return t;
  });
  // or at its row on the page
  root.querySelectorAll<HTMLElement>('.drop-list > li[data-holds]').forEach((li) => {
    const mine = all.filter((s) => s.path === li.dataset.holds);
    li.addEventListener('pointerover', (e) => mine.forEach((s) => (s.over = (e.target as Element).closest('li') === li)));
    li.addEventListener('pointerleave', () => mine.forEach((s) => (s.over = false)));
  });
  let last = '', p = 0; // the one open, and how far out its orbs are
  // the stack: which is in front (it runs on past the last to the first), and
  // where it's heading
  let front = 0, goal = 0, idle = 9, held = false, dragged = false, unit = 60;
  const count = () => all.find((s) => s.from === last)?.of ?? 1;
  const turnTo = (n: number) => {
    const of = count();
    goal = Math.round(goal);
    goal += ((((n - goal) % of) + of + Math.floor(of / 2)) % of) - Math.floor(of / 2);
    idle = 9;
  };
  const live = () => p > 0.5 && !!deepIn(root);
  root.addEventListener('wheel', (e) => {
    if (!live() || e.ctrlKey || (e.target as Element).closest('.focus, .player, .eggs')) return;
    e.preventDefault();
    goal += Math.max(-0.6, Math.min(0.6, (e.deltaY * (e.deltaMode ? 30 : 1)) / 260));
    idle = 0;
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    const way = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!way || !live() || (e.target as Element).closest?.('input, dialog')) return;
    e.preventDefault();
    goal = Math.round(goal) + way;
    idle = 9;
  });
  for (const s of all.filter((s) => s.from)) {
    s.g.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      held = true;
      dragged = false;
      let y = e.clientY;
      const y0 = y;
      const move = (e: PointerEvent) => {
        if (Math.abs(e.clientY - y0) > 5) dragged = true;
        if (dragged) goal -= (e.clientY - y) / (unit * 2.05);
        y = e.clientY;
      };
      const up = () => {
        held = false;
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
    s.g.addEventListener('click', () => {
      if (!dragged) turnTo(s.n);
      dragged = false;
    });
    s.g.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      turnTo(s.n);
    });
  }
  const rows = [...root.querySelectorAll<HTMLElement>('details[data-entry] .drop-list > li[data-holds]')];
  rows.forEach((li) => li.addEventListener('click', () => turnTo(all.find((s) => s.path === li.dataset.holds)!.n)));
  const looks = new Map<string, { alpha: number; on: number }>();

  /** one frame: places them all, and returns the ones to paint that
   * threads.client.ts doesn't know about (in page pixels) */
  const step = (dt: number, lines: Lines) => {
    const deep = deepIn(root);
    const ready = deep && (lines.buds.find((b) => b.el.dataset.bud === deep)?.grown ?? 0) > 0.97;
    if (ready && deep !== last) (last = deep), (p = 0), (front = goal = 0);
    p = dt ? Math.min(1, Math.max(0, p + (ready ? dt / 1.7 : -dt / 0.4))) : Number(!!ready);
    // let go of, it settles on the nearest
    if (!held && (idle += dt) > 0.16) goal = Math.round(goal);
    front = dt ? front + (goal - front) * Math.min(1, dt * 8) : goal;
    const of = count(), now = ((Math.round(front) % of) + of) % of;
    rows.forEach((li) => li.classList.toggle('now', li.dataset.holds === `${last}#${now}`));
    const kids: Kid[] = [];
    looks.clear();
    all.forEach((s, i) => {
      s.on += ((s.over ? 1 : 0) - s.on) * (dt ? Math.min(1, dt * 7) : 1);
      const bud = s.svg.checkVisibility() ? lines.buds.find((b) => b.el.dataset.bud === (s.from ?? s.path)) : undefined;
      let at = { x: bud?.x ?? 0, y: bud?.y ?? 0 }, r = 0, alpha = 0;
      if (bud && s.from) {
        // how many from the front it is, going round if there's enough of them
        let d = s.n - front;
        if (s.of > 4) d -= Math.round(d / s.of) * s.of;
        const far = Math.abs(d), near = Math.max(0, 1 - far);
        const size = ([big, small]: number[]) => small + (big - small) * smooth(near);
        const step1 = (TALL[0] + TALL[1]) / 2 + GAP;
        const down = Math.sign(d) * (Math.min(1, far) * step1 + Math.max(0, far - 1) * (TALL[1] + GAP));
        const run = s.from === last ? p * 1.7 - Math.min(2, far) * 0.16 : 0;
        const out = 1 - (1 - Math.min(1, Math.max(0, run / 0.75))) ** 3; // the orb, then its banner
        const open = 1 - (1 - Math.min(1, Math.max(0, (run - 0.5) / 0.8))) ** 3;
        unit = bud.r;
        const off = { x: LINE * bud.r * out, y: down * bud.r * out };
        at = { x: at.x + off.x, y: at.y + off.y };
        r = bud.r * size(ORB) * (0.3 + 0.7 * out) * (1 + 0.1 * s.on);
        const tall = size(TALL) * bud.r;
        // (they fade away towards the top and bottom)
        const edge = 1 - smooth(((Math.abs(down) + tall / bud.r / 2) - 3.5) / 1.6);
        alpha = Math.min(1, out * 3) * edge * (1 - 0.35 * (1 - smooth(near)) * (1 - s.on));
        const panel = root.querySelector('.focus:not([hidden])')?.getBoundingClientRect();
        const right = panel && panel.left > at.x ? panel.left : document.documentElement.clientWidth;
        const full = Math.max(40, right - 30 - at.x);
        if (out) lines.parted.set(s.path, { ...off, r });
        if (alpha > 0.01) kids.push({ holds: s.path, key: PAINT[s.n % PAINT.length], name: s.says, ...at, r, alpha, on: s.on, shift: 1.7 * (i + 1), wide: full * open, full, tall, front: smooth(near) });
        const m = s.svg.getScreenCTM()!;
        for (const [k, v] of Object.entries({ x: (at.x - m.e) / m.a, y: (at.y - tall / 2 - m.f) / m.d, width: (full * open) / m.a, height: tall / m.d })) s.strip!.setAttribute(k, v.toFixed(1));
      } else if (bud) {
        // the others step out of the way of the one that's open
        alpha = Math.min(1, bud.grown * 4) * (s.path === last ? 1 : 1 - Math.min(1, p * 2.5));
        r = bud.r * Math.min(1, 0.3 + bud.grown * 0.7);
        looks.set(s.path, { alpha: s.path === last ? 1 : 1 - Math.min(1, p * 2.5), on: s.on });
      }
      const shown = alpha * (s.from ? 1 : Math.max(0, (bud?.grown ?? 0) * 2 - 1));
      s.g.classList.toggle('on', shown > (s.from ? 0.15 : 0.5));
      s.g.style.opacity = shown.toFixed(2);
      if (shown < 0.01) return;
      const m = s.svg.getScreenCTM()!;
      const [x, y, R] = [(at.x - m.e) / m.a, (at.y - m.f) / m.d, r / m.a];
      s.hit.setAttribute('cx', x.toFixed(1));
      s.hit.setAttribute('cy', y.toFixed(1));
      s.hit.setAttribute('r', (R * 1.15).toFixed(1));
      if (s.name) caption(s.name, x, y, R, m.a);
    });
    return kids.sort((a, b) => a.front - b.front);
  };
  return Object.assign(step, { look: (path: string) => looks.get(path) ?? { alpha: 1, on: 0 } });
}
