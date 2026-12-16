import { social } from './catalog';

/** The Instagram and X menus in the top bar. */
export const socialMenus = [
  { id: 'instagram' as const, title: 'Instagram', account: social.instagram },
  { id: 'twitter' as const, title: 'X / Twitter', account: social.twitter },
];
