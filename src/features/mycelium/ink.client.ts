// The orbs look: every piece of writing takes its colour from the sky behind
// it, dark on bright and light on dark, and turns from one to the other on its
// own as the light changes there (or as the glass spreads past it).
// Sets --ink (0% dark to 100% light) and --firm (how much the quieter greys
// give way to the full colour where the sky is in between) on each;
// look-orbs.css mixes the colours from those.

const WRITING =
  '.about-btn, .top, .ticker, .node-label, .tip-label, .backdrop, .hyphae, .pick text, .enter, .player, .day-pick, .eggs, .credits, ' +
  '.focus';
/** where to look, as shares across and down */
const WIDE = [[0.08, 0.5], [0.5, 0.5], [0.92, 0.5]];
const TALL = [0.12, 0.4, 0.7].flatMap((d) => [0.2, 0.7].map((k) => [k, d]));
const DARK = 0.01, LIGHT = 0.88; // how bright the two inks are
/** how bright the sky is where the ink turns (a little on the light ink's side:
    dark words on a dusky purple measure well enough but read badly) */
const TURN = 0.22, SLACK = 0.012;
/** on a silo's page these go with the page's words, so it's all one colour */
const DRAWN = '.node-label, .tip-label, .backdrop, .hyphae, .pick text';

/** `dark`: is this one on something dark, whatever the sky's doing? */
export function ink(brightAt: (x: number, y: number) => number, dark: (el: Element) => boolean) {
  const list = [...document.querySelectorAll<HTMLElement | SVGElement>(WRITING)].map((el) => {
    el.setAttribute('data-ink', '');
    return { el, drawn: el.matches(DRAWN), page: el.matches('.focus'), to: 1, firm: 0, i: -1, f: -1 };
  });
  // (pages first: the drawing follows them)
  list.sort((a, b) => Number(b.page) - Number(a.page));
  let tick = 0;
  /** `busy`: the glass is still spreading, so look every time */
  return (dt: number, busy: boolean) => {
    const look = busy || tick++ % 6 === 0;
    let open: (typeof list)[number] | undefined;
    for (const w of list) {
      if (look) {
        const r = w.el.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
        if (w.drawn && dark(w.el)) (w.to = 1), (w.firm = 1);
        else if (w.drawn && open) (w.to = open.to), (w.firm = open.firm);
        else {
          // (a silo's page turns as one, so look all down it, as far as it's in view)
          const [top, foot] = [Math.max(0, r.top), Math.min(innerHeight, r.bottom)];
          const spots = r.height > 200 ? TALL : WIDE;
          let b = 0;
          for (const [k, d] of spots) {
            b += brightAt(Math.min(innerWidth, Math.max(0, r.left + r.width * k)), top + (foot - top) * d) / spots.length;
          }
          // (a little slack, so it never flickers between)
          w.to = b < TURN + (w.i < 0 ? 0 : w.to ? SLACK : -SLACK) ? 1 : 0;
          const reads = w.to ? (LIGHT + 0.05) / (b + 0.05) : (b + 0.05) / (DARK + 0.05);
          w.firm = Math.min(1, Math.max(0, (9 - reads) / 4));
          if (w.page) open = w;
        }
      }
      const step = w.i < 0 || !dt ? 1 : dt / 0.45;
      const i = w.i + Math.max(-step, Math.min(step, w.to - w.i));
      const f = w.f + Math.max(-step, Math.min(step, w.firm - w.f));
      if (w.i < 0) (w.i = w.to), (w.f = w.firm);
      else if (i === w.i && Math.abs(f - w.f) < 0.01) continue;
      else (w.i = i), (w.f = f);
      w.el.style.setProperty('--ink', `${(w.i * w.i * (3 - 2 * w.i) * 100).toFixed(1)}%`);
      w.el.style.setProperty('--firm', `${(w.f * 100).toFixed(0)}%`);
      w.el.classList.toggle('ink-light', w.i > 0.5);
    }
  };
}
