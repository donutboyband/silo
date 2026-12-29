// How often the orbs are painted (orbs.client.ts). Left alone they drift so
// slowly that 30 times a second looks the same as 60, or as the 120 some screens
// ask for, at a fraction of the work. So it's every frame only while something's
// moving: for a while after anything's touched, longer after what sets off a
// longer move (opening a silo, an Easter egg). With reduced motion nothing drifts
// at all, and once a second is enough to keep up with the sky.
import { onFind } from '@shared/lib/eggs';
import { reduceMotion } from '@shared/lib/reveal';

/** seconds at full speed after a touch, and after what starts a longer move */
const TOUCH = 1.5, MOVE = 7;
/** (a little under, so a frame that's early by a hair still counts) */
const SLACK = 4;

export function pace(root: HTMLElement) {
  let until = 0; // when to slow down again
  let last = -Infinity;
  const wake = (s: number) => (until = Math.max(until, performance.now() + s * 1000));
  const on = (names: string, s: number, on: EventTarget = window) =>
    names.split(' ').forEach((name) => on.addEventListener(name, () => wake(s), { capture: true, passive: true }));
  on('pointermove pointerdown wheel scroll', TOUCH);
  on('click keydown focusin toggle popstate pageshow resize', MOVE);
  onFind(() => wake(12)); // (the moon's night comes and goes)
  // whatever opens or closes says so on the drawing itself
  new MutationObserver(() => wake(MOVE)).observe(root, { attributes: true, attributeFilter: ['class'] });
  wake(MOVE);

  /** Is it time to paint again? `playing`: there's music, and they move to it. */
  return (now: number, playing: boolean) => {
    const gap = now < until ? 0 : reduceMotion.matches ? 1000 : playing ? 1000 / 60 : 1000 / 30;
    if (now - last < gap - SLACK) return false;
    last = now;
    return true;
  };
}
