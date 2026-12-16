// The homepage drawing's behaviour (markup: Mycelium.astro, MyceliumNet.astro).
// Clicking a node grows its colony and brings it into focus: the view zooms to
// it and the silo's page opens beside it. Clicking the node again, Back or
// Escape zooms out.
//
// Routing: each silo has its own URL (/recording/ and so on), built as its own
// page with that silo open. Here, focusing pushes the silo's URL and title,
// zooming out pushes the homepage's, and the browser's Back and Forward move
// between them without reloading.
import { EASE, circle, onActivate, reduceMotion as reduce } from '@shared/lib/reveal';
import { initJukebox } from './jukebox.client';

export function initMycelium(root: HTMLElement) {
  const phone = matchMedia('(max-width: 640px)');
  const nets = [...root.querySelectorAll<SVGSVGElement>('.net')];
  const shownNet = () => nets.find((n) => n.checkVisibility()) ?? nets[0];
  // the silos' seams turn (SMIL in the drawing, which CSS can't stop): held still for reduced motion
  if (reduce.matches) nets.forEach((n) => n.pauseAnimations());
  let current = ''; // the silo in focus, if any

  // ---------- the way in ----------
  // A first visit (this session) opens on the record, big in the middle,
  // asking for a silo to play, with the four discs tucked into it; the inline
  // script in Mycelium.astro decides that before first paint by adding
  // .intro. Picking a silo (or entering without sound) settles the record and
  // the discs burst out to their places, then names and the web come in.
  const drawWeb = (lag = 0) => {
    if (reduce.matches) return;
    shownNet()
      .querySelectorAll<SVGPathElement>('.web path')
      .forEach((p, i) => {
        p.animate(
          { strokeDashoffset: [1.5, 0] },
          { duration: 1800 + (i % 7) * 260, delay: lag + (i % 11) * 90, easing: 'cubic-bezier(0.3, 0.6, 0.3, 1)', fill: 'backwards' },
        );
      });
  };

  const enterBtn = root.querySelector<HTMLButtonElement>('.enter')!;
  if (root.classList.contains('intro')) {
    const bodies = [...root.querySelectorAll<SVGGElement>('.node-body')];
    const tucked = (b: SVGGElement) => `translate(${b.dataset.dx}px, ${b.dataset.dy}px) scale(${b.dataset.k})`;
    const breakOut = bodies.map((b, i) =>
      b.animate([{ transform: tucked(b), opacity: 0 }, { transform: 'none', opacity: 1 }], {
        duration: 1150,
        delay: 250 + (i % 4) * 70,
        easing: EASE,
        fill: 'backwards',
      }),
    );
    breakOut.forEach((a) => a.pause()); // hold them in the record until entered
    root.classList.add('primed');

    // Entered by picking a silo on the record (it sends myc-enter) or by the
    // quiet way in.
    let entered = false;
    const enter = () => {
      if (entered) return;
      entered = true;
      enterBtn.closest('.enter-wrap')?.remove();
      root.classList.remove('intro');
      try {
        sessionStorage.setItem('silo-entered', '1');
      } catch {}
      breakOut.forEach((a) => a.play());
      Promise.all(breakOut.map((a) => a.finished)).then(() => root.classList.remove('mixing'));
      drawWeb(700);
    };
    enterBtn.addEventListener('click', enter);
    root.addEventListener('myc-enter', enter);
  } else {
    enterBtn.closest('.enter-wrap')?.remove();
    drawWeb();
  }

  /** how long it takes to follow a thread from one silo to another, ms */
  const TRAVEL = 1500;

  // ---------- colonies ----------
  // Grow or fold a node's colony. Both drawings (wide and tall) stay in step;
  // only the one on screen animates.
  // `via`: the silo we're travelling to or from along a shared thread. That
  // thread stays as it is (see carry), and the colony left behind folds late.
  function setColony(key: string, open: boolean, via?: string) {
    const wait = via && !open ? TRAVEL * 0.45 : 0;
    root.querySelectorAll<SVGGElement>(`.colony[data-node="${key}"]`).forEach((col) => {
      col.classList.toggle('open', open);
      col.classList.toggle('leaving', wait > 0);
      col.querySelector('.node')!.setAttribute('aria-expanded', String(open));
      if (reduce.matches || !col.ownerSVGElement!.checkVisibility()) return;
      // a backdrop (Decamp's map, the silo) outlines itself first, then the
      // roots grow across it. stroke-dashoffset set on the <use> is inherited
      // by the outline inside.
      col.querySelectorAll<SVGUseElement>('.backdrop').forEach((m) => {
        m.animate({ strokeDashoffset: open ? [1.5, 0] : [0, 1.5] }, open ? { duration: 900, easing: 'ease-out' } : { duration: 350, delay: wait, fill: 'backwards' });
        m.animate(
          open ? { opacity: [0, 1] } : { opacity: [1, 0], visibility: ['visible', 'hidden'] },
          open ? { duration: 500 } : { duration: 350, delay: wait, fill: 'backwards' },
        );
      });
      col.querySelectorAll<SVGPathElement>('.hyphae path').forEach((p) => {
        p.animate(
          { strokeDashoffset: open ? [1.5, 0] : [0, 1.5] },
          open
            ? { duration: Number(p.dataset.dur), delay: Number(p.dataset.delay), easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'backwards' }
            : { duration: 380, delay: wait, easing: 'ease-in', fill: 'backwards' },
        );
      });
      col.querySelectorAll<SVGGElement>('.tip').forEach((t) => {
        t.animate(
          open ? { opacity: [0, 1] } : { opacity: [1, 0], visibility: ['visible', 'hidden'] },
          open ? { duration: 300, delay: Number(t.dataset.delay), fill: 'backwards' } : { duration: 200, delay: wait, fill: 'backwards' },
        );
      });
    });

    // Threads to projects in other silos grow out from this silo's end once
    // its own strands are in, and lead to the other end.
    root.querySelectorAll<SVGGElement>(`.bridge[data-a="${key}"], .bridge[data-b="${key}"]`).forEach((br) => {
      const fromA = br.dataset.a === key;
      if (via && (fromA ? br.dataset.b : br.dataset.a) === via) return;
      br.classList.toggle('open', open);
      br.classList.remove('carried');
      if (open) {
        br.dataset.from = fromA ? 'a' : 'b';
        const to = fromA ? br.dataset.bName : br.dataset.aName;
        br.querySelector('.bridge-hit')!.setAttribute('aria-label', `Connected to ${to}: go there`);
        // colour it from this end
        const lines = br.querySelector('.bridge-lines')!;
        lines.setAttribute('stroke', lines.getAttribute('stroke')!.replace(/-[ab]\)$/, `-${fromA ? 'a' : 'b'})`));
      }
      if (reduce.matches || !br.ownerSVGElement!.checkVisibility()) return;
      const paths = [...br.querySelectorAll<SVGPathElement>('.bridge-lines path')];
      const total = Math.max(...paths.map((p) => Number(p.dataset.delay) + Number(p.dataset.dur)));
      paths.forEach((p) => {
        const dur = Number(p.dataset.dur);
        // drawn from whichever end is open
        const delay = fromA ? Number(p.dataset.delay) : total - Number(p.dataset.delay) - dur;
        p.animate(
          { strokeDashoffset: open ? [fromA ? 1.5 : -1.5, 0] : [0, 1.5] },
          open
            ? { duration: dur, delay: 1300 + delay, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'backwards' }
            : { duration: 300, easing: 'ease-in' },
        );
      });
    });
  }

  /** Threads tying two silos together, in both drawings. */
  const threadsBetween = (a: string, b: string) =>
    [...root.querySelectorAll<SVGGElement>('.bridge')].filter(
      ({ dataset: d }) => (d.a === a && d.b === b) || (d.a === b && d.b === a),
    );

  // Travelling along a thread to the silo at its other end: it stays drawn,
  // and its colour change slides along it with us. Each end has its own
  // gradient; the one in use is slid until it matches the other, then swapped.
  function carry(br: SVGGElement, to: string) {
    const end = br.dataset.a === to ? 'a' : 'b';
    br.dataset.from = end;
    br.classList.add('carried');
    const name = end === 'a' ? br.dataset.bName : br.dataset.aName;
    br.querySelector('.bridge-hit')!.setAttribute('aria-label', `Connected to ${name}: go there`);
    const lines = br.querySelector('.bridge-lines')!;
    const [was, next] = (end === 'a' ? ['b', 'a'] : ['a', 'b']).map((e) => br.querySelector(`linearGradient[id$="-${e}"]`)!);
    const stops = [...was.querySelectorAll('stop')];
    const start = stops.map((st) => Number(st.getAttribute('offset')));
    const goal = [...next.querySelectorAll('stop')].map((st) => 1 - Number(st.getAttribute('offset'))).reverse();
    const done = () => {
      stops.forEach((st, i) => st.setAttribute('offset', String(start[i])));
      // unless we've since turned back
      if (br.dataset.from === end) lines.setAttribute('stroke', `url(#${next.id})`);
    };
    if (reduce.matches || !br.ownerSVGElement!.checkVisibility()) return done();
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / TRAVEL);
      if (t === 1 || br.dataset.from !== end) return done();
      stops.forEach((st, i) => st.setAttribute('offset', (start[i] + (goal[i] - start[i]) * easeInOut(t)).toFixed(3)));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- zoom ----------
  const fullBox = new Map(nets.map((svg) => [svg, svg.getAttribute('viewBox')!.split(' ').map(Number)]));
  const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // The viewBox is an attribute, so it's eased frame by frame (no inline styles).
  let tween = 0;
  function tweenBox(svg: SVGSVGElement, to: number[], still = false, dur = 900) {
    const mine = ++tween; // a newer move takes over from this one
    const from = svg.getAttribute('viewBox')!.split(' ').map(Number);
    if (still || reduce.matches) return svg.setAttribute('viewBox', to.join(' '));
    const t0 = performance.now();
    const step = (now: number) => {
      if (mine !== tween) return;
      const t = Math.min(1, (now - t0) / dur);
      const e = easeInOut(t);
      svg.setAttribute('viewBox', from.map((v, i) => (v + (to[i] - v) * e).toFixed(2)).join(' '));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Fade everything but the chosen colony (or bring it all back).
  // (.dimmed holds the faded opacity once the fade is done.)
  function fadeOthers(svg: SVGSVGElement, key: string | null, still = false, leaving?: string) {
    svg.querySelectorAll<SVGGElement>('.web, .colony, .jukebox').forEach((g) => {
      const dim = key !== null && !(g.classList.contains('colony') && g.dataset.node === key);
      const was = getComputedStyle(g).opacity;
      g.getAnimations().forEach((a) => a.cancel());
      g.classList.toggle('dimmed', dim);
      // a silo tied to this one dims less, so the thread leads somewhere
      g.classList.toggle('linked', dim && !!g.dataset.node && threadsBetween(g.dataset.node, key!).length > 0);
      const to = getComputedStyle(g).opacity;
      if (dim && was !== to && !still && !reduce.matches) g.animate({ opacity: [was, to] }, { duration: 600, delay: leaving && g.dataset.node === leaving ? TRAVEL * 0.45 : 0, fill: 'backwards' });
    });
  }

  // ---------- the address bar ----------
  const home = { url: root.dataset.homeUrl!, title: root.dataset.homeTitle! };
  const panelFor = (key: string) => root.querySelector<HTMLElement>(`#focus-${key}`)!;
  const go = (url: string, title: string) => {
    if (location.pathname !== url) history.pushState(null, '', url);
    document.title = title;
  };

  // ---------- fit ----------
  // Shrink a page's type and spacing until it fits beside the drawing with no
  // scrolling (never below 60% size). Phones scroll instead. Not everything
  // scales, so the height ratio is the most --fit can be; start there and
  // step down. (--fit is set through the CSSOM, which the CSP allows.)
  function fit(panel: HTMLElement) {
    panel.style.removeProperty('--fit');
    if (phone.matches || panel.scrollHeight <= panel.clientHeight + 1) return;
    let k = Math.ceil((panel.clientHeight / panel.scrollHeight) * 25) / 25;
    for (;;) {
      panel.style.setProperty('--fit', String(k));
      if (panel.scrollHeight <= panel.clientHeight + 1 || k <= 0.6) return;
      k = Math.max(0.6, Math.round((k - 0.04) * 100) / 100);
    }
  }
  let refit = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(refit);
    refit = requestAnimationFrame(() => {
      if (current) fit(root.querySelector<HTMLElement>(`#focus-${current}`)!);
    });
  });

  // ---------- focus ----------
  /** still: no animation (landing on a silo's URL). push: false when the
   * browser's own Back / Forward brought us here. */
  function focusOn(key: string, project?: string, { still = false, push = true } = {}) {
    const svg = shownNet();
    const panel = panelFor(key);
    const switching = current !== key;
    if (push) go(panel.dataset.url!, panel.dataset.title!);
    // a thread between the two: travel along it
    const left = switching && current ? current : undefined;
    const threads = left ? threadsBetween(left, key) : [];
    const via = threads.length ? left : undefined;
    threads.forEach((br) => carry(br, key));
    if (left) setColony(left, false, via && key);
    current = key;
    root.classList.add('focused');
    root.querySelectorAll<HTMLElement>('.focus').forEach((f) => (f.hidden = f !== panel));
    fit(panel);
    if (!root.querySelector(`.colony[data-node="${key}"].open`)) setColony(key, true, via);
    fadeOthers(svg, key, still, via);

    // Zoom so the colony fills the part of the drawing the page doesn't cover.
    const [, , W0, H0] = fullBox.get(svg)!;
    const ratio = W0 / H0;
    const box = svg.querySelector<SVGGElement>(`.colony[data-node="${key}"]`)!.getBBox();
    // The page sits on the right or the left (CSS), so the colony takes the
    // other side.
    const r = svg.getBoundingClientRect();
    const pr = panel.getBoundingClientRect();
    const onLeft = pr.left + pr.width / 2 < r.left + r.width / 2;
    const free = onLeft ? r.right - pr.right : pr.left - r.left;
    const share = phone.matches ? 1 : Math.min(1, Math.max(0.3, free / r.width));
    const pad = 28;
    const vw = Math.max((box.width + 2 * pad) / share, (box.height + 2 * pad) * ratio, W0 * 0.42);
    const vh = vw / ratio;
    const cx = box.x + box.width / 2;
    const x0 = !phone.matches && onLeft ? cx - vw * (1 - share / 2) : cx - (vw * share) / 2;
    tweenBox(svg, [x0, box.y + box.height / 2 - vh / 2, vw, vh], still, via ? TRAVEL : undefined);

    // The page grows out of the node as a circle, like the About panel.
    if (switching && !still && !reduce.matches) {
      const disc = svg.querySelector<SVGGElement>(`.colony[data-node="${key}"] .node`)!;
      const now = disc.getBoundingClientRect();
      // when travelling it waits for us to get there, so start from where the
      // node will be by then
      const at = disc.transform.baseVal.getItem(0).matrix;
      const x = (via ? r.left + ((at.e - x0) / vw) * r.width : now.left + now.width / 2) - pr.left;
      const y = (via ? r.top + ((at.f - (box.y + box.height / 2 - vh / 2)) / vh) * r.height : now.top + now.height / 2) - pr.top;
      panel.animate(
        { clipPath: [circle(0, x, y), circle(Math.hypot(pr.width, pr.height) * 1.2, x, y)] },
        { duration: 800, delay: via ? TRAVEL * 0.6 : 150, easing: EASE, fill: 'backwards' },
      );
    }

    if (project) {
      const row = [...panel.querySelectorAll<HTMLElement>('.item')].find((it) =>
        it.querySelector('.item-name')?.textContent?.trim().startsWith(project),
      );
      if (row) {
        row.classList.remove('flash');
        void row.offsetWidth;
        row.classList.add('flash');
        row.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
    }
    if (phone.matches && !still) {
      setTimeout(() => panel.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }), reduce.matches ? 0 : via ? TRAVEL + 500 : 1000);
    }
  }

  function unfocus({ push = true } = {}) {
    const key = current;
    if (!key) return;
    current = '';
    if (push) go(home.url, home.title);
    const svg = shownNet();
    const panel = panelFor(key);
    root.classList.remove('focused');
    setColony(key, false);
    fadeOthers(svg, null);
    tweenBox(svg, fullBox.get(svg)!);
    nets.filter((n) => n !== svg).forEach((n) => n.setAttribute('viewBox', fullBox.get(n)!.join(' ')));
    const hide = () => (panel.hidden = true);
    if (reduce.matches) hide();
    else panel.animate({ opacity: [1, 0] }, { duration: 250 }).finished.then(hide);
    svg.querySelector<SVGGElement>(`.colony[data-node="${key}"] .node`)?.focus({ preventScroll: true });
  }

  // ---------- input ----------
  root.querySelectorAll<SVGGElement>('.node').forEach((node) => {
    const key = node.closest<SVGGElement>('.colony')!.dataset.node!;
    // in focus: click to back out; otherwise: grow it and bring it into focus
    onActivate(node, () => (current === key ? unfocus() : focusOn(key)));
  });
  // a thread to another silo's project: go to that project
  root.querySelectorAll<SVGPathElement>('.bridge-hit').forEach((hit) => {
    const br = hit.closest<SVGGElement>('.bridge')!;
    onActivate(hit, () => {
      const toA = br.dataset.from === 'b';
      focusOn(toA ? br.dataset.a! : br.dataset.b!, toA ? br.dataset.aName : br.dataset.bName);
    });
  });
  root.querySelectorAll<SVGGElement>('.tip').forEach((tip) => {
    const col = tip.closest<SVGGElement>('.colony')!;
    // a project with its own website: the dot opens it (and its row lights up here)
    onActivate(tip, () => {
      if (tip.dataset.url) window.open(tip.dataset.url, '_blank', 'noopener');
      focusOn(col.dataset.node!, tip.dataset.name!);
    });
  });
  // Click anywhere off the drawing and its page to back out. The press has to
  // start out there too, so dragging to select text doesn't count, nor does a
  // click that's only closing an open menu.
  const keep = '.focus, .colony, .bridge, .jukebox, .player, a, button, input, label, dialog, [role="button"]';
  const isOut = (e: Event) => e.target instanceof Element && !e.target.closest(keep);
  let pressedOut = false;
  document.addEventListener(
    'pointerdown',
    (e) => (pressedOut = isOut(e) && !document.querySelector('dialog[open], [aria-expanded="true"]:not(.node)')),
    true,
  );
  document.addEventListener('click', (e) => {
    if (current && pressedOut && isOut(e)) unfocus();
  });
  // Back is a link home, so it works without JS too.
  root.querySelectorAll<HTMLElement>('[data-focus-back]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.preventDefault();
      unfocus();
    }),
  );
  // Escape belongs to the About panel while it's open (its <dialog> handles it).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current && !document.querySelector('dialog[open]')) unfocus();
  });

  // The browser's Back / Forward: follow the URL to a silo, or out to the drawing.
  addEventListener('popstate', () => {
    const panel = [...root.querySelectorAll<HTMLElement>('.focus')].find((f) => f.dataset.url === location.pathname);
    const key = panel?.dataset.pillar;
    if (key) focusOn(key, undefined, { push: false });
    else unfocus({ push: false });
    document.title = panel?.dataset.title ?? home.title;
  });

  initJukebox(root);

  // Landed on a silo's own URL: it's already open in the HTML; zoom to it.
  if (root.dataset.focus) focusOn(root.dataset.focus, undefined, { still: true, push: false });
}
