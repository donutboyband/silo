export const label = {
  /** The main name: the big title, page titles, About. */
  name: 'Myco',
  contact: 'casey@silorecording.com',
  year: '2026',
};

/**
 * The About panel (opens from the SILO title). PLACEHOLDER copy: swap in the
 * real manifesto and team. House style: no em dashes in site copy.
 */
export const about = {
  summary: [
    'Myco is four things that share one roof. A recording studio, label and residency. A traveling music collective. Tools for the people who make records. And a label for small, fun music software.',
    'No silo is the home base. Each one stands on its own, and together they make Myco.',
  ],
  team: [
    { name: 'Casey Bruce', role: 'Role TBD', bio: 'A line or two about Casey goes here.' },
    { name: 'Name TBD', role: 'Role TBD', bio: 'A line or two about the second founder goes here.' },
  ],
};

/** The scrolling strip under the Silo title. Change the text to post news. */
export const banner = {
  text: 'DeCamp Issue 0.1 · Kalamazoo, MI · 2026 · Read the one-sheet',
  url: '/decamp/one-sheet/',
};

/** The four silos. Each key has a [data-pillar] colour in src/styles/silo.css
 * and a mark at public/silo/marks/<key>.svg. */
export type PillarKey = 'recording' | 'decamp' | 'creators' | 'label';

/** The names the social accounts go by. */
export type AccountName = 'Silo' | 'DeCamp' | 'Willow';

export interface Account {
  name: AccountName;
  /** Colour key: a pillar key, or 'all' for Silo itself (white). */
  key: PillarKey | 'all';
  handle?: string;
  /** Leave out until the account exists; it shows as "soon", unlinked. */
  url?: string;
}

/** Social accounts in the top-right dropdowns. Placeholders for now. */
export const social: { instagram: Account[]; twitter: Account[] } = {
  instagram: [
    { name: 'Silo', key: 'all' },
    { name: 'DeCamp', key: 'decamp' },
    { name: 'Willow', key: 'creators' },
  ],
  twitter: [
    { name: 'Silo', key: 'all' },
    { name: 'DeCamp', key: 'decamp' },
    { name: 'Willow', key: 'creators' },
  ],
};

export interface Item {
  no: string;
  name: string;
  desc: string;
  url?: string;
  /** Not out yet: rendered dim, not linked. */
  soon?: boolean;
  /** For DeCamp issues: the year it happens, e.g. '2026'. */
  year?: string;
  /** For places (DeCamp issues): puts a dot on the map. [latitude, longitude] */
  at?: [number, number];
  /** For Sandbox's projects: the toy it's drawn as in the sandbox. */
  toy?: 'house' | 'record';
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
  /** Which accounts in `social` this silo's Instagram / X icons point to. */
  socialName: AccountName;
  /** What the jukebox plays for this silo. Without a `src` it plays a
   * placeholder loop made in the browser. */
  music?: { title: string; artist?: string; src?: string };
  /** Optional page for the pillar itself, linked from inside the open silo. */
  url?: string;
  urlLabel?: string;
  items: Item[];
}

/** DeCamp's own website (its own project, port 3004). It isn't online yet, so
 * it's only linked while running locally: once it has a domain, put that here
 * in place of undefined. */
const decampSite: string | undefined = import.meta.env.DEV ? 'http://localhost:3004/' : undefined;

export const pillars: Pillar[] = [
  {
    name: 'Silo Recording',
    key: 'recording',
    socialName: 'Silo',
    desc: 'A recording studio, a record label, and an artist residency.',
    items: [
      {
        no: '1',
        name: 'The Studio',
        desc: 'A recording studio. Write to book time.',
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
        desc: 'Artists come to stay and make a record.',
        url: `mailto:${label.contact}?subject=Residency`,
      },
    ],
  },
  {
    name: 'DeCamp',
    key: 'decamp',
    socialName: 'DeCamp',
    url: decampSite,
    urlLabel: 'Visit the DeCamp website',
    desc: 'A traveling music collective. A new location every issue, two issues a year: a four-song EP on vinyl and a print zine about the place.',
    items: [
      {
        no: '0.1',
        year: '2026',
        name: 'Kalamazoo, MI',
        at: [42.2917, -85.5872],
        labelSide: 'above',
        desc: 'Issue 0.1, 2026. DeCamp is a traveling music collective: twice a year we rent a house somewhere with a sound, set up a mobile studio, and write and record a four-song EP in a week. Each issue is a limited vinyl pressing plus a print zine about the city, its studios, venues and the people making music there.',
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
        desc: 'Issue 01, 2027. The next DeCamp residency: a week in Asheville, a four-song EP recorded on location, and a zine on the city’s music.',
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
    socialName: 'Willow',
    desc: 'Software for independent artists and the people they make records with.',
    items: [
      {
        no: '1',
        name: 'Willow',
        desc: 'A marketplace where independent artists pay for producers, engineers, session players, mastering, cover art and promo with points in the song instead of cash. Points sit in escrow until the work is approved, then Willow distributes the song and pays every collaborator their share of the royalties automatically.',
        url: 'https://willow.decamp.fm',
      },
      {
        no: '2',
        name: 'Song Seed',
        desc: 'One unreleased song every Monday, then the story of how it was made, a day at a time: the interview, the room, the credits, the session photos and every version from voice memo to master. You live with it for five days before anyone else hears it.',
        url: 'https://songseed.decamp.fm',
      },
    ],
  },
  {
    name: 'Sandbox',
    key: 'label',
    socialName: 'Silo',
    desc: 'Music toys for fun and experimentation.',
    items: [
      {
        no: '1',
        name: 'Linernotes',
        toy: 'record',
        links: ['Willow'],
        desc: 'The liner notes streaming forgot.',
        url: 'https://sleeve-smoky.vercel.app/',
      },
      {
        no: '2',
        name: 'Maison',
        toy: 'house',
        desc: 'A filter house toy.',
        url: 'https://maison.decamp.fm',
      },
    ],
  },
];

/** The DeCamp one-sheet (/decamp/one-sheet/): what inspired it, and its own Substack. */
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
