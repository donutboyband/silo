// The four silos' own orbs in the About panel, drawn by the page's painter
// (orbs.client.ts).
interface Touch { on: number; run: number; dx: number; dy: number }

export interface Hands {
  touched(el: Element): Touch;
  feel(t: Touch, x: number, y: number, r: number, dt: number): Touch;
  /** paints one orb, r and all in the canvas's own pixels, its corner at `at` in the window */
  paint(g: CanvasRenderingContext2D, key: string, size: number, x: number, y: number, r: number, touch: Touch, at: DOMRect): void;
}

export function aboutOrbs(hands: Hands) {
  const panel = document.querySelector<HTMLDialogElement>('#silo-about');
  if (!panel) return null;
  const orbs = [...panel.querySelectorAll<HTMLElement>('.about-orb')].map((slot) => {
    const el = document.createElement('canvas');
    slot.append(el);
    return { el, g: el.getContext('2d')!, key: slot.dataset.orb!, touch: hands.touched(slot.closest('a')!) };
  });

  /** One frame of them. Says whether the panel covers the page, which can then rest. */
  return (dt: number, dpr: number) => {
    if (!panel.open) return false;
    for (const o of orbs) {
      const at = o.el.getBoundingClientRect();
      const size = Math.round(o.el.clientWidth * dpr);
      if (!size) continue;
      if (o.el.width !== size) o.el.width = o.el.height = size;
      // (room round it to swell)
      const { on, dx, dy } = hands.feel(o.touch, at.left + at.width / 2, at.top + at.height / 2, at.width / 2, dt);
      const r = (size / 2) * 0.88 * (1 + 0.045 * on);
      hands.paint(o.g, o.key, size, size / 2 + dx * r, size / 2 + dy * r, r, o.touch, at);
    }
    panel.classList.add('painted');
    return panel.dataset.full === 'true';
  };
}
