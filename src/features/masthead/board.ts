// The banner's LED board, for both the build (Masthead.astro) and the browser
// (ticker.client.ts).
import { dots, GLYPH_ROWS } from '@shared/lib/dotmatrix';
import { icons, inks, type Icon } from '@shared/lib/dot-icons';

/** screen pixels per dot */
export const PX = 3;
const PAD = 2, GAP = 6;
export const ROWS = GLYPH_ROWS + 2 * PAD;
/** what goes between two lines */
export const SEP = '///';

/** a line's dots (its icon first, if it has one), with the space that follows it.
 * `marks` are the icon's coloured ones. */
export function draw(text: string, icon?: Icon) {
  const pic = icon && icons[icon].trim().split(/\s+/);
  const lead = pic ? pic[0].length + 4 : 0;
  const { d, cols } = dots(text, lead, PAD);
  const plot = (is: (c: string) => boolean) =>
    (pic ?? []).map((row, y) => [...row].map((c, x) => (is(c) ? `M${x + 0.5} ${PAD + y + 0.5}h0` : '')).join('')).join('');
  const marks = Object.entries(inks)
    .map(([key, name]) => ({ ink: `ink ${name}`, d: plot((c) => c === key) }))
    .filter((m) => m.d);
  return { d: plot((c) => c === '#') + d, marks, cols: lead + cols + GAP };
}
