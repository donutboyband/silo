// The orbs look: each silo, and each Sandbox app, is a ball of grainy,
// glassy colour (painted by orbs.client.ts).

/** An orb's colours, as [deep, body, bright, accent, light], and where in the
 * flow it starts: each seed is a different pattern. `line`: its colour in the
 * lines between projects, and `fleck` the other one that turns up in them. */
export const orbs: Record<string, { colors: [string, string, string, string, string]; seed: number; line: string; fleck: string }> = {
  recording: { colors: ['#5f8fc6', '#8db4d8', '#efc3a6', '#c9dbe8', '#fff1e2'], seed: 3.4, line: '#f0702a', fleck: '#4f93e6' },
  decamp: { colors: ['#9484cc', '#c0b2e2', '#f3e8bc', '#e9cfd4', '#fffbe6'], seed: 2.6, line: '#a493e4', fleck: '#ee9a6c' },
  creators: { colors: ['#6f9a5c', '#a5c48c', '#dfe9b0', '#bcd8cc', '#fbffe8'], seed: 4.1, line: '#7cb82a', fleck: '#f0609f' },
  label: { colors: ['#5a70dc', '#8b9ff0', '#cdbdf4', '#f0c2de', '#eef2ff'], seed: 5.7, line: '#5a6cf2', fleck: '#ee82c8' },
  linernotes: { colors: ['#3a1a5e', '#7a4fd0', '#f0a060', '#f6d58c', '#fff1dc'], seed: 7.2, line: '#8f63e6', fleck: '#f07ac8' },
  // rose and brick, like a sitter's
  portrait: { colors: ['#8e2f4c', '#e0687a', '#ffb38c', '#f9cdb4', '#fff0e6'], seed: 9.3, line: '#e8707a', fleck: '#f7b36a' },
  // cold gin, olive and a bit of pimento
  'quarter-millie-martini': { colors: ['#5d7a3a', '#c3cf8e', '#f4f1cf', '#dfeee6', '#fffff2'], seed: 10.6, line: '#b6bf5a', fleck: '#ee5a34' },
  maison: { colors: ['#0b3a42', '#1f8f86', '#8fe0b4', '#c98ae0', '#effff4'], seed: 8.4, line: '#4db89a', fleck: '#c07ae6' },
};
const SILOS = new Set(['recording', 'decamp', 'creators', 'label']);
export const orbFor = (key: string, silo: string) => {
  const k = key.toLowerCase().replaceAll(' ', '-');
  // (a project may share its name with a silo's key, like Decamp Records' Label with Sandbox's)
  return k in orbs && !SILOS.has(k) ? k : silo;
};
export const gradId = (key: string) => `orb-${key}`;

/** On the way in the orbs wait stuck together in the middle, two over two, to be
 * picked, `k` times their size; then they break apart to their places. */
export const lineup = (net: { w: number; h: number; nodeR: number }, i: number) => {
  const [r, y] = net.h > net.w ? [126, 500] : [90, 262];
  const [across, down] = [i % 2 ? 1 : -1, i < 2 ? -1 : 1];
  return { x: net.w / 2 + across * r * 0.9, y: y + down * r * 0.9, k: r / net.nodeR };
};
/** and where each one's name goes: beside it, or above and below on a phone */
export const nameAt = (net: { w: number; h: number; nodeR: number }, i: number) => {
  const o = lineup(net, i);
  const r = o.k * net.nodeR;
  const [across, down] = [Math.sign(o.x - net.w / 2), i < 2 ? -1 : 1];
  return net.h > net.w
    ? { x: net.w / 2 + across * 140, y: o.y + down * (r + 34) + 6, anchor: 'middle' }
    : { x: o.x + across * (r + 34), y: o.y + 4, anchor: across > 0 ? 'start' : 'end' };
};
