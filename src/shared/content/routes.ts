// Every URL on the site, in one place. Pages are built as folders
// (/recording/index.html), and Cloudflare serves them with a trailing slash,
// so links use that form.
import { label, type Pillar, type PillarKey } from './catalog';

export const routes = {
  home: '/',
  /** a silo in focus on the homepage drawing */
  silo: (key: PillarKey) => `/${key}/`,
  decampOneSheet: '/decamp/one-sheet/',
};

/** The page title for the homepage, or for a silo in focus. */
export const titleFor = (p?: Pillar) => (p ? `${p.name} · ${label.name}` : label.name);
