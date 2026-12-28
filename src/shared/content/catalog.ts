import type { EggId } from '../lib/eggs';
export const label = {
  /** The main name: the big title, page titles, About. */
  name: 'Decamp',
  contact: 'casey@silorecording.com',
  year: '2026',
};

/**
 * The About panel (opens from the SILO title). PLACEHOLDER copy: swap in the
 * real manifesto and team. House style: no em dashes in site copy.
 */
export const about = {
  summary: [
    'Decamp is four things that share one roof. A recording studio, label and residency. A traveling music collective. Tools for the people who make records. And a label for small, fun music software.',
    'No silo is the home base. Each one stands on its own, and together they make Decamp.',
  ],
  team: [
    { name: 'Casey Bruce', role: 'Role TBD', bio: 'A line or two about Casey goes here.' },
    { name: 'Name TBD', role: 'Role TBD', bio: 'A line or two about the second founder goes here.' },
  ],
};

/** The small print, bottom left. Leave a url out until there is one; it shows unlinked. */
export const credits: { text: string; by: string; url?: string }[] = [
  { text: 'Art powered by', by: 'Portrait' },
  { text: 'Royalty splits powered by', by: 'Willow', url: 'https://willow.decamp.fm' },
];

/** The four silos. Each key has a [data-pillar] colour in src/styles/silo.css
 * and a mark at public/silo/marks/<key>.svg. */
export type PillarKey = 'recording' | 'decamp' | 'creators' | 'label';

export interface Account {
  name: string;
  handle?: string;
  /** Leave out until the account exists; it shows as "soon", unlinked. */
  url?: string;
}

/** The social accounts in the top-right dropdowns: one each for all of Decamp,
 * not one per silo. Placeholders for now. */
export const social: { instagram: Account; twitter: Account } = {
  instagram: { name: label.name },
  twitter: { name: label.name },
};

/** One line in a dropdown. Leave a url out until there is one; it shows unlinked. */
export interface Entry {
  name?: string;
  /** Where it is: spelled out in lights, dimmed while it's coming soon. */
  place?: string;
  url?: string;
  soon?: boolean;
  /** For an issue: its number, in place of 1, 2, 3. */
  issue?: string;
  /** On its project's `map`: [latitude, longitude], and which side its name goes. */
  at?: [number, number];
  labelSide?: 'left' | 'right';
  /** What it opens into in turn: its own orbs, round it, and a dropdown in the dropdown. */
  list?: Entry[];
  /** The project on the drawing this is (by name): clicking that opens to here. */
  item?: string;
}

export interface Item {
  no: string;
  name: string;
  desc: string;
  url?: string;
  /** What drops down when it's opened in the list (the orbs look). */
  list?: Entry[];
  /** Opens as rings of orbs round its own (the orbs look), from the inside out,
   * three at most, and folds down again to a list for each. The first holds its
   * `list`; the others their own. Places not taken stay open. */
  rings?: { name: string; list?: Entry[] }[];
  /** Opens as a close-up map of one area, in dots like Decamp Mag's, with its
   * `list` where they are on it (the orbs look). For a new one: lib/areas.ts in
   * features/mycelium, then scripts/area-photos.mjs. */
  map?: 'Chicagoland';
  /** Not out yet: rendered dim, not linked. */
  soon?: boolean;
  /** For Decamp issues: the year it happens, e.g. '2026'. */
  year?: string;
  /** For places (Decamp issues): puts a dot on the map. [latitude, longitude] */
  at?: [number, number];
  /** For Sandbox's projects: the mark on its app icon (an SVG in public/), which stands in for its dot. */
  icon?: string;
  /** Projects this one is tied to (by name): a mycelium thread runs between
   * them, and clicking it goes to the other one. (Between two projects in the
   * same silo, only the orbs look draws it.) */
  links?: string[];
  /** For places: the place whose thread this one grows on from (by name). */
  via?: string;
  /** Which side of its dot the map label sits on (default right). */
  labelSide?: 'left' | 'right' | 'above' | 'below';
  /** The same on the narrow (phone) drawing, where labels go above or below (default above). */
  labelSideTall?: 'above' | 'below';
  /** On the phone drawing, shift a centred label sideways by this much. */
  labelNudgeTall?: number;
}

