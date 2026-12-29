// The site's only server code: /live.json, for the banner (live.ts). Anything
// else that gets here has no file, so it goes back to the static site's 404.
import { live } from './live';

interface Env {
  ASSETS: { fetch(r: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const url = new URL(request.url);
    const head = request.method === 'HEAD';
    if (url.pathname !== '/live.json' || (request.method !== 'GET' && !head)) return env.ASSETS.fetch(request);
    // (a HEAD gets the same headers, and nothing in it)
    const send = (r: Response) => (head ? new Response(null, r) : r);
    // everyone shares one copy, a minute at a time
    const cache = (caches as unknown as { default: Cache }).default;
    const key = new Request(`${url.origin}/live.json`);
    const had = await cache.match(key);
    if (had) return send(had);
    const res = Response.json(await live(), {
      // (public/_headers is only for the files, so it says these itself)
      headers: {
        'Cache-Control': 'public, max-age=60',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      },
    });
    ctx.waitUntil(cache.put(key, res.clone()));
    return send(res);
  },
};
