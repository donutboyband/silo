// What the banner shows that changes by the minute: Chicago teams' games, some
// stocks, L trains, and the weather in Kalamazoo. Fetched on the server (worker.ts, or
// astro.config.mjs in development) and served as /live.json, so visitors only
// ever talk to this site. All free, keyless feeds; ESPN's, CNBC's and
// the CTA's train map aren't official, so whatever fails is simply left out.

import type { Icon } from '@shared/lib/dot-icons';

const TEAMS = [
  'football/nfl/teams/chi', // Bears
  'basketball/nba/teams/chi', // Bulls
  'baseball/mlb/teams/chc', // Cubs
  'baseball/mlb/teams/chw', // White Sox
  'hockey/nhl/teams/chi', // Blackhawks
  'basketball/wnba/teams/chi', // Sky
  'soccer/usa.1/teams/182', // Fire
];
/** Tesla always shows, and one of the others, picked at random each visit */
const STOCKS = ['TSLA', 'CAKE', 'HOG', 'WOOF', 'BOOT', 'PLAY', 'SPOT'];

/** the L's lines, by the letters the CTA's map goes by */
const L: Record<string, string> = { R: 'Red', B: 'Blue', T: 'Brown', G: 'Green', O: 'Orange', V: 'Pink', P: 'Purple', Y: 'Yellow' };

export interface Live {
  games: { icon: Icon; text: string }[];
  stocks: string[];
  /** where a train is right now, one for each line that's running */
  trains: string[];
  /** in Kalamazoo, in Fahrenheit */
  degrees?: number;
}

const get = async (url: string): Promise<any> => {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news-ticker)' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

const chicago = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString('en-US', { timeZone: 'America/Chicago', ...o });
const HOUR = 3_600_000;

/** One game, as the banner says it; nothing unless it's on, over today, or later today. */
export function sayGame(e: any, now = new Date()): string | undefined {
  const c = e.competitions[0];
  const type = c.status.type;
  const at = new Date(e.date);
  const side = (s: string) => c.competitors.find((t: any) => t.homeAway === s);
  const [away, home] = [side('away'), side('home')];
  const name = (t: any) => t.team.shortDisplayName;
  const score = `${name(away)} ${away.score?.displayValue ?? 0} · ${name(home)} ${home.score?.displayValue ?? 0}`;
  if (type.state === 'in') return `${score} · ${type.shortDetail}`;
  if (type.state === 'post') return type.completed && now.getTime() - at.getTime() < 16 * HOUR ? `Final · ${score}` : undefined;
  const day = (d: Date) => chicago(d, { dateStyle: 'short' });
  if (day(at) !== day(now)) return;
  const night = Number(chicago(at, { hour: 'numeric', hourCycle: 'h23' })) >= 17;
  return `${name(away)} at ${name(home)} · ${night ? 'Tonight' : 'Today'} ${chicago(at, { hour: 'numeric', minute: '2-digit' })} CT`;
}

/** Any one of a line's trains, and the stop it's coming up on. (The feed is
 * made for the CTA's own page, so the names have bits of that in them.) */
export function sayTrain(on: any): string | undefined {
  const plain = (s: string) => s.replace(/<.*|&nbsp;.*| \(.*/s, '').trim();
  const says = (on.Markers ?? []).flatMap((m: any) => {
    const next = plain(m.Predictions?.[0]?.[1] ?? ''), to = plain(m.DestName ?? '');
    return m.IsSched || !next || !to || next.length > 28 ? [] : [`${L[on.Line]} Line to ${to} · Next stop ${next}`];
  });
  return says[Math.floor(Math.random() * says.length)];
}

export async function live(): Promise<Live> {
  const or = <T>(p: Promise<T>, none: T) => p.catch(() => none);
  const [teams, stocks, trains, degrees] = await Promise.all([
    Promise.all(TEAMS.map((t) => or(get(`https://site.api.espn.com/apis/site/v2/sports/${t}`).then((d) => (d.team.nextEvent ?? []) as any[]), []))),
    or(
      get(`https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=${STOCKS.join('%7C')}&requestMethod=itv&noform=1&output=json`).then((d) =>
        (d.FormattedQuoteResult.FormattedQuote as any[])
          .filter((q) => q.last)
          .map((q) => {
            const by = parseFloat(q.change_pct) || 0; // ("UNCH" when it hasn't moved)
            return `${q.symbol} $${q.last} ${by < 0 ? '▼' : '▲'}${Math.abs(by).toFixed(2)}%`;
          }),
      ),
      [] as string[],
    ),
    or(
      get(`https://www.transitchicago.com/traintracker/PredictionMap/tmTrains.aspx?line=${Object.keys(L).join('%2C')}&MaxPredictions=1`).then((d) =>
        (d.dataObject as any[]).filter((on) => L[on.Line]).flatMap((on) => sayTrain(on) ?? []),
      ),
      [] as string[],
    ),
    or(
      get('https://api.weather.gov/stations/KAZO/observations/latest').then((d) => {
        const c = d.properties.temperature.value;
        return typeof c === 'number' ? Math.round(c * 1.8 + 32) : undefined;
      }),
      undefined,
    ),
  ]);
  // (Cubs against Sox is one game, not two)
  const games = new Map<string, Live['games'][number]>();
  teams.forEach((events, i) => {
    const icon = TEAMS[i].split('/')[0] as Icon; // (named for the sports)
    for (const e of events) {
      try {
        const text = sayGame(e);
        if (text) games.set(e.id, { icon, text });
      } catch {}
    }
  });
  return { games: [...games.values()], stocks, trains, degrees };
}
