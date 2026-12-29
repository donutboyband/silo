// The homepage drawing's behaviour (markup: Mycelium.astro, MyceliumNet.astro).
// Clicking a node grows its colony and brings it into focus: the view zooms to
// it and the silo's page opens beside it. Clicking the node again, Back or
// Escape zooms out.
//
// Routing: each silo has its own URL (/recording/ and so on), built as its own
// page with that silo open. Here, focusing pushes the silo's URL and title,
// zooming out pushes the homepage's, and the browser's Back and Forward move
// between them without reloading.
import { DEEP, deepIn } from './smalls.client';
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
          { duration: Number(p.dataset.dur ?? 1800 + (i % 7) * 260), delay: lag + Number(p.dataset.delay ?? (i % 11) * 90), easing: 'cubic-bezier(0.3, 0.6, 0.3, 1)', fill: 'backwards' },
        );
      });
  };

  const enterBtn = root.querySelector<HTMLButtonElement>('.enter')!;
  if (root.classList.contains('intro')) {
    const bodies = [...root.querySelectorAll<SVGGElement>('.node-body')];
    // the trial looks have no record: their nodes wait in view, lined up
    const unseen = document.documentElement.dataset.look ? 1 : 0;
    const tucked = (b: SVGGElement) => `translate(${b.dataset.dx}px, ${b.dataset.dy}px) scale(${b.dataset.k})`;
    const breakOut = bodies.map((b, i) =>
      b.animate([{ transform: tucked(b), opacity: unseen }, { transform: 'none', opacity: 1 }], {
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
      root.dispatchEvent(new CustomEvent('myc-in'));
      try {
        sessionStorage.setItem('silo-entered', '1');
      } catch {}
      breakOut.forEach((a) => a.play());
      Promise.all(breakOut.map((a) => a.finished)).then(() => root.classList.remove('mixing'));
      // the projects come out of their silos' orbs once those have landed,
      // then the lines between them
      const moons = [...shownNet().querySelectorAll<SVGGElement>('.moon-body')];
      moons.forEach((m, i) => {
        const [x, y] = m.dataset.in!.split(' ');
        m.animate([{ transform: `translate(${x}px, ${y}px) scale(0.4)`, opacity: 1 }, { transform: 'none', opacity: 1 }], {
          duration: 900,
          delay: 950 + i * 45,
          easing: 'cubic-bezier(0.3, 1.45, 0.5, 1)',
          fill: 'backwards',
        });
      });
      drawWeb(moons.length ? 1700 : 700);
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

    // The orbs look: its projects travel out to their places in the colony,
    // each arriving as its strand does, and home again when it folds.
    if (!reduce.matches && (open || !root.classList.contains('focused'))) {
      shownNet()
        .querySelectorAll<SVGGElement>(`.moon[data-node="${key}"] .moon-body`)
        .forEach((m) => {
          const [x, y, k] = m.dataset.out!.split(' ');
          const out = { transform: `translate(${x}px, ${y}px) scale(${k})`, opacity: 1 };
          const home = { transform: 'none', opacity: 1 };
          if (open) m.animate([home, out], { duration: Number(m.dataset.delay) + 300, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' });
          else m.animate([out, home], { duration: 850, easing: EASE });
        });
    }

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
    // and so does where it fades out (the orbs look)
    const seen = (g: Element) => [...g.querySelectorAll('stop')].map((st) => Number(st.getAttribute('stop-opacity') ?? 1));
    const [seenWas, seenNext] = [seen(was), seen(next).reverse()];
    const done = () => {
      stops.forEach((st, i) => {
        st.setAttribute('offset', String(start[i]));
        st.setAttribute('stop-opacity', String(seenWas[i]));
      });
      // unless we've since turned back
      if (br.dataset.from === end) lines.setAttribute('stroke', `url(#${next.id})`);
    };
    if (reduce.matches || !br.ownerSVGElement!.checkVisibility()) return done();
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / TRAVEL);
      if (t === 1 || br.dataset.from !== end) return done();
      stops.forEach((st, i) => {
        st.setAttribute('offset', (start[i] + (goal[i] - start[i]) * easeInOut(t)).toFixed(3));
        st.setAttribute('stop-opacity', (seenWas[i] + (seenNext[i] - seenWas[i]) * easeInOut(t)).toFixed(3));
      });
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

  // ---------- one project (the orbs look) ----------
  // Opening one on its silo's page leans in on it a little: the view eases
  // closer, it swells, and the rest step back.
  /** the open silo's view with nothing picked, and the part of it that's clear (shares of it) */
  let base: { svg: SVGSVGElement; key: string; box: number[]; lo: number; hi: number; foot: number } | null = null;
  const pickedIn = (key: string) => key ? panelFor(key).querySelector<HTMLElement>('details[open][data-drop]')?.dataset.drop : undefined;
  const ringsOf = (svg: Element, key: string, name?: string) =>
    [...svg.querySelectorAll<SVGGElement>('.rings')].find((g) => g.dataset.node === key && g.dataset.name === name);
  /** the area a project opens into (Studios) */
  const areaOf = (svg: Element, key: string, name?: string) =>
    [...svg.querySelectorAll<SVGGElement>('.area')].find((g) => g.dataset.node === key && g.dataset.name === name);
  /** closes the innermost thing open: Campaigns' own orbs, or a project's rings or map */
  function closeRings() {
    const deep = orbs && current ? panelFor(current).querySelector<HTMLDetailsElement>('details[data-drop][open] details[data-entry][open]') : null;
    if (deep) return (deep.open = false), true;
    const name = orbs ? pickedIn(current) : undefined;
    if (!name || !(ringsOf(root, current, name) || areaOf(root, current, name))) return false;
    panelFor(current).querySelector<HTMLDetailsElement>('details[open][data-drop]')!.open = false;
    return true;
  }
  function leanIn() {
    const { svg, key, box, lo, hi, foot } = base!;
    const name = pickedIn(key);
    const tip = name && [...svg.querySelectorAll<SVGGElement>(`.colony[data-node="${key}"] .tip`)].find((t) => t.dataset.name === name);
    if (!tip) return box;
    const at = tip.transform.baseVal.getItem(0).matrix;
    const about = (x: number, y: number, R: number) => {
      const w = Math.max(((2 * R) / (1 - foot)) * (box[2] / box[3]), (2 * R) / (hi - lo)), h = (w * box[3]) / box[2];
      return [x - ((lo + hi) / 2) * w, y - ((1 - foot) / 2) * h, w, h];
    };
    // one of its small ones, open in its turn: right in on that
    const deep = deepIn(root);
    const bud = deep && tip.querySelector<SVGCircleElement>(`[data-bud="${CSS.escape(deep)}"]`);
    if (bud) {
      // it goes to the left of the space, with its stack beside it
      const w = bud.r.baseVal.value / ((hi - lo) * DEEP.r), h = (w * box[3]) / box[2];
      return [at.e + bud.cx.baseVal.value - (lo + (hi - lo) * DEEP.x) * w, at.f + bud.cy.baseVal.value - ((1 - foot) / 2) * h, w, h];
    }
    // Music's: it comes to the middle, with room for its rings
    const round = ringsOf(svg, key, name);
    if (round) return about(at.e, at.f, Number(round.dataset.far) + Number(round.dataset.r) * 0.6);
    // Studios's: the same, over its map
    const area = areaOf(svg, key, name);
    if (area) {
      const [move, scale] = [0, 1].map((i) => area.transform.baseVal.getItem(i).matrix);
      const [x0, y0, w0, h0] = area.dataset.box!.split(' ').map(Number);
      const [bx, by, bh] = [x0 + w0 * 0.12, y0 + h0 * 0.09, h0 * 0.82]; // (its edges have faded to next to nothing)
      const R = tip.querySelector<SVGCircleElement>('.orb:not(.bud, .halo)')!.r.baseVal.value * 1.1;
      const [l, r] = [move.e + bx * scale.a, at.e + R];
      const [t, b] = [Math.min(at.f - R, move.f + by * scale.a), move.f + (by + bh) * scale.a];
      const low = phone.matches ? 0.16 : foot; // (clear of the player)
      const w = Math.max((r - l) / (hi - lo - 0.05), ((b - t) / (1 - low - 0.08)) * (box[2] / box[3])), h = (w * box[3]) / box[2];
      return [(l + r) / 2 - ((lo + hi) / 2) * w, (t + b) / 2 - ((1 - low) / 2) * h, w, h];
    }
    // what has to be in view: it, and what comes out of it
    const b0 = tip.getBBox();
    const l = at.e + b0.x, r = l + b0.width, t = at.f + b0.y, b = t + b0.height;
    const [x0, y0, vw, vh] = box;
    const w = Math.max(vw / (phone.matches ? 1.3 : 1.12), (r - l + 24) / (hi - lo)), h = (w * vh) / vw;
    // partway from where it is to the middle of the space, and never cut off
    const ease = (from: number, mid: number) => from + (mid - from) * 0.3;
    const cx = (l + r) / 2, cy = (t + b) / 2;
    let x = cx - ease((cx - x0) / vw, (lo + hi) / 2) * w;
    let y = cy - ease((cy - y0) / vh, (1 - foot) / 2) * h;
    x = Math.min(l - 30 - lo * w, Math.max(r + 30 - hi * w, x));
    y = Math.min(t - 12, Math.max(b + 24 - (1 - foot) * h, y));
    return [x, y, w, h];
  }
  function markPicked() {
    const name = orbs ? pickedIn(current) : undefined;
    root.querySelectorAll<SVGGElement>('.colony').forEach((c) => {
      // (Decamp Mag's Locations isn't an orb of its own: nothing to lean in on)
      const ours = c.dataset.node === current && [...c.querySelectorAll<SVGGElement>('.tip')].some((t) => t.dataset.name === name);
      c.classList.toggle('leant', ours);
      c.classList.toggle('deep', ours && !!deepIn(root));
      c.classList.toggle('ringed', ours && !!(ringsOf(root, current, name) || areaOf(root, current, name)));
      c.classList.toggle('mapped', ours && !!areaOf(root, current, name));
      c.querySelectorAll<SVGGElement>('.tip').forEach((t) => t.classList.toggle('picked', ours && t.dataset.name === name));
    });
  }
  if (document.documentElement.dataset.look === 'orbs') {
    let due = 0;
    // (going from one to another, both say so: once is enough)
    root.addEventListener('toggle', (e) => {
      const d = e.target as HTMLDetailsElement;
      if (!d.matches('details[data-drop], details[data-entry]')) return;
      // (closed, it folds what's in it away too)
      if (!d.open) d.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((x) => (x.open = false));
      cancelAnimationFrame(due);
      due = requestAnimationFrame(() => {
        markPicked();
        if (current && base?.key === current && base.svg.checkVisibility()) tweenBox(base.svg, leanIn(), false, 1100);
      });
    }, true);
  }

  // Fade everything but the chosen colony (or bring it all back).
  // (.dimmed holds the faded opacity once the fade is done.)
  const orbs = document.documentElement.dataset.look === 'orbs';
  function fadeOthers(svg: SVGSVGElement, key: string | null, still = false, leaving?: string) {
    svg.querySelectorAll<SVGGElement>('.web, .colony, .jukebox').forEach((g) => {
      const dim = key !== null && !(g.classList.contains('colony') && g.dataset.node === key);
      const was = getComputedStyle(g).opacity;
      g.getAnimations().forEach((a) => a.cancel());
      g.classList.toggle('dimmed', dim);
      // a silo tied to this one dims less, so the thread leads somewhere
      g.classList.toggle('linked', dim && !!g.dataset.node && threadsBetween(g.dataset.node, key!).length > 0);
      const to = getComputedStyle(g).opacity;
      if ((dim || orbs) && was !== to && !still && !reduce.matches) g.animate({ opacity: [was, to] }, { duration: 600, delay: leaving && g.dataset.node === leaving ? TRAVEL * 0.45 : 0, fill: 'backwards' });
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
    if (phone.matches) return;
    // leave room for its longest dropdown, so opening one doesn't run off the page
    const detail = panel.querySelector('.silo-detail')!;
    // (and in it, the longest of its own)
    const lists = [...panel.querySelectorAll<HTMLDetailsElement>('details[data-drop]')].map((d) => {
      const own = [...d.querySelectorAll<HTMLElement>('details .drop-list')];
      const out = d.querySelector<HTMLElement>('details[open] .drop-list')?.offsetHeight ?? 0;
      return { h: d.querySelector<HTMLElement>('.drop-list')!.offsetHeight - out + Math.max(0, ...own.map((l) => l.offsetHeight)) };
    });
    const tall = () => {
      if (!lists.length) return panel.scrollHeight;
      const f = Number(panel.style.getPropertyValue('--fit') || 1);
      const longest = Math.max(...lists.map((l) => l.h)) * f;
      const showing = panel.querySelector<HTMLElement>('details[data-drop][open] .drop-list')?.offsetHeight ?? 0;
      const foot = detail.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + panel.scrollTop + parseFloat(getComputedStyle(panel).paddingBottom);
      return Math.max(panel.scrollHeight, foot + longest - showing);
    };
    if (tall() <= panel.clientHeight + 1) return;
    let k = Math.ceil((panel.clientHeight / tall()) * 25) / 25;
    for (;;) {
      panel.style.setProperty('--fit', String(k));
      if (tall() <= panel.clientHeight + 1 || k <= 0.6) return;
      k = Math.max(0.6, Math.round((k - 0.04) * 100) / 100);
    }
  }
  let refit = 0;
  let size = [innerWidth, innerHeight];
  addEventListener('resize', () => {
    cancelAnimationFrame(refit);
    refit = requestAnimationFrame(() => {
      const was = size;
      size = [innerWidth, innerHeight];
      // (a phone's address bar sliding away isn't a new size)
      if (!current || (phone.matches && was[0] === size[0])) return;
      focusOn(current, undefined, { still: true, push: false, again: true });
    });
  });

  // ---------- focus ----------
  /** still: no animation (landing on a silo's URL). push: false when the
   * browser's own Back / Forward brought us here. again: the window's changed
   * size, so frame it afresh. */
  function focusOn(key: string, project?: string, { still = false, push = true, again = false } = {}) {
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
    const col = svg.querySelector<SVGGElement>(`.colony[data-node="${key}"]`)!;
    // (the orbs look: measured as it will be once its name has moved)
    const moving = orbs ? col.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition) : [];
    const were = moving.map((a) => a.currentTime);
    moving.forEach((a) => (a.currentTime = Number(a.effect!.getComputedTiming().endTime) - 0.1));
    // (Decamp's orb is wherever the sun is: sunmap.client.ts. Measured from its own place)
    const disc = col.querySelector<SVGGElement>('.node')!;
    const off = disc.style.translate;
    disc.style.translate = '';
    const box = col.getBBox();
    disc.style.translate = off;
    // (and room for it over the map)
    if (orbs && key === 'decamp') (box.y -= 64), (box.height += 64);
    moving.forEach((a, i) => (a.currentTime = were[i]));
    // (and as close in as Decamp Records, the widest, so orbs and names are one
    // size from page to page; Decamp's map fits itself)
    const span = orbs && key !== 'decamp' ? svg.querySelector<SVGGElement>('.colony[data-node="recording"]')!.getBBox() : box;
    const [bw, bh] = [Math.max(box.width, span.width), Math.max(box.height, span.height)];
    // The page sits on the right or the left (CSS), so the colony takes the
    // other side.
    const r = svg.getBoundingClientRect();
    const pr = panel.getBoundingClientRect();
    const onLeft = pr.left + pr.width / 2 < r.left + r.width / 2;
    // (the orbs look: all the way to the window's edge, past the drawing's)
    const [from, to] = orbs ? [0, document.documentElement.clientWidth] : [r.left, r.right];
    const free = onLeft ? to - pr.right : pr.left - from;
    const share = phone.matches ? 1 : Math.min(1, Math.max(0.3, free / r.width));
    const pad = 28;
    // the orbs look: the player's always along the bottom, so stay clear of it
    const foot = orbs && !phone.matches ? Math.min(0.2, 34 / r.height) : 0;
    const vw = Math.max((bw + 2 * pad) / share, ((bh + 2 * pad) / (1 - foot)) * ratio, W0 * 0.42);
    const vh = vw / ratio;
    const cx = box.x + box.width / 2;
    const middle = onLeft ? to - free / 2 : from + free / 2;
    const x0 = cx - vw * (phone.matches ? 0.5 : orbs ? (middle - r.left) / r.width : onLeft ? 1 - share / 2 : share / 2);
    const y0 = box.y + box.height / 2 - (vh * (1 - foot)) / 2;
    const lo = phone.matches ? 0.02 : (onLeft ? pr.right - r.left : from - r.left) / r.width;
    const hi = phone.matches ? 0.98 : (onLeft ? to - r.left : pr.left - r.left) / r.width;
    base = { svg, key, box: [x0, y0, vw, vh], lo, hi, foot };
    markPicked();
    if (switching || again || !orbs) tweenBox(svg, orbs ? leanIn() : base.box, still, via ? TRAVEL : undefined);

    // The page grows out of the node as a circle, like the About panel.
    if (switching && !still && !reduce.matches) {
      const disc = svg.querySelector<SVGGElement>(`.colony[data-node="${key}"] .node`)!;
      const now = disc.getBoundingClientRect();
      // when travelling it waits for us to get there, so start from where the
      // node will be by then
      const at = disc.transform.baseVal.getItem(0).matrix;
      const x = (via ? r.left + ((at.e - x0) / vw) * r.width : now.left + now.width / 2) - pr.left;
      const y = (via ? r.top + ((at.f - y0) / vh) * r.height : now.top + now.height / 2) - pr.top;
      panel.animate(
        { clipPath: [circle(0, x, y), circle(Math.hypot(pr.width, pr.height) * 1.2, x, y)] },
        { duration: 800, delay: via ? TRAVEL * 0.6 : 150, easing: EASE, fill: 'backwards' },
      );
    }

    if (project) {
      const row =
        panel.querySelector<HTMLElement>(`[data-item="${CSS.escape(project)}"]`) ??
        [...panel.querySelectorAll<HTMLElement>('.item')].find((it) => it.querySelector('.item-name')?.textContent?.trim().startsWith(project));
      if (row) {
        const drop = row.closest('details');
        if (drop) drop.open = true;
        row.classList.remove('flash');
        void row.offsetWidth;
        row.classList.add('flash');
        if (switching || !orbs || !phone.matches) row.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
    }
    // (the orbs look: picking an orb there keeps you with the drawing)
    if (phone.matches && !still && (switching || !orbs)) {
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
    markPicked();
    setColony(key, false);
    fadeOthers(svg, null);
    tweenBox(svg, fullBox.get(svg)!);
    nets.filter((n) => n !== svg).forEach((n) => n.setAttribute('viewBox', fullBox.get(n)!.join(' ')));
    // (unless it's been opened again in the meantime)
    const hide = () => current !== key && (panel.hidden = true);
    if (reduce.matches) hide();
    else panel.animate({ opacity: [1, 0] }, { duration: 250 }).finished.then(hide);
    svg.querySelector<SVGGElement>(`.colony[data-node="${key}"] .node`)?.focus({ preventScroll: true });
  }

  // ---------- input ----------
  root.querySelectorAll<SVGGElement>('.node').forEach((node) => {
    const key = node.closest<SVGGElement>('.colony')!.dataset.node!;
    // in focus: click to back out; otherwise: grow it and bring it into focus
    onActivate(node, () => {
      // on the way in, picking a block plays it
      if (root.classList.contains('intro')) return root.dispatchEvent(new CustomEvent('myc-pick', { detail: key }));
      current === key ? unfocus() : focusOn(key);
    });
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
      // (the orbs look: picked again, it takes its small ones back in)
      const drop = orbs && panelFor(col.dataset.node!).querySelector<HTMLDetailsElement>(`details[open][data-drop="${CSS.escape(tip.dataset.name!)}"]`);
      if (drop) return void (drop.open = false);
      focusOn(col.dataset.node!, tip.dataset.name!);
    });
  });
  // a small one with orbs of its own: out they come, or back in
  root.querySelectorAll<SVGGElement>('.small.opens').forEach((s) =>
    onActivate(s, () => {
      const d = panelFor(s.dataset.node!).querySelector<HTMLDetailsElement>(`details[data-drop="${CSS.escape(s.dataset.drop!)}"] details[data-entry="${s.dataset.entry}"]`)!;
      d.open = !d.open;
    }),
  );
  // Click anywhere off the drawing and its page to back out. The press has to
  // start out there too, so dragging to select text doesn't count, nor does a
  // click that's only closing an open menu.
  const keep = '.focus, .colony, .moon, .rings, .area, .small, .bridge, .jukebox, .player, .eggs, a, button, input, label, dialog, [role="button"]';
  const isOut = (e: Event) => e.target instanceof Element && !e.target.closest(keep);
  let pressedOut = false;
  document.addEventListener(
    'pointerdown',
    (e) => (pressedOut = isOut(e) && !document.querySelector('dialog[open], [aria-expanded="true"]:not(.node)')),
    true,
  );
  document.addEventListener('click', (e) => {
    // (out of the rings first, if they're open)
    if (current && pressedOut && isOut(e) && !closeRings()) unfocus();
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
    if (e.key === 'Escape' && current && !document.querySelector('dialog[open]') && !closeRings()) unfocus();
  });

  // The browser's Back / Forward: follow the URL to a silo, or out to the drawing.
  addEventListener('popstate', () => {
    const panel = [...root.querySelectorAll<HTMLElement>('.focus')].find((f) => f.dataset.url === location.pathname);
    const key = panel?.dataset.pillar;
    if (key) focusOn(key, undefined, { push: false });
    else unfocus({ push: false });
    document.title = panel?.dataset.title ?? home.title;
  });

  // An orb picked in the About panel (AboutPanel.astro)
  root.addEventListener('silo:open', (e) => {
    const { key } = (e as CustomEvent<{ key: string }>).detail;
    if (key !== current) focusOn(key);
  });

  initJukebox(root);

  // Landed on a silo's own URL: it's already open in the HTML; zoom to it.
  if (root.dataset.focus) focusOn(root.dataset.focus, undefined, { still: true, push: false });
}
