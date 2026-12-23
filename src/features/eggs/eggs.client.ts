// The Easter egg checklist. What's been found is remembered in this browser. An
// egg's name only shows once it's found. Two eggs live here; the others are
// where they're set off: the banner, the player and Music's rings.
import { dots, GLYPH_ROWS } from '@shared/lib/dotmatrix';
import { find, onFind, type EggId } from '@shared/lib/eggs';

const box = document.querySelector<HTMLElement>('.eggs');
if (box) {
  const eggs: { id: EggId; name: string }[] = JSON.parse(box.dataset.eggs!);
  const roll = box.querySelector<HTMLElement>('.eggs-roll')!;
  const list = roll.querySelector('ul')!;
  const button = box.querySelector('button')!;
  const news = box.querySelector<HTMLElement>('.eggs-new')!;

  const KEY = 'decamp-eggs';
  const found = new Set<string>();
  try {
    (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).forEach((id) => found.add(id));
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...found]));
    } catch {}
  };

  /** text in lights, and for screen readers */
  const lit = (text: string, cls = '', said = text) => {
    const NS = 'http://www.w3.org/2000/svg';
    const { d, cols } = dots(text);
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ width: cols * 2, height: GLYPH_ROWS * 2, viewBox: `0 0 ${cols} ${GLYPH_ROWS}`, 'aria-hidden': 'true', overflow: 'visible' })) svg.setAttribute(k, String(v));
    for (const c of ['halo', '']) {
      const p = document.createElementNS(NS, 'path');
      if (c) p.setAttribute('class', c);
      p.setAttribute('d', d);
      svg.append(p);
    }
    const span = document.createElement('span');
    span.className = cls;
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = said;
    span.append(sr, svg);
    return span;
  };

  const count = () => eggs.filter((e) => found.has(e.id)).length;
  const show = () => {
    button.replaceChildren(lit('Easter eggs'), lit(`${count()}/${eggs.length}`, '', `${count()} of ${eggs.length} found`));
    list.replaceChildren(
      ...eggs.map(({ id, name }) => {
        const li = document.createElement('li');
        const on = found.has(id);
        li.classList.toggle('found', on);
        li.append(lit(on ? '☑' : '☐', 'box', on ? 'Found:' : 'Not found yet'), lit(on ? name : '?????', '', on ? name : ''));
        return li;
      }),
    );
  };
  show();

  const open = (on: boolean) => {
    box.classList.toggle('open', on);
    button.setAttribute('aria-expanded', String(on));
    roll.inert = !on;
  };
  const isOpen = () => box.classList.contains('open');
  button.addEventListener('click', () => open(!isOpen()));
  document.addEventListener('pointerdown', (e) => box.contains(e.target as Node) || open(false));
  // Escape closes this first, before it closes the silo
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !isOpen()) return;
      e.stopImmediatePropagation();
      open(false);
      button.focus({ preventScroll: true });
    },
    true,
  );

  let hide = 0;
  onFind((id) => {
    const egg = eggs.find((e) => e.id === id);
    if (!egg || found.has(id)) return;
    found.add(id);
    save();
    show();
    news.replaceChildren(lit(`Found: ${egg.name}`));
    news.classList.add('on');
    clearTimeout(hide);
    hide = window.setTimeout(() => news.classList.remove('on'), 5000);
  });

  // typing the name
  let typed = '';
  document.addEventListener('keydown', (e) => {
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || (e.target as Element).closest?.('input:not([type="range"]), textarea')) return;
    typed = (typed + e.key.toLowerCase()).slice(-6);
    if (typed === 'decamp') find('decamp');
  });
  // here in the middle of the night
  setInterval(() => {
    if (!found.has('owl') && new Date().getHours() < 4 && !document.hidden && !document.querySelector('.myc.intro')) find('owl');
  }, 8000);

  // WORKING TOOL: forget them all, to try again
  if (import.meta.env.DEV) {
    const again = document.createElement('button');
    again.type = 'button';
    again.textContent = 'Reset eggs';
    again.addEventListener('click', () => (found.clear(), save(), show()));
    document.querySelector('.day-pick')?.append(again);
  }
}