export interface Pillar {
  name: string;
  key: PillarKey;
  /** General description, shown at the top when the silo opens. */
  desc: string;
  /** What the jukebox plays for this silo. Without a `src` it plays a
   * placeholder loop made in the browser. */
  music?: { title: string; artist?: string; src?: string };
  /** Optional page for the pillar itself, linked from inside the open silo. */
  url?: string;
  urlLabel?: string;
  /** It's getting its own website, which isn't up yet. (Platforms and Sandbox
   * never will: only their projects have one.) */
  siteSoon?: boolean;
  items: Item[];
  /** What the orbs look lists on its page, if that isn't its items. */
  rows?: Pick<Item, 'name' | 'url' | 'list' | 'rings'>[];
}

/** Decamp's own website (its own project, port 3004). It isn't online yet, so
 * it's only linked while running locally: once it has a domain, put that here
 * in place of undefined. */
const decampSite: string | undefined = import.meta.env.DEV ? 'http://localhost:3004/' : undefined;

export const pillars: Pillar[] = [
  {
    name: 'Decamp Records',
    key: 'recording',
    siteSoon: true,
    desc: 'A suite of studios that offers label and artist residency services.',
    items: [
      {
        no: '1',
        name: 'Studios',
        desc: 'Recording studios.',
        url: `mailto:${label.contact}?subject=Studio`,
        map: 'Chicagoland',
        list: [
          { name: 'Silo Studios', place: 'Woodstock', at: [42.3147, -88.4487], labelSide: 'right' },
          { name: 'Ivy Studios', place: 'Chicago', at: [41.8781, -87.6298], labelSide: 'right', soon: true },
        ],
      },
      {
        no: '2',
        name: 'Music',
        desc: 'Records released by Silo.',
        url: `mailto:${label.contact}?subject=Music`,
        // PLACEHOLDER releases
        list: [{ name: 'J. Pastel' }, { name: 'Casey Bruce' }],
        rings: [
          { name: 'Signed' },
          { name: 'Residency', list: [{ name: 'Artist TBD' }, { name: 'Artist TBD' }, { name: 'Artist TBD' }] },
          { name: 'Singles', list: [{ name: 'Karma' }] },
        ],
      },
      {
        no: '3',
        name: 'The Label',
        links: ['Willow'],
        desc: 'Our record label.',
        url: `mailto:${label.contact}?subject=Label`,
        // Campaigns: unorthodox marketing campaigns for the artists and songs we
        // sign. PLACEHOLDER: the other two are still to be decided
        list: [
          // PLACEHOLDER campaigns: each will open to show what we did
          { name: 'Campaigns', list: [{ name: 'Campaign 1' }, { name: 'Campaign 2' }, { name: 'Campaign 3' }, { name: 'Campaign 4' }, { name: 'Campaign 5' }] },
          { name: 'TBD' },
          { name: 'TBD' },
        ],
      },
    ],
  },
  {
    name: 'Decamp Mag',
    key: 'decamp',
    url: decampSite,
    urlLabel: 'Visit the Decamp Mag website',
    rows: [
      {
        name: 'Locations',
        list: [
          { issue: '0.1', place: 'Kalamazoo, Michigan', item: 'Kalamazoo, MI', url: decampSite },
          { issue: '1', place: 'Asheville, North Carolina', item: 'Asheville, NC', soon: true },
          { issue: '2', place: 'Catskill, New York', item: 'Catskill, NY', soon: true },
        ],
      },
    ],
    desc: 'Decamp is a traveling music collective. Twice a year, a small group of musicians, an engineer, a producer, and a creative director packs up and goes to a place chosen for its culture, its music history, its energy. We rent a house, set up a mobile studio, and spend a week writing and recording a four-song EP.\n\nEach issue features the music-making process from start to finish alongside an in-depth look at the music culture of the city: the people, the places, and the history that define it. The result is two things released together: a limited-run vinyl record and a print zine.',
    items: [
      {
        no: '0.1',
        year: '2026',
        name: 'Kalamazoo, MI',
        at: [42.2917, -85.5872],
        labelSide: 'above',
        desc: 'Issue 0.1, 2026. Decamp is a traveling music collective: twice a year we rent a house somewhere with a sound, set up a mobile studio, and write and record a four-song EP in a week. Each issue is a limited vinyl pressing plus a print zine about the city, its studios, venues and the people making music there.',
        url: decampSite,
      },
      {
        no: '01',
        year: '2027',
        name: 'Asheville, NC',
        at: [35.5951, -82.5515],
        via: 'Kalamazoo, MI',
        labelSide: 'right',
        labelSideTall: 'below',
        desc: 'Issue 01, 2027. The next Decamp residency: a week in Asheville, a four-song EP recorded on location, and a zine on the city’s music.',
        soon: true,
      },
      {
        no: '02',
        year: '2028',
        name: 'Catskill, NY',
        at: [42.2173, -73.8646],
        via: 'Kalamazoo, MI',
        labelSide: 'above',
        desc: 'Issue 02, 2028. A week in the Catskills, a four-song EP recorded on location, and a zine on the place and its music.',
        soon: true,
      },
    ],
  },
  {
    name: 'Platforms',
    key: 'creators',
    desc: 'Software and tools to help artists create their best music.',
    items: [
      {
        no: '1',
        name: 'Willow',
        desc: 'Trade equity in your music for the creative services you need.',
        url: 'https://willow.decamp.fm',
      },
      {
        no: '2',
        name: 'Song Seed',
        links: ['Willow'],
        desc: 'A weekly deep dive into a selected record.',
        url: 'https://songseed.decamp.fm',
      },
    ],
  },
  {
    name: 'Sandbox',
    key: 'label',
    desc: 'Music toys and other miscellaneous ideas.',
    items: [
      {
        no: '1',
        name: 'Linernotes',
        icon: '/silo/marks/linernotes.svg',
        links: ['Willow'],
        desc: 'The liner notes streaming forgot.',
        url: 'https://sleeve-smoky.vercel.app/',
      },
      {
        no: '2',
        name: 'Maison',
        icon: '/silo/marks/maison.svg',
        desc: 'A filter house toy.',
        url: 'https://maison.decamp.fm',
      },
      {
        no: '3',
        name: 'Portrait',
        soon: true,
        desc: 'Generative art that grows with your list.',
      },
      {
        no: '4',
        name: 'Quarter Millie Martini',
        soon: true,
        desc: 'Counting to 250,000 martinis.',
      },
    ],
  },
];

