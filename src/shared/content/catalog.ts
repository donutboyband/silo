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

/** The scrolling strip under the Silo title. Change the text to post news. */
export const banner = {
  text: 'Decamp Mag Issue 0.1 · Kalamazoo, MI · 2026 · Read the one-sheet',
  url: '/decamp/one-sheet/',
};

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

export interface Item {
  no: string;
  name: string;
  desc: string;
  url?: string;
  /** Not out yet: rendered dim, not linked. */
  soon?: boolean;
  /** For Decamp issues: the year it happens, e.g. '2026'. */
  year?: string;
  /** For places (Decamp issues): puts a dot on the map. [latitude, longitude] */
  at?: [number, number];
  /** For Sandbox's projects: the mark on its app icon (an SVG in public/), which stands in for its dot. */
  icon?: string;
  /** Projects in other silos this one is tied to (by name): a mycelium
   * thread runs between them, and clicking it goes to the other one. */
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
  items: Item[];
}

/** Decamp's own website (its own project, port 3004). It isn't online yet, so
 * it's only linked while running locally: once it has a domain, put that here
 * in place of undefined. */
const decampSite: string | undefined = import.meta.env.DEV ? 'http://localhost:3004/' : undefined;

export const pillars: Pillar[] = [
  {
    name: 'Silo Recording',
    key: 'recording',
    desc: 'A remote residential recording studio outside of Chicago.',
    items: [
      {
        no: '1',
        name: 'The Studio',
        desc: 'A recording studio.',
        url: `mailto:${label.contact}?subject=Studio`,
      },
      {
        no: '2',
        name: 'The Label',
        desc: 'Records released by Silo.',
        url: `mailto:${label.contact}?subject=Label`,
      },
      {
        no: '3',
        name: 'Artist Residency',
        links: ['Willow'],
        desc: 'Our quarterly artist residency.',
        url: `mailto:${label.contact}?subject=Residency`,
      },
    ],
  },
  {
    name: 'Decamp Mag',
    key: 'decamp',
    url: decampSite,
    urlLabel: 'Visit the Decamp Mag website',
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
        url: 'https://willow.fm',
      },
      {
        no: '2',
        name: 'Song Seed',
        desc: 'A weekly deep dive into a selected record.',
        url: 'https://drop.willow.fm',
      },
    ],
  },
  {
    name: 'Sandbox',
    key: 'label',
    desc: 'Music toys for fun and experimentation.',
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
        url: 'https://playmaison.app',
      },
    ],
  },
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
