// The orb art page: keeps each subject's list (in this browser), and paints
// the orb from it as it changes.
import { reduceMotion as reduce } from '@shared/lib/reveal';
import { compose, type Entry, type Scene, type Style } from './compose';
import { renderer } from './render.client';
import { subjects } from './decamp';

const SAVE = 'orb-art-1';
const STYLES: Style[] = ['dark', 'petals', 'garden'];

export function studio(root: HTMLElement) {
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const brush = renderer();
  if (!brush) return;
  let saved: { lists?: Record<string, Entry[]>; who?: string; style?: Style } = {};
  try {
    saved = JSON.parse(localStorage.getItem(SAVE) ?? '{}');
  } catch {}
  const lists: Record<string, Entry[]> = Object.fromEntries(subjects.map((s) => [s.key, saved.lists?.[s.key] ?? [...s.start]]));
  // (lists saved before the name was put right)
  lists.recording.forEach((e) => e.name === 'Jay Pastel' && (e.name = 'J. Pastel'));
  let who = subjects.find((s) => s.key === saved.who) ?? subjects[0];
  let style: Style = saved.style ?? 'dark';
  let kind = 1;
  let shown = lists[who.key].length; // how far along its list we're looking
  let upto = 0; // and how far the picture's got
  let scenes = {} as Record<Style, Scene>;
  let stale = true; // the small ones need painting again

  const big = $<HTMLCanvasElement>('#big');
  const thumbs = [...root.querySelectorAll<HTMLButtonElement>('[data-style]')];
  const when = $<HTMLInputElement>('#when');
  const name = $<HTMLInputElement>('#name');

  const save = () => {
    try {
      localStorage.setItem(SAVE, JSON.stringify({ lists, who: who.key, style }));
    } catch {}
  };
  const recompose = () => {
    Object.values(scenes).forEach(brush.drop);
    scenes = Object.fromEntries(STYLES.map((s) => [s, compose(lists[who.key], s, who.palette)])) as Record<Style, Scene>;
    stale = true;
  };
  const show = () => {
    const list = lists[who.key];
    root.querySelectorAll<HTMLElement>('[data-who]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.who === who.key)));
    thumbs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === style)));
    when.max = String(list.length);
    when.value = String(shown);
    $('#count').textContent = `${shown} of ${list.length}`;
    $('#kinds').replaceChildren(
      ...who.kinds.map((k, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = k;
        b.setAttribute('aria-pressed', String(i === kind));
        b.addEventListener('click', () => ((kind = i), show(), name.focus()));
        return b;
      }),
    );
    $('#log').replaceChildren(
      ...list
        .map((e, i) => {
          const li = document.createElement('li');
          li.classList.toggle('later', i >= shown);
          const what = document.createElement('span');
          what.textContent = who.kinds[e.kind];
          const x = document.createElement('button');
          x.type = 'button';
          x.textContent = '×';
          x.setAttribute('aria-label', `Remove ${e.name}`);
          x.addEventListener('click', () => {
            list.splice(i, 1);
            shown = upto = list.length;
            recompose();
            show();
          });
          li.append(e.name, what, x);
          return li;
        })
        .reverse(),
    );
    save();
  };

  root.querySelectorAll<HTMLElement>('[data-who]').forEach((b) =>
    b.addEventListener('click', () => {
      who = subjects.find((s) => s.key === b.dataset.who)!;
      shown = lists[who.key].length;
      upto = 0;
      recompose();
      show();
    }),
  );
  thumbs.forEach((b) => b.addEventListener('click', () => ((style = b.dataset.style as Style), show())));
  when.addEventListener('input', () => ((shown = Number(when.value)), show()));
  $('#add').addEventListener('submit', (e) => {
    e.preventDefault();
    const said = name.value.trim();
    if (!said) return name.focus();
    const list = lists[who.key];
    upto = list.length; // so it's the new one that arrives
    list.push({ kind, name: said });
    shown = list.length;
    name.value = '';
    recompose();
    show();
  });
  $('#years').addEventListener('click', () => {
    const list = lists[who.key];
    // made up, and says so
    for (let i = 0; i < 24; i++) {
      const k = [1, 2, 3, 2, 1, 3, 2, 0][i % 8];
      list.push({ kind: k, name: `Example ${list.length + 1}` });
    }
    shown = list.length;
    recompose();
    show();
  });
  $('#reset').addEventListener('click', () => {
    lists[who.key] = [...who.start];
    shown = who.start.length;
    upto = 0;
    recompose();
    show();
  });
  $('#paper').addEventListener('click', (e) => {
    const on = root.toggleAttribute('data-paper');
    (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(on));
  });

  const put = (to: HTMLCanvasElement, s: Style, at: number, t: number) => {
    const dpr = Math.min(2, devicePixelRatio);
    const size = Math.round(to.clientWidth * dpr);
    if (!size) return;
    brush.paint(scenes[s], size, at, t, Math.max(1, dpr * (size > 400 ? 0.85 : 0.6)), who.seed);
    if (to.width !== size) to.width = to.height = size;
    const g = to.getContext('2d')!;
    g.clearRect(0, 0, size, size);
    g.drawImage(brush.canvas, 0, 0);
  };
  let last = performance.now(), t = 0, small = 0;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const still = reduce.matches;
    if (!still) t += dt;
    // new things open one after another, quicker when there's a lot to catch up on
    const gap = shown + 0.6 - upto;
    if (Math.abs(gap) > 0.001) {
      const step = dt * Math.max(0.8, Math.abs(gap) * 1.4);
      upto = still ? shown + 0.6 : gap > 0 ? Math.min(shown + 0.6, upto + step) : Math.max(shown + 0.6, upto - step);
      stale = true;
    }
    put(big, style, upto, t);
    // the small ones only now and then
    if (stale || now - small > 400) {
      small = now;
      stale = false;
      thumbs.forEach((b) => put(b.querySelector('canvas')!, b.dataset.style as Style, upto, t));
    }
  };
  recompose();
  show();
  requestAnimationFrame(frame);
}