/** The scrolling strip under the title, in order. Add anything: a line of text,
 * with a url if it goes somewhere. The `live` ones fill themselves in, and are
 * left out when there's nothing to say (features/masthead/ticker.client.ts, src/live). */
export type BannerItem = { text: string; url?: string } | { live: 'games' | 'stocks' | 'train' | 'another-train' | 'kalamazoo' | 'moon' | 'summer' };
const project = (name: string): BannerItem => {
  const it = pillars.flatMap((p) => p.items).find((it) => it.name === name)!;
  return { text: `${it.name} · ${it.desc.replace(/\.$/, '')}`, url: it.url };
};
export const banner: BannerItem[] = [
  { text: 'Decamp Mag Issue 0.1 · Kalamazoo, MI · 2026 · Read the one-sheet', url: '/decamp/one-sheet/' },
  { text: 'Silo Studios · Woodstock' },
  { live: 'games' },
  project('Willow'),
  { live: 'stocks' },
  { text: 'Decamp Mag Issue 1 · Asheville, NC · Coming soon' },
  { live: 'kalamazoo' },
  project('Maison'),
  { live: 'train' },
  { live: 'moon' },
  project('Song Seed'),
  { text: 'Ivy Studios · Chicago · Coming soon' },
  { live: 'another-train' },
  { live: 'summer' },
  project('Linernotes'),
  { text: 'Decamp Mag Issue 2 · Catskill, NY · Coming soon' },
];

/** The Easter eggs, in the order the checklist has them. The names are hidden
 * until they're found. What sets each one off is in the code (shared/lib/eggs.ts). */
export const eggs: { id: EggId; name: string }[] = [
  { id: 'moon', name: 'Full moon' }, // click the moon in the banner
  { id: 'owl', name: 'Night owl' }, // be here between midnight and 4
  { id: 'rotation', name: 'Full rotation' }, // play all four silos
  { id: 'roll-call', name: 'Roll call' }, // point at everyone on Music's rings
  { id: 'decamp', name: 'Say my name' }, // type decamp
];

/** The Decamp one-sheet (/decamp/one-sheet/): what inspired it, and its own Substack. */
export const decamp = {
  references: [
    { name: 'Unknown Mortal Orchestra: IC Series' },
    { name: 'Record Magazine', url: 'https://record-magazine.com/' },
    { name: 'WM Brown', url: 'https://wmbrownproject.com/magazine' },
    { name: 'Daybreak', url: 'https://www.daybreakpub.com/' },
    { name: 'Born Rival', url: 'https://bornrival.com/products/born-rival-magazine-volume-01' },
    { name: 'Electronic Sound', url: 'https://www.electronicsound.co.uk/' },
    { name: 'Heartbeat (Broccoli)', url: 'https://broccolimag.com/products/heartbeat-magazine-music-sound-emotion' },
  ] as { name: string; url?: string }[],
  /** Leave out until it exists; it shows unlinked. */
  substack: undefined as string | undefined,
};
