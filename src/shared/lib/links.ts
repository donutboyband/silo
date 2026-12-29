// Small helpers for markup shared across components.

/** Attributes for a link: off-site links open in a new tab. Spread onto <a>. */
export const linkAttrs = (url?: string) =>
  url?.startsWith('http') ? { href: url, target: '_blank', rel: 'noopener' } : { href: url };
