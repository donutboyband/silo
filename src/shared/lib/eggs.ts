// Easter eggs. Whatever hides one calls `find` when it's set off; the checklist
// (features/eggs) ticks it, and the orbs jump (mycelium/orbs.client.ts).
// The list itself is `eggs` in content/catalog.ts.
export type EggId = 'moon' | 'owl' | 'rotation' | 'roll-call' | 'decamp';

export const find = (id: EggId) => document.dispatchEvent(new CustomEvent<EggId>('egg', { detail: id }));
export const onFind = (does: (id: EggId) => void) => document.addEventListener('egg', (e) => does((e as CustomEvent<EggId>).detail));
