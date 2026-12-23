// The banner's LED board, for both the build (Masthead.astro) and the browser
// (ticker.client.ts).
import { dots, GLYPH_ROWS } from '@shared/lib/dotmatrix';

/** screen pixels per dot */
export const PX = 3;
const PAD = 2, GAP = 6;
export const ROWS = GLYPH_ROWS + 2 * PAD;
/** what goes between two lines */
export const SEP = '///';

/** a line's dots, with the space that follows it */
export function draw(text: string) {
  const { d, cols } = dots(text, 0, PAD);
  return { d, cols: cols + GAP };
}
