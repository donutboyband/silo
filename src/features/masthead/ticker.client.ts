// Runs the banner: steps the board left a dot at a time, like an LED sign
// (WAAPI, so the CSP has nothing to allow), and fills in its live lines: the
// scores, stocks, trains and weather from /live.json (src/live), and a few it works out
// itself. Hovering holds it.
import type { BannerItem } from '@shared/content/catalog';
import type { Live } from '../../live/live';
import { find, type EggId } from '@shared/lib/eggs';
import { icons, type Icon } from '@shared/lib/dot-icons';
import { draw, PX, ROWS, SEP } from './board';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const DAY = 86_400_000;
const pick = Math.random(); // which stock it is, this visit
let news: Live = { games: [], stocks: [], trains: [] };

/** how much of the moon is lit, 0 to 1 */
const moon = (now: Date) => {
  const age = ((now.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / DAY) % 29.530588;
  return (1 - Math.cos((age / 29.530588) * 2 * Math.PI)) / 2;
};
/** days until June 21st */
const summer = (now: Date) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = new Date(now.getFullYear(), 5, 21);
  if (next < today) next.setFullYear(next.getFullYear() + 1);
  return Math.round((next.getTime() - today.getTime()) / DAY);
};

function lines(item: BannerItem): { text: string; url?: string; egg?: EggId; icon?: Icon }[] {
  if ('text' in item) return [item];
  const now = new Date();
  const say = (icon: Icon | undefined, ...text: string[]) => text.map((t) => ({ text: t, icon }));
  switch (item.live) {
    case 'games':
      return news.games;
    case 'stocks': {
      const [first, ...rest] = news.stocks;
      const two = first ? [first, ...(rest.length ? [rest[Math.floor(pick * rest.length)]] : [])] : [];
      return two.flatMap((t) => say(t.split(' ')[0] in icons ? (t.split(' ')[0] as Icon) : undefined, t));
    }
    // two of them, never on the same line
    case 'train':
    case 'another-train': {
      const all = news.trains;
      const i = Math.floor(pick * all.length);
      if (item.live === 'train') return all.length ? say('train', all[i]) : [];
      return all.length > 1 ? say('train', all[(i + (all.length >> 1)) % all.length]) : [];
    }
    case 'kalamazoo': {
      const time = now.toLocaleTimeString('en-US', { timeZone: 'America/Detroit', hour: 'numeric', minute: '2-digit' });
      return say('thermometer', `Kalamazoo · ${time}${news.degrees === undefined ? '' : ` · ${news.degrees}°`}`);
    }
    case 'moon':
      return [{ text: `The moon is ${Math.round(moon(now) * 100)}% full`, egg: 'moon', icon: 'moon' }];
    case 'summer': {
      const n = summer(now);
      return say('sun', n ? `${n} day${n === 1 ? '' : 's'} until summer` : 'First day of summer');
    }
  }
}

const NS = 'http://www.w3.org/2000/svg';
function board(text: string, icon?: Icon) {
  const { d, marks, cols } = draw(text, icon);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', text === SEP ? 'sep' : 'msg');
  svg.setAttribute('width', String(cols * PX));
  svg.setAttribute('height', String(ROWS * PX));
  svg.setAttribute('viewBox', `0 0 ${cols} ${ROWS}`);
  svg.setAttribute('aria-hidden', 'true');
  for (const { d: dots, ink } of [{ d, ink: '' }, ...marks])
    for (const halo of ['halo ', '']) {
      const p = document.createElementNS(NS, 'path');
      if (halo + ink) p.setAttribute('class', (halo + ink).trim());
      p.setAttribute('d', dots);
      svg.append(p);
    }
  return { svg, cols };
}

document.querySelectorAll<HTMLElement>('.ticker').forEach((t) => {
  const items: BannerItem[] = JSON.parse(t.dataset.banner!);
  const track = t.querySelector<HTMLElement>('.track')!;
  const groups = [...track.querySelectorAll<HTMLElement>('.group')];
  let run: Animation | undefined;
  let held = false;

  const fill = () => {
    let cols = 0;
    // (just after an update, the news can be in another version's form: leave that out)
    const all = items.flatMap(lines).filter((l) => typeof l.text === 'string');
    groups.forEach((g, again) => {
      g.replaceChildren(
        ...all.flatMap(({ text, url, egg, icon }) => {
          const line = document.createElement(url ? 'a' : 'span');
          line.className = 'line';
          if (url) line.setAttribute('href', url);
          if (egg) line.addEventListener('click', () => find(egg));
          if (url && again) line.tabIndex = -1;
          const said = document.createElement('span');
          said.className = 'sr';
          said.textContent = text;
          const [a, b] = [board(text, icon), board(SEP)];
          line.append(said, a.svg);
          if (!again) cols += a.cols + b.cols;
          return [line, b.svg];
        }),
      );
    });
    return cols;
  };
  /** one trip across, `from` milliseconds in; then what's changed goes in, out
   * of sight, as it starts over */
  const go = (from = 0) => {
    const cols = fill();
    run?.cancel();
    if (reduce.matches) return;
    run = track.animate({ transform: ['translateX(0)', `translateX(-${cols * PX}px)`] }, { duration: cols * 66, easing: `steps(${cols})`, fill: 'forwards' });
    run.currentTime = from;
    if (held) run.pause();
    run.onfinish = () => go();
  };
  const load = async () => {
    try {
      // (Cloudflare has browsers keep it for hours, so ask past their copy)
      const r = await fetch('/live.json', { cache: 'no-store' });
      if (r.ok) news = { ...news, ...(await r.json()) };
    } catch {} // the rest of the banner carries on without it
  };
  go();
  load().then(() => go(Number(run?.currentTime ?? 0)));
  setInterval(() => document.hidden || load(), 60_000);
  const hold = (on: boolean) => {
    held = on;
    if (on) run?.pause();
    else run?.play();
  };
  t.addEventListener('mouseenter', () => hold(true));
  t.addEventListener('mouseleave', () => hold(false));
  t.addEventListener('focusin', () => hold(true));
  t.addEventListener('focusout', () => ((t.scrollLeft = 0), hold(false)));
});
