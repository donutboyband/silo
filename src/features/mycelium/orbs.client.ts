// The orbs look: balls of slow, grainy, glassy colour. One small shader
// paints them all. On the drawing they go on a canvas laid over it, each on
// top of its <circle class="orb">, which it follows as the map zooms and moves.
// A silo's page has a huge one at its edge, and the player a little one.
// Without WebGL the plain gradient circles stay.
import { reduceMotion as reduce } from '@shared/lib/reveal';
import { onFind } from '@shared/lib/eggs';
import { orbs } from './lib/orbs';
import { MOST, petalsIn } from './lib/petals';
import { aboutOrbs } from './about-orbs.client';
import { glass } from './glass.client';
import { ink } from './ink.client';
import { LEFT, pictureIn, skylines } from './skylines.client';
import { daylight, skyAt } from './sky';
import { rings } from './rings.client';
import { dots } from '@shared/lib/dotmatrix';
import { pace } from './pace.client';
import { type Kid, smalls } from './smalls.client';
import { sunMap } from './sunmap.client';
import { threads } from './threads.client';

const FRAG = `
precision highp float;
// up to four orbs at once; where they touch they run together like liquid
uniform vec3 orb[4];     // middle (pixels from the bottom left) and radius
uniform vec4 is[4];      // seed, how far its colour has flowed, loudness, opacity
uniform vec3 c[20];      // five colours each: deep, body, bright, accent, light
uniform vec4 petal[48];  // twelve each: where (in its orb, -1 to 1), turn, length
uniform vec4 look[48];   // and its colour and shape
uniform vec4 pic;        // the picture each holds in place of petals: 1 to 5, 0 for none
uniform vec2 slide;      // moves the picture over, for an orb that's mostly off the screen
uniform sampler2D sky0, sky1, sky2, sky3, sky4;
uniform vec4 sun;        // where the sun is (pixels from the bottom left), how far its light carries, how strong
uniform vec3 sunny;      // and its colour
uniform float goo;       // how far the liquid reaches, in pixels
uniform float grit;      // size of a grain, in pixels
uniform float busy;      // how much goes on inside: more for the huge ones
uniform vec2 origin;     // where on the tray this is being painted (its bottom left)

// the colour inside: broad silky washes, folded through each other
vec3 inside(vec3 n, float seed, float t, float loud, vec3 deep, vec3 body, vec3 bright, vec3 accent) {
  vec3 q = n * 1.05 * busy + seed * 7.3;
  float fold = 0.62 + loud * 0.22;
  q += fold * sin(q.yzx * 1.35 + vec3(t, 1.7 - t * 0.8, 4.1 + t * 0.6));
  q += fold * sin(q.zxy * 1.6 + vec3(2.3 + t * 0.7, t, 5.9 - t * 0.5));
  q += fold * 0.6 * sin(q.yzx * 2.1 + vec3(0.4 - t * 0.6, 3.1 + t * 0.4, t * 0.9));
  float a = 0.5 + 0.5 * sin(q.x * 1.5 + q.y * 0.6);
  float b = 0.5 + 0.5 * sin(q.y * 1.7 + 2.0);
  float d = 0.5 + 0.5 * sin(q.z * 1.6 - q.x * 0.5 + 4.0);
  vec3 col = mix(deep, body, smoothstep(0.2, 0.9, a));
  col = mix(col, bright, smoothstep(0.52, 1.08, b));
  return mix(col, accent, smoothstep(0.8, 1.12, d));
}
float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// smooth noise, for where the paint's thick and thin
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
}
// one petal painted over what's there, and a few flecks of it drifting nearby
vec3 lay(vec3 col, vec2 q, vec4 at, vec4 how, float t) {
  if (at.w <= 0.0) return col;
  float id = at.z;
  t *= 3.6;
  vec2 mid = at.xy + 0.06 * vec2(sin(t * 0.9 + id * 1.7), cos(t * 0.7 + id * 2.3));
  vec2 away = q - mid;
  float far = length(away);
  if (far > at.w * 2.1) return col;
  float kind = floor(how.a), cut = fract(how.a);
  // the colour it stains the wash with
  col = mix(col, how.rgb, 0.3 * (1.0 - smoothstep(0.1, at.w * 1.5, far)));
  // (the paint itself never reaches this far, only its flecks do)
  if (far < at.w * 1.6) {
    float a = id + 0.28 * sin(t * 0.6 + id * 3.0);
    vec2 d = vec2(away.x * cos(a) + away.y * sin(a), away.y * cos(a) - away.x * sin(a)) / at.w;
    float ragged = cloud(d * 3.2 + id * 9.0) - 0.5;
    // a long bent stroke, a round petal, or a broad one
    d.y += (cut - 0.5) * (kind < 0.5 ? 0.45 : 0.4) * (d.x * d.x - 0.25);
    vec2 size = kind < 0.5 ? vec2(0.95, 0.17 + 0.05 * cut) : kind < 1.5 ? vec2(0.6, 0.33 + 0.05 * cut) : vec2(0.76, 0.25 + 0.05 * cut);
    size.y *= 1.0 - 0.6 * clamp(d.x, -1.0, 1.0);
    float e = length(d / size) + ragged * 0.24;
    float on = 1.0 - smoothstep(0.86, 1.1, e);
    // bristles: the paint runs thin towards one end
    float dry = cloud(vec2(d.x * 2.0 + id * 5.0, d.y * 26.0));
    on *= mix(1.0, smoothstep(0.12, 0.6, dry + 0.45 - 0.5 * d.x), kind < 0.5 ? 0.85 : 0.45);
    vec3 c = how.rgb * (0.93 + 0.14 * dry) + 0.05 * ragged;
    col = mix(col, c, on * 0.95);
  }
  for (int i = 0; i < 9; i++) {
    float k = float(i) + id * 7.0;
    float r = at.w * (0.5 + 1.1 * fract(k * 0.618));
    float tiny = fract(k * 0.37), size = at.w * (0.06 + 0.2 * tiny * tiny);
    if (abs(far - r) > 0.05 + size * 1.5) continue; // nowhere near this one
    float b = k * 2.4 + 0.25 * sin(t * 0.5 + k);
    vec2 f = away - r * vec2(cos(b), sin(b)) - 0.03 * vec2(sin(t + k * 3.0), cos(t * 0.8 + k));
    float s = b * 1.7 + t * 0.3;
    f = vec2(f.x * cos(s) + f.y * sin(s), f.y * cos(s) - f.x * sin(s)) / size;
    f.y /= 1.0 - 0.5 * clamp(f.x, -1.0, 1.0);
    col = mix(col, how.rgb * 1.03, 0.9 * (1.0 - smoothstep(0.7, 1.15, length(f / vec2(1.0, 0.5)))));
  }
  return col;
}
vec3 scene(float n, vec2 q) {
  vec2 uv = clamp(q * 0.5 + 0.5, 0.0, 1.0);
  return n < 1.5 ? texture2D(sky0, uv).rgb : n < 2.5 ? texture2D(sky1, uv).rgb : n < 3.5 ? texture2D(sky2, uv).rgb : n < 4.5 ? texture2D(sky3, uv).rgb : texture2D(sky4, uv).rgb;
}
void main() {
  vec2 px = gl_FragCoord.xy - origin;
  vec4 d;
  for (int i = 0; i < 4; i++) d[i] = length(px - orb[i].xy) - orb[i].z;
  float m = min(min(d.x, d.y), min(d.z, d.w));
  if (m > goo * 1.5 + 1.0) { gl_FragColor = vec4(0); return; }
  vec4 w = exp(-(d - m) / goo);
  float sum = dot(w, vec4(1));
  float edge = clamp(0.5 - (m - goo * log(sum)), 0.0, 1.0);
  if (edge <= 0.0) { gl_FragColor = vec4(0); return; }
  w /= sum;
  // the colours swirl into each other a little further than the shape does
  float R0 = max(max(orb[0].z, orb[1].z), max(orb[2].z, orb[3].z));
  if (goo > 2.0) {
    vec2 s = px / R0;
    vec2 bent = px + R0 * 0.05 * sin(s.yx * 3.1 + vec2(is[0].y, is[1].y) * 1.3) + R0 * 0.02 * sin(s.yx * 7.0 - is[2].y);
    for (int i = 0; i < 4; i++) d[i] = length(bent - orb[i].xy) - orb[i].z;
    float n = min(min(d.x, d.y), min(d.z, d.w));
    vec4 v = exp(-(d - n) / (goo * 2.6));
    w = mix(w, v / dot(v, vec4(1)), smoothstep(2.0, 12.0, goo));
  }
  // the shape underfoot: a blend of the orbs meeting here
  float R = 0.0, loud = 0.0, alpha = 0.0;
  vec2 p = vec2(0);
  for (int i = 0; i < 4; i++) if (w[i] > 0.004) {
    R += w[i] * orb[i].z;
    p += w[i] * (px - orb[i].xy) / orb[i].z;
    loud += w[i] * is[i].z;
    alpha += w[i] * is[i].w;
  }
  float r = clamp(1.0 + (m - goo * log(sum)) / R, 0.0, 1.0);
  float z = sqrt(1.0 - r * r);
  // no glass edge where two meet: they run on into each other there
  float most = max(max(w.x, w.y), max(w.z, w.w));
  float rim = pow(1.0 - z, 3.0) * (1.0 - smoothstep(0.0, 0.35, 1.0 - most));
  vec3 col = vec3(0), far = vec3(0), light = vec3(0);
  float shine = 0.0, fine = 0.0; // a picture gets less grain, or it's lost in it
  for (int i = 0; i < 4; i++) if (w[i] > 0.004) {
    vec2 q = (px - orb[i].xy) / orb[i].z;
    float held = i == 0 ? pic.x : i == 1 ? pic.y : i == 2 ? pic.z : pic.w;
    vec3 own = held > 0.5 ? scene(held, (q + slide) * (0.82 + 0.15 * min(1.0, dot(q + slide, q + slide)))) : inside(vec3(q, z), is[i].x, is[i].y, is[i].z, c[i * 5], c[i * 5 + 1], c[i * 5 + 2], c[i * 5 + 3]);
    // the glass bends them towards its edge
    vec2 bent = q * (0.9 + 0.22 * dot(q, q));
    if (held < 0.5) for (int j = 0; j < 12; j++) own = lay(own, bent, petal[i * 12 + j], look[i * 12 + j], is[i].y);
    col += w[i] * own;
    fine += w[i] * step(0.5, held);
    if (rim > 0.01) far += w[i] * inside(vec3(-q.yx * 0.9, -0.4), is[i].x, is[i].y, is[i].z, c[i * 5], c[i * 5 + 1], c[i * 5 + 2], c[i * 5 + 3]);
    light += w[i] * c[i * 5 + 4];
    vec2 h = q - vec2(0.36, 0.42);
    shine += w[i] * exp(-dot(h, h) * 11.0);
  }
  // lit from above, falling away below
  float up = dot(vec3(p, z), normalize(vec3(0.35, 0.75, 0.55)));
  col *= mix(0.5, 1.06, smoothstep(-0.7, 0.7, up));
  // glass: the far side's colour, bent into a bright line round the edge
  col = mix(col, far * 0.75 + light * 0.3, rim * (0.42 + 0.4 * smoothstep(-0.6, 0.8, p.y - p.x * 0.4)));
  // the soft light caught at its shoulder
  col = mix(col, light, 0.55 * shine);
  col = mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 1.18);
  col *= 1.0 + loud * 0.32;
  // the sun going by behind: it comes through them like coloured glass
  if (sun.w > 0.001) {
    vec2 to = sun.xy - (px - p * R);                 // from the orb's middle
    float off = length(to) / R;
    vec2 way = to / (length(to) + 0.001);
    float close = exp(-dot(to, to) / (sun.z * sun.z)) * sun.w;
    float beside = smoothstep(0.15, 0.9, off);       // (not when it's straight behind)
    // what's seen through it, drawn in towards the edge
    vec2 past = sun.xy - px + p * R * 0.5 * (1.0 - z);
    float size = min(R, sun.z * 0.6);
    float behind = exp(-dot(past, past) / (size * size * 0.5 + sun.z * sun.z * 0.08)) * sun.w;
    // the edge it's nearest catches it, and it gathers inside the far one
    float lip = pow(r, 7.0) * smoothstep(0.1, 1.0, dot(p, way)) * close * beside;
    vec2 pool = p + way * 0.5;
    float gather = exp(-dot(pool, pool) * 4.5) * close * beside;
    float through = clamp(behind * 0.8 + gather * 0.5 + close * 0.12, 0.0, 1.0);
    // the paint glows in its own colour first, then warms towards the sun's
    // (less where it's pale already, so the painting's never bleached out)
    float pale = clamp(dot(col, vec3(0.3, 0.59, 0.11)), 0.0, 1.0);
    vec3 glowing = col * (1.0 + 0.6 * sunny * (1.0 - 0.8 * pale)) + sunny * 0.1 * (1.0 - pale);
    col = mix(col, glowing, through);
    col = mix(col, mix(sunny, vec3(1.0, 0.96, 0.82), 0.6), clamp(behind * behind * 0.34 * (1.0 - 0.6 * fine) + lip * 0.8, 0.0, 0.85));
  }
  // print grain
  float g = grain(floor(px / grit) + 300.0) - 0.5;
  col += g * (0.08 + 0.2 * sqrt(max(col, 0.0))) * (1.0 - 0.6 * fine);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1) * edge * alpha;
}`;

/** One orb to paint: x, y from the top left, everything in pixels. */
interface Ball {
  key: string;
  /** whose petals it holds, if not the silo's (see lib/petals.ts); '' for none */
  holds?: string;
  x: number;
  y: number;
  r: number;
  flow: number;
  loud: number;
  alpha?: number;
  /** the orbs that come out of this one, and where they are: they take their petals */
  parted?: Map<string, { x: number; y: number; r: number }>;
}

/** How to paint them: `grain` its size; `much` how much goes on inside; `liquid`
 * how far they run together; `over` moves the picture inside over; `corner` where
 * this lot's top left is in the window (without it there's no sun); `crop` the
 * only part of it there's anything in. */
type How = [grain: number, much?: number, liquid?: number, over?: [number, number], corner?: [number, number], crop?: Box];
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where on the painter's canvas something was painted. */
interface Spot {
  x: number;
  y: number;
}

/** A painter: draws up to four orbs at a time into its canvas, w by h pixels.
 *
 * The canvas is a tray: what's painted in a frame goes side by side on it, and
 * is copied to the page all together at the end. (Copying from a WebGL canvas
 * makes the browser take a snapshot of all of it whenever something's been
 * painted since the last copy, so paint, copy, paint, copy... took a
 * screen-sized one for every orb. This way it's one a frame.) So nothing's to be
 * copied straight after `paint`: hand it to `then`, and it's done in turn. */
function painter() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const orb = u('orb'), is = u('is'), c = u('c'), goo = u('goo'), grit = u('grit'), busy = u('busy'), petal = u('petal'), look = u('look'), pic = u('pic'), slide = u('slide'), sun = u('sun'), sunny = u('sunny'), origin = u('origin');
  // the skylines, one to a texture; grey until they're painted
  const skies = [0, 1, 2, 3, LEFT].map((i) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([200, 190, 220]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(u(`sky${i}`), i);
    return tex;
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const sky = skylines((i, picture) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, skies[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  let now = 0;
  let day = { x: 0, y: 0, far: 1, level: 0, rgb: [1, 1, 1] as number[] };
  const put = { orb: new Float32Array(12), is: new Float32Array(16), c: new Float32Array(60), petal: new Float32Array(48 * 4), look: new Float32Array(48 * 4) };
  const rgb = new Map(
    Object.entries(orbs).map(([key, o]) => [
      key,
      new Float32Array(o.colors.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))),
    ]),
  );

  // ---- the tray: rows of what's been painted, top to bottom
  const MAX = 4096, STEP = 128;
  let copies: (() => void)[] = [];
  let x = 0, y = 0, row = 0; // where the next one goes, and how tall this row is
  let need = { w: 0, h: 0 }; // the room this frame took
  let roomy = 0; // for how many frames it's been far too big
  const copyOut = () => {
    const now = copies;
    copies = [];
    for (const copy of now) copy();
    need.h += y + row;
    x = y = row = 0;
  };
  const up = (n: number) => Math.ceil(n / STEP) * STEP;
  const place = (w: number, h: number): Spot => {
    need.w = Math.max(need.w, w);
    if (x && x + w > canvas.width) (x = 0), (y += row), (row = 0);
    if (x + w > canvas.width || y + h > canvas.height) {
      copyOut(); // full: empty it (and resizing would wipe it)
      if (canvas.width < w) canvas.width = up(w);
      if (canvas.height < h) canvas.height = up(h);
    }
    const at = { x, y };
    x += w;
    row = Math.max(row, h);
    return at;
  };

  return {
    canvas,
    ok: () => !gl.isContextLost(),
    /** once what's painted so far is copied out: `copy` it from where `paint` said it went */
    then: (copy: () => void) => void copies.push(copy),
    /** copies out everything painted so far */
    copyOut,
    /** at the end of a frame: copies out the rest, and fits the tray to what it took */
    done() {
      copyOut();
      const w = Math.max(1024, up(need.w)), h = Math.min(MAX, Math.max(STEP, up(need.h)));
      if (h > canvas.height) canvas.height = h;
      roomy = canvas.width * canvas.height > 2 * w * h ? roomy + 1 : 0;
      if (roomy > 60) (canvas.width = w), (canvas.height = h), (roomy = 0);
      need = { w: 0, h: 0 };
    },
    /** once a frame: where the sun is in the window (pixels from the top left) */
    light: (to: typeof day) => (day = to),
    /** once a frame: keeps the pictures moving */
    tick: (t: number) => sky?.tick((now = t)),
    paint(balls: Ball[], w: number, h: number, ...[grain, much = 1, liquid = 0.6, over = [0, 0], corner, crop = { x: 0, y: 0, w, h }]: How): Spot {
      const at = place(crop.w, crop.h);
      const foot = canvas.height - at.y - crop.h;
      gl.viewport(at.x, foot, crop.w, crop.h);
      gl.scissor(at.x, foot, crop.w, crop.h);
      gl.uniform2f(origin, at.x - crop.x, foot - (h - crop.y - crop.h));
      gl.enable(gl.SCISSOR_TEST);
      put.orb.fill(-1e5); // spare places: nowhere near
      put.is.fill(0);
      put.petal.fill(0);
      const held = [0, 0, 0, 0];
      balls.forEach((b, i) => {
        let n = sky ? pictureIn(b.holds ?? b.key) : -1;
        // (its cities take their skylines with them)
        const out = (city: string) => {
          for (const [k, o] of b.parted!) if (k.startsWith(`decamp/${city}`)) return { x: o.x / b.r, y: -o.y / b.r, r: o.r / b.r };
        };
        if (n === 0 && b.parted && sky!.leave(out, now)) n = LEFT;
        else if (n >= 0) sky!.want(n, now);
        held[i] = n + 1;
        put.orb.set([b.x, h - b.y, b.r], i * 3);
        put.is.set([orbs[b.key].seed, b.flow, b.loud, b.alpha ?? 1], i * 4);
        put.c.set(rgb.get(b.key)!, i * 15);
        const path = b.holds ?? b.key;
        petalsIn(path).forEach((p, j) => {
          let at = p.at;
          // whose is it: the project's, or on a project's own orb the thing itself (one level down, whichever)
          const whose = p.id.split('#').slice(0, path.includes('/') ? path.split('#').length + 1 : 1).join('#');
          const gone = whose !== path ? b.parted?.get(whose) : undefined;
          if (gone) {
            const [x, y, k] = [gone.x / b.r, -gone.y / b.r, gone.r / b.r];
            const far = Math.hypot(x, y);
            if (far > 0.001) {
              // it gathers to where it sits in the one leaving, before that's
              // past the edge, so it carries on from one orb into the other
              const mine = petalsIn(whose).find((q) => q.id === p.id)!.at;
              const t = Math.min(1, far / 0.8), e = t * t * (3 - 2 * t);
              const to = [x + mine[0] * k, y + mine[1] * k, p.at[2], far > 1.3 + k ? 0 : mine[3] * k];
              at = p.at.map((v, n) => v + (to[n] - v) * e) as typeof at;
            }
          }
          put.petal.set(at, (i * MOST + j) * 4);
          put.look.set(p.look, (i * MOST + j) * 4);
        });
      });
      gl.uniform3fv(orb, put.orb);
      gl.uniform4fv(is, put.is);
      gl.uniform3fv(c, put.c);
      gl.uniform4fv(pic, held);
      gl.uniform2f(slide, ...over);
      gl.uniform4f(sun, day.x - (corner?.[0] ?? 0), h - (day.y - (corner?.[1] ?? 0)), day.far, corner ? day.level : 0);
      gl.uniform3fv(sunny, day.rgb);
      gl.uniform4fv(petal, put.petal);
      gl.uniform4fv(look, put.look);
      gl.uniform1f(goo, liquid);
      gl.uniform1f(grit, grain);
      gl.uniform1f(busy, much);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return at;
    },
  };
}

/** what's playing, and how loud it is right now */
let playing: { key: string; level: () => number } | null = null;

/** A silo's music: its orb stirs, brightens and swells with it. Returns a
 * function that lets it settle. */
export function stir(key: string, level: () => number) {
  const mine = (playing = { key, level });
  return () => {
    if (playing === mine) playing = null;
  };
}

/** The working tools are only on the dev server: the lines' switch on every
 * page there, the time of day just at /try/orbs/. The real site has neither. */
const dev = import.meta.env.DEV;
const tools = dev && location.pathname.startsWith('/try/');

/** WORKING TOOL: turns the lines between the orbs on and off, beside the time of
 * day. They're off to begin with, and always off on the real site. Remembered in this browser. Returns how much of them to show, 0 to 1. */
function lineSwitch(root: HTMLElement) {
  let on = false;
  try {
    on = dev && localStorage.getItem('silo-try-lines') === 'on';
  } catch {}
  let shown = on ? 1 : 0;
  const b = document.createElement('button');
  b.type = 'button';
  const say = () => {
    b.textContent = on ? 'Lines on' : 'Lines off';
    b.setAttribute('aria-pressed', String(on));
    root.classList.toggle('no-lines', !on); // (nothing to click along, either)
  };
  b.addEventListener('click', () => {
    on = !on;
    say();
    try {
      localStorage.setItem('silo-try-lines', on ? 'on' : 'off');
    } catch {}
  });
  say();
  if (dev) {
    let box = root.querySelector('.day-pick');
    if (!box) {
      box = document.createElement('div');
      box.className = 'day-pick';
      root.append(box);
    }
    box.prepend(b);
  }
  return (dt: number) => (shown = on ? Math.min(1, shown + dt / 0.5) : Math.max(0, shown - dt / 0.5));
}

/** The shape in the middle of the four is a way to the music: it opens
 * the player's list (jukebox.client.ts). */
function middleOpens(root: HTMLElement) {
  root.querySelectorAll<SVGGElement>('.middle').forEach((g) => {
    const pick = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
      root.querySelector<HTMLElement>('.pl-pick')?.click();
    };
    g.addEventListener('click', pick);
    g.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && pick(e));
  });
}

/** The sky right now. WORKING TOOL with it: a slider to look at any hour, and a
 * button that runs through the day; without them it's just the clock. */
function clockwork(root: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'day-pick';
  const button = (name: string, does: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.addEventListener('click', does);
    return b;
  };
  const real = () => {
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  };
  let mode: 'now' | 'held' | 'run' = 'now';
  let h = real();
  const slide = document.createElement('input');
  Object.assign(slide, { type: 'range', min: '0', max: '24', step: '0.05', ariaLabel: 'Time of day' });
  slide.addEventListener('input', () => ((mode = 'held'), (h = Number(slide.value))));
  const says = document.createElement('span');
  const now = button('Now', () => (mode = 'now'));
  const run = button('Play the day', () => {
    if (mode === 'run') return void (mode = 'held');
    mode = 'run';
    h = light.rise - 2.4;
  });
  box.append(says, slide, now, run);
  if (tools) root.append(box);
  const light = daylight(new Date());
  // Easter egg: click the moon in the banner and it's night for a while
  let night = 0, dusk = 0;
  onFind((id) => id === 'moon' && (night = 7));
  return (dt: number) => {
    if (mode === 'now') {
      // ease back to the real hour
      const to = real();
      h += (to - h) * Math.min(1, dt * 3);
    } else if (mode === 'run') {
      h += dt * ((light.set - light.rise + 7) / 30);
      if (h > light.set + 4.6) mode = 'held';
    }
    if (mode !== 'held' || document.activeElement !== slide) slide.value = String(h);
    const m = Math.floor(h * 60) % 1440;
    const text = `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`;
    if (says.textContent !== text) says.textContent = text;
    now.setAttribute('aria-pressed', String(mode === 'now'));
    run.setAttribute('aria-pressed', String(mode === 'run'));
    night = Math.max(0, night - dt);
    dusk += ((night ? 1 : 0) - dusk) * Math.min(1, dt * 2.2);
    const at = h % 24;
    const seen = dusk < 0.002 ? at : at + ((at < 12 ? 0.5 : 23.5) - at) * dusk;
    return { ...skyAt(seen, light), hour: seen };
  };
}

/** A browser can take the graphics away (a phone short of memory, a laptop back
 * from sleep), and the orbs with them. Loading the page again brings them back:
 * once somebody's looking, and never twice in half a minute. */
function startAgain() {
  if (document.hidden) return;
  try {
    const last = Number(sessionStorage.getItem('silo-again') ?? 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem('silo-again', String(Date.now()));
  } catch {
    return;
  }
  location.reload();
}

export function initOrbs(root: HTMLElement) {
  const brush = painter();
  if (!brush) return;

  const layer = (cls: string) => {
    const el = document.createElement('canvas');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    return { el, g: el.getContext('2d')! };
  };
  const map = layer('orb-map');
  // Decamp's map by night and day, under the drawing (sunmap.client.ts)
  const ground = layer('orb-map orb-ground');
  [...root.querySelectorAll('.net')].pop()!.after(map.el);
  root.querySelector('.net')!.before(ground.el);
  const pages = [...root.querySelectorAll<HTMLElement>('.focus')].map((panel) => {
    const l = layer('orb-page');
    panel.prepend(l.el);
    return { ...l, panel, key: panel.dataset.pillar! };
  });
  const player = root.querySelector<HTMLElement>('.player')!;
  const disc = layer('orb-disc');
  player.querySelector('.pl-disc')!.append(disc.el);
  const list = player.querySelector<HTMLElement>('.pl-list')!;
  const ticker = document.querySelector('.ticker');
  const listed = [...list.querySelectorAll<HTMLElement>('.pl-orb')].map((el) => {
    const l = layer('orb-disc');
    el.append(l.el);
    return { ...l, key: el.dataset.orb! };
  });

  const marks = [...root.querySelectorAll<SVGCircleElement>('.orb:not(.halo, .bud)')].map((el) => {
    const svg = el.ownerSVGElement!;
    const over: Element[] = []; // everything it sits in: they fade, so it does
    for (let p: Element = el; p !== svg; p = p.parentElement!) over.push(p);
    // each project's a different stretch of its silo's pattern
    const tip = el.closest<SVGElement>('.tip, .moon')?.dataset.name;
    const silo = el.closest<SVGElement>('.colony, .moon')?.dataset.node;
    const body = el.closest<SVGGElement>('.node-body');
    const grip = el.closest('.tip, .node');
    return { grip, el, svg, holds: body ? undefined : tip ? `${silo}/${tip}` : '', shift: Number(el.dataset.shift ?? -1) * 1.9 + 1.9, key: el.dataset.orb!, over, body };
  });
  // Pointed at, anything you can click stirs a little: it swells, leans towards
  // the pointer, and its colours move. `on` eases 0 to 1; `run` is how much
  // further its colours have flowed for it.
  const mouse = { x: 0, y: 0 };
  root.addEventListener('pointermove', (e) => ((mouse.x = e.clientX), (mouse.y = e.clientY)), { passive: true });
  const touched = (el: Element | null) => {
    const t = { over: false, on: 0, run: 0, dx: 0, dy: 0 };
    el?.addEventListener('pointerenter', (e) => (t.over = (e as PointerEvent).pointerType === 'mouse'));
    el?.addEventListener('pointerleave', () => (t.over = false));
    return t;
  };
  /** one frame of it, for something whose middle is x, y in the window; the lean is a share of its radius */
  const feel = (t: ReturnType<typeof touched>, x: number, y: number, r: number, dt: number, live = true) => {
    const on = t.over && live && !reduce.matches ? 1 : 0;
    const k = Math.min(1, dt * 6);
    t.on += (on - t.on) * k;
    t.run += dt * t.on * 0.55;
    const lean = (d: number) => Math.max(-1, Math.min(1, d / r)) * 0.06 * on;
    t.dx += (lean(mouse.x - x) - t.dx) * k;
    t.dy += (lean(mouse.y - y) - t.dy) * k;
    return t;
  };
  const lines = threads(root);
  const pane = glass();
  const ringed = rings(root);
  const small = smalls(root);
  const lights = new Map<string, Path2D>(); // the campaigns' names
  const pics = new Map<string, { el: HTMLCanvasElement; wait: number }>(); // and their banners
  const spare = document.createElement('canvas'); // four plain orbs, to copy
  const sg = spare.getContext('2d')!;
  const felt = new Map(marks.map((m) => [m, touched(m.grip)]));
  let open = root.classList.contains('intro') ? 0 : 1; // how far the glass has spread
  const from = { x: innerWidth / 2, y: innerHeight / 2 }; // and where from: the one picked
  root.addEventListener('pointerdown', (e) => open === 0 && ((from.x = e.clientX), (from.y = e.clientY)), true);
  const tint = [1, 1, 1, 0];
  const hour = clockwork(root);
  const lined = lineSwitch(root);
  const names = [...root.querySelectorAll<SVGTextElement>('.net :is(.node-label, .tip-label.name-under)')];
  const crossing = sunMap(root);
  const suns = [...root.querySelectorAll<SVGCircleElement>('.colony[data-node="decamp"] .node .orb:not(.halo)')];
  middleOpens(root);
  const silos = [...root.querySelectorAll<HTMLElement>('.pl-list .jb-btn')].map((b) => b.dataset.play!);
  const lean = new Map(silos.map((k) => [k, 0]));
  const middles = [...root.querySelectorAll<SVGGElement>('.middle')].map((g) => ({ g, t: touched(g) }));
  root.classList.toggle('combed', !!pane);
  const write = pane && ink(pane.brightAt, crossing.dark);
  const lit = new Map(Object.entries(orbs).map(([key, o]) => [key, [1, 3, 5].map((i) => parseInt(o.line.slice(i, i + 2), 16))]));
  const state = new Map(Object.keys(orbs).map((key) => [key, { loud: 0, flow: orbs[key].seed + 1.6 }]));

  const fit = (el: HTMLCanvasElement, w: number, h: number) => {
    if (el.width !== w) el.width = w;
    if (el.height !== h) el.height = h;
  };

  let night = 0; // how dark the sky is
  // each orb's colour, coming through the glass behind it
  const glow = (key: string, x: number, y: number, r: number, loud: number, alpha: number) => {
    if (!pane) return;
    const u = pane.under;
    const c = lit.get(key)!.join(',');
    const R = r * (2.5 + loud * 1.2) + 14;
    const g = u.createRadialGradient(x, y + r * 0.35, r * 0.5, x, y + r * 0.35, R);
    const o = alpha * (0.5 - 0.2 * night + loud * 0.4);
    for (const [at, k] of [[0, 1], [0.3, 0.55], [0.6, 0.18], [1, 0]]) g.addColorStop(at, `rgba(${c},${(o * k).toFixed(3)})`);
    u.fillStyle = g;
    u.fillRect(x - R, y + r * 0.35 - R, R * 2, R * 2);
  };
  const about = aboutOrbs({
    touched,
    feel: (t, x, y, r, dt) => feel(t as ReturnType<typeof touched>, x, y, r, dt),
    paint(g, key, size, x, y, r, t, at) {
      const s = state.get(key)!, dpr = Math.min(2, devicePixelRatio);
      const on = brush.paint([{ key, x, y, r: r * (1 + s.loud * 0.06), flow: s.flow + t.run, loud: s.loud + 0.14 * t.on }], size, size, dpr * 0.8, 1, 0.6, [0, 0], [at.left * dpr, at.top * dpr]);
      brush.then(() => {
        g.clearRect(0, 0, size, size);
        g.drawImage(brush.canvas, on.x, on.y, size, size, 0, 0, size, size);
      });
    },
  });

  let apart = root.classList.contains('intro') ? 0 : 1; // 0 fused, 1 broken apart
  let clock = 0;
  // an Easter egg found: they all jump, one after another
  let jump = 9;
  onFind(() => (jump = 0));
  // the orb pointed at (or tabbed to) on the way in: it swells and lights up
  let hot = '';
  const lift: number[] = [], dim: number[] = [];
  const point = (key: string) => {
    hot = root.classList.contains('intro') ? key : '';
    root.querySelectorAll<SVGTextElement>('.pick-name').forEach((n) => n.classList.toggle('hot', n.dataset.for === hot));
  };
  root.querySelectorAll<SVGGElement>('.node').forEach((n) => {
    const key = n.closest<SVGGElement>('.colony')!.dataset.node!;
    n.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && point(key));
    n.addEventListener('pointerleave', () => point(''));
    n.addEventListener('focus', () => n.matches(':focus-visible') && point(key));
    n.addEventListener('blur', () => point(''));
    n.addEventListener('click', () => point(''));
  });
  const due = pace(root);
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (pane?.lost()) startAgain();
    if (!brush.ok()) {
      root.classList.remove('orbs');
      return startAgain();
    }
    if (!due(now, !!playing)) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const still = reduce.matches;
    if (!still) clock += dt;
    brush.tick(clock);
    const dpr = Math.min(2, devicePixelRatio);

    jump += dt;
    let nth = 0;
    state.forEach((s, key) => {
      const since = jump - 0.13 * nth++;
      const kick = since > 0 && since < 1.6 ? Math.abs(Math.sin(since * 5.9)) * (1 - since / 1.6) * 1.3 : 0;
      const to = Math.max(kick, playing?.key === key ? playing.level() : 0);
      s.loud = still ? 0 : s.loud + (to - s.loud) * Math.min(1, dt * (to > s.loud ? 14 : 3.5));
      if (!still) s.flow += dt * (0.11 + s.loud * 0.9);
    });

    // the drawing, edge to edge so a zoomed orb isn't cut off
    const box = root.getBoundingClientRect();
    const wide = document.documentElement.clientWidth;
    const lead = box.top + scrollY; // and from the top of the page
    const bar = ticker ? ticker.getBoundingClientRect().bottom + scrollY : lead; // the header's foot
    root.style.setProperty('--under', `${Math.round(bar - lead)}px`);
    const tall = Math.max(lead + box.height, innerHeight); // to the bottom
    const W = Math.round(wide * dpr), H = Math.round(tall * dpr);
    fit(map.el, W, H);
    map.el.style.width = `${wide}px`;
    map.el.style.height = `${tall}px`;
    map.el.style.left = `${-box.left}px`;
    map.el.style.top = `${-lead}px`;
    map.g.clearRect(0, 0, W, H);

    // the sky, and the lines between them, underneath
    pane?.wipe(wide, innerHeight);
    const sky = hour(dt);
    document.documentElement.toggleAttribute('data-night', sky.night > 0.5);
    const up = Math.min(1, Math.max(0, (sky.y + 0.25) / 0.3));
    night = sky.night;
    // the About panel, over it all: the page rests while it's covered
    if (about) {
      brush.light({ x: sky.x * W, y: (1 - sky.y) * innerHeight * dpr, far: Math.min(wide, innerHeight) * dpr * 0.5, level: sky.glow * up, rgb: sky.sun });
      if (about(still ? 0 : dt, dpr)) return brush.done();
    }
    // on Decamp Mag's page its orb is the sun: the light comes from there
    const { k: noon, ride } = crossing.move(sky.hour, still ? 0 : dt);
    if (ride) lines.ride.set('decamp', ride);
    else lines.ride.delete('decamp');
    const net = noon ? suns.find((c) => c.getBoundingClientRect().width)?.ownerSVGElement : undefined;
    // (or Studios is open, on its map)
    const { out: rolled, far } = crossing.unroll(still ? 0 : dt, (path) => (lines.arrived.get(path) ?? 0) > 0.97);
    lines.roll.out = far;
    const shown = net ?? (rolled ? [...root.querySelectorAll<SVGSVGElement>('.net')].find((n) => n.checkVisibility()) : undefined);
    ground.el.hidden = !shown;
    if (shown) {
      fit(ground.el, W, H);
      ground.el.style.cssText = map.el.style.cssText;
      ground.g.setTransform(1, 0, 0, 1, 0, 0);
      ground.g.clearRect(0, 0, W, H);
      const m = shown.getScreenCTM()!;
      const place = new DOMMatrix([m.a * dpr, 0, 0, m.d * dpr, m.e * dpr, (m.f - box.top + lead) * dpr]);
      if (net) crossing.paint(ground.g, place, sky.hour);
      if (rolled) crossing.paintArea(ground.g, place, sky.hour);
    }
    const sun = noon ? suns.map((c) => c.getBoundingClientRect()).find((r) => r.width) : undefined;
    if (sun) {
      sky.x += ((sun.left + sun.width / 2) / wide - sky.x) * noon;
      sky.y += (1 - (sun.top + sun.height / 2) / innerHeight - sky.y) * noon;
    }
    brush.light({
      x: sky.x * W,
      y: (1 - sky.y) * innerHeight * dpr,
      far: Math.min(wide, innerHeight) * dpr * 0.5,
      level: sky.glow * up * open,
      rgb: sky.sun,
    });
    const drop = (box.top - lead) * dpr; // the map's top edge, in the window
    const seen = lined(still ? 1 : dt);
    // (run even when they're off: it says where the small ones are, too)
    const strands = lines(still ? 0 : dt).map((l) => ({ ...l, alpha: l.alpha * seen })).filter((l) => l.alpha > 0.01);

    // on the way in the silos' orbs are one mass, rolling slowly; they come
    // unstuck as they break apart
    if (!root.classList.contains('intro')) apart = still ? 1 : Math.min(1, apart + dt / 1.3);
    const fused: Ball[] = [];
    const kids = small(still ? 0 : dt, lines);
    /** paints some orbs, to be laid on `g` with its corner at left, top */
    const stamp = (g: CanvasRenderingContext2D, alpha: number, left: number, top: number, w: number, h: number, balls: Ball[], ...how: How) => {
      const at = brush.paint(balls, w, h, ...how);
      brush.then(() => {
        g.globalAlpha = alpha;
        g.drawImage(brush.canvas, at.x, at.y, w, h, left, top, w, h);
      });
    };
    const parted = new Map([...lines.parted].map(([k, o]) => [k, { x: o.x * dpr, y: o.y * dpr, r: o.r * dpr }]));
    const tools = {
      plain(size: number) {
        fit(spare, size * 4, size);
        const s = state.get('recording')!;
        const four = [0, 1, 2, 3].map((i): Ball => ({ key: 'recording', holds: '', x: size * (i + 0.5), y: size / 2, r: size / 2 - 2, flow: s.flow + i * 2.3, loud: s.loud }));
        // (rings.client.ts draws on the map as it goes: what's waiting goes first)
        const at = brush.paint(four, size * 4, size, dpr * 0.8);
        brush.copyOut();
        sg.clearRect(0, 0, size * 4, size);
        sg.drawImage(brush.canvas, at.x, at.y, size * 4, size, 0, 0, size * 4, size);
        return spare;
      },
      orb(holds: string, px: number, py: number, pr: number, alpha: number, shift: number, loud: number, key = 'recording') {
        const s = state.get(key)!;
        glow(key, px, py, pr, s.loud + loud, alpha * 0.6);
        const r = pr * dpr * (1 + s.loud * 0.09), x = px * dpr, y = (py - box.top + lead) * dpr;
        const size = Math.ceil(r * 2) + 4, left = Math.floor(x - size / 2), top = Math.floor(y - size / 2);
        stamp(map.g, alpha, left, top, size, size, [{ key, holds, x: x - left, y: y - top, r, flow: s.flow + shift, loud: s.loud + loud }], dpr * 0.8, 1, 0.6, [0, 0], [left, top + drop]);
      },
      // PLACEHOLDER: a look inside a giant orb, for a sneak peek of the campaign.
      // (A real picture or film: draw it here instead.)
      banner(k: Kid) {
        const w = Math.round(k.wide * dpr), full = Math.round(k.full * dpr), h = Math.round(k.tall * dpr);
        if (w < 2) return;
        const x = Math.round(k.x * dpr), y = Math.round((k.y - k.tall / 2 - box.top + lead) * dpr);
        // (the ones behind are painted every fourth frame, in turn: it's slow work)
        let pic = pics.get(k.holds);
        if (!pic) pics.set(k.holds, (pic = { el: document.createElement('canvas'), wait: pics.size % 4 }));
        const fresh = pic.el.width !== full || pic.el.height !== h;
        if (fresh || k.front > 0.5 || --pic.wait < 0) {
          if (!fresh) pic.wait = 3;
          fit(pic.el, full, h);
          const s = state.get(k.key)!;
          const pg = pic.el.getContext('2d')!;
          pg.clearRect(0, 0, full, h);
          stamp(pg, 1, 0, 0, full, h, [{ key: k.key, holds: `${k.holds}/art`, x: full / 2, y: h / 2, r: full * 0.62, flow: s.flow + k.shift + 3, loud: 0.12 * k.on }], dpr * 0.8);
        }
        const el = pic.el;
        brush.then(() => {
          const g = map.g;
          g.save();
          g.beginPath();
          g.rect(x, y, w, h);
          g.clip();
          g.globalAlpha = k.alpha;
          g.drawImage(el, x, y);
          // its name in lights, on a bit of shade
          const dot = (1.9 + 0.8 * k.front) * dpr;
          const left = x + k.r * dpr + 14 * dpr, foot = y + h - 13 * dpr;
          const shade = g.createLinearGradient(0, y + h, 0, y + h - Math.min(h, 62 * dpr));
          shade.addColorStop(0, 'rgb(12 12 20 / 0.72)');
          shade.addColorStop(1, 'rgb(12 12 20 / 0)');
          g.fillStyle = shade;
          g.fillRect(x, y, w, h);
          g.translate(left, foot - 7 * dot);
          g.scale(dot, dot);
          g.lineCap = 'round';
          g.lineWidth = 0.95;
          g.strokeStyle = '#fff6e6';
          if (!lights.has(k.name)) lights.set(k.name, new Path2D(dots(k.name).d));
          g.stroke(lights.get(k.name)!);
          g.restore();
        });
      },
    };
    // Campaigns' own, and then what they came out of
    kids.forEach((k) => {
      tools.banner(k);
      tools.orb(k.holds, k.x, k.y, k.r, k.alpha, k.shift, 0.14 * k.on, k.key);
    });
    // what branches off Decamp Records's: first, so they come out from behind
    lines.buds.forEach((b, i) => {
      if (b.el.dataset.place) return; // (on a ring)
      const key = b.el.dataset.orb!;
      const s = state.get(key)!;
      const { alpha, on } = small.look(b.el.dataset.bud!);
      if (alpha < 0.01) return;
      const r = b.r * dpr * Math.min(1, 0.3 + b.grown * 0.7) * (1 + s.loud * 0.09 + 0.07 * on);
      const x = b.x * dpr, y = (b.y - box.top + lead) * dpr;
      glow(key, b.x, b.y, r / dpr, s.loud + 0.2 * on, b.grown * 0.7 * alpha);
      const size = Math.ceil(r * 2) + 4;
      const left = Math.floor(x - size / 2), top = Math.floor(y - size / 2);
      stamp(map.g, Math.min(1, b.grown * 4) * alpha, left, top, size, size, [{ key, holds: b.el.dataset.bud, parted, x: x - left, y: y - top, r, flow: s.flow + 1.7 * (i + 1), loud: s.loud + 0.14 * on }], dpr * 0.8, 1, 0.6, [0, 0], [left, top + drop]);
    });
    // Music's rings
    ringed(map.g, still ? 0 : dt, lines.time(), mouse, lead - box.top, dpr, lines, tools);
    // in the middle of the four: what's left where they came apart, all their
    // colours still running together. It leans towards whichever's playing.
    lean.forEach((v, k) => lean.set(k, v + ((playing?.key === k ? 1 : 0) - v) * Math.min(1, dt * 5)));
    for (const { g, t } of middles) {
      const b = g.querySelector('.mid-hit')!.getBoundingClientRect();
      const shown = Number(getComputedStyle(g).opacity) * Math.min(1, apart * 2.2);
      if (!b.width || shown < 0.01) continue;
      feel(t, b.left + b.width / 2, b.top + b.height / 2, b.width / 2, dt);
      const R = (b.width / 2) * dpr * (0.6 + 0.4 * (1 - (1 - apart) ** 3)) * (1 + 0.05 * t.on); // (out from behind the four as they part)
      const x = (b.left + b.width / 2) * dpr + t.dx * R, y = (b.top + b.height / 2 - box.top + lead) * dpr + t.dy * R;
      const four = [...lean].map(([key, on], i): Ball => {
        const s = state.get(key)!;
        const d = R * (0.4 - 0.05 * on);
        const sway = R * 0.05;
        return {
          key,
          holds: '',
          x: x + (i % 2 ? d : -d) + sway * Math.sin(clock * 0.5 + i * 1.7),
          y: y + (i < 2 ? -d : d) + sway * Math.cos(clock * 0.42 + i * 2.1),
          r: R * (0.42 + 0.09 * on + s.loud * 0.1),
          flow: s.flow + 5 + t.run,
          loud: s.loud + 0.14 * t.on,
        };
      });
      for (const o of four) glow(o.key, o.x / dpr, o.y / dpr - lead + box.top, (o.r / dpr) * 0.8, o.loud, shown * 0.4);
      const size = Math.ceil(R * 3), left = Math.floor(x - size / 2), top = Math.floor(y - size / 2);
      stamp(map.g, shown, left, top, size, size, four.map((o) => ({ ...o, x: o.x - left, y: o.y - top })), dpr * 0.8, 1, R * 0.17, [0, 0], [left, top + drop]);
    }
    const placed: { x: number; y: number; r: number }[] = lines.buds.map(({ x, y, r }) => ({ x, y, r }));
    for (const m of marks) {
      m.body?.style.setProperty('--level', state.get(m.key)!.loud.toFixed(3));
      const b = m.el.getBoundingClientRect();
      if (!b.width || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > wide) continue;
      let alpha = 1;
      for (const p of m.over) {
        const cs = getComputedStyle(p);
        // (a .moon hides itself while a silo is open, but not its orb, on its way there)
        if (cs.visibility === 'hidden' && p !== m.el && !p.classList.contains('moon')) alpha = 0;
        alpha *= Number(cs.opacity);
        if (alpha < 0.01) break;
      }
      // the little ones come out once the big ones have parted
      if (!m.body && apart < 1) alpha *= Math.max(0, apart * 2.5 - 1.5);
      if (alpha < 0.01) continue;
      const s = state.get(m.key)!;
      // (an open silo's own too: that's the way back)
      const t = feel(felt.get(m)!, b.left + b.width / 2, b.top + b.height / 2, b.width / 2, dt, apart === 1);
      const r = (b.width / 2) * dpr * (1 + s.loud * 0.09 + 0.045 * t.on);
      const x = (b.left + b.width / 2) * dpr + t.dx * r;
      const y = (b.top + b.height / 2 - box.top + lead) * dpr + t.dy * r;
      placed.push({ x: x / dpr, y: y / dpr - lead + box.top, r: r / dpr });
      if (apart < 1 && m.body) {
        const i = fused.length;
        const sway = r * 0.03 * (1 - apart);
        const up = (lift[i] = (lift[i] ?? 0) + ((hot === m.key ? 1 : 0) - (lift[i] ?? 0)) * Math.min(1, dt * 9)) * (1 - apart);
        // the rest step back while one is pointed at
        const back = hot && hot !== m.key ? 1 : 0;
        dim[i] = (dim[i] ?? 0) + (back - (dim[i] ?? 0)) * Math.min(1, dt * 9);
        fused.push({
          key: m.key,
          x: x + sway * Math.sin(clock * 0.7 + i * 1.7),
          y: y + sway * Math.cos(clock * 0.55 + i * 2.1),
          r: r * (1 + 0.03 * (1 - apart) * Math.sin(clock * 0.9 + i) + 0.09 * up),
          flow: s.flow,
          loud: Math.max(s.loud, up * 0.35),
          alpha: alpha * (1 - 0.5 * dim[i] * (1 - apart)),
        });
        continue;
      }
      const shine = m.body && m.key === 'decamp' ? noon * Math.min(1, Math.max(0, sky.glow * 1.6 - 0.6)) : 0; // it's the sun
      // on whole pixels, so the copy doesn't pick up its neighbours
      glow(m.key, x / dpr, y / dpr - lead + box.top, r / dpr, s.loud + 0.2 * t.on, alpha * (1 - shine));
      const size = Math.ceil(r * 2) + 4;
      const left = Math.floor(x - size / 2), top = Math.floor(y - size / 2);
      stamp(map.g, alpha, left, top, size, size, [{ key: m.key, holds: m.holds, parted, x: x - left, y: y - top, r, flow: s.flow + m.shift + t.run, loud: s.loud + 0.14 * t.on }], dpr * 0.8, 1, 0.6, [0, 0], [left, top + drop]);
      if (shine > 0.01) brush.then(() => {
        // lit from inside: gold in the middle of the day, redder as it rises and sets
        const c = sky.sun.map((v, i) => Math.round(255 * (v + ([1, 0.76, 0.3][i] - v) * 0.6))).join(' ');
        map.g.globalCompositeOperation = 'multiply';
        map.g.globalAlpha = alpha * shine * 0.92;
        map.g.fillStyle = `rgb(${c})`;
        map.g.beginPath();
        map.g.arc(x, y, r - 0.5, 0, Math.PI * 2);
        map.g.fill();
        const core = map.g.createRadialGradient(x, y, 0, x, y, r);
        core.addColorStop(0, 'rgb(255 246 214 / 0.75)');
        core.addColorStop(1, 'rgb(255 246 214 / 0)');
        map.g.globalCompositeOperation = 'source-over';
        map.g.fillStyle = core;
        map.g.fill();
      });
    }

    for (const b of fused) glow(b.key, b.x / dpr, b.y / dpr - lead + box.top, b.r / dpr, b.loud, b.alpha!);
    if (fused.length) {
      const view = Math.min(H, Math.ceil(innerHeight * dpr));
      const r = Math.max(...fused.map((b) => b.r));
      const goo = r * 0.055 * (1 - apart) + 0.6;
      // just the part of the window they're in, and as far as the liquid reaches
      const reach = goo * 1.5 + 3;
      const [left, right] = [Math.min(...fused.map((b) => b.x - b.r)), Math.max(...fused.map((b) => b.x + b.r))];
      const [top, foot] = [Math.min(...fused.map((b) => b.y - b.r)), Math.max(...fused.map((b) => b.y + b.r))];
      const x = Math.max(0, Math.floor(left - reach)), y = Math.max(0, Math.floor(top - reach));
      const crop = { x, y, w: Math.min(W, Math.ceil(right + reach)) - x, h: Math.min(view, Math.ceil(foot + reach)) - y };
      if (crop.w > 0 && crop.h > 0) {
        const at = brush.paint(fused, W, view, dpr * 0.8, 1, goo, [0, 0], [0, drop], crop);
        brush.then(() => {
          map.g.globalAlpha = 1;
          map.g.drawImage(brush.canvas, at.x, at.y, crop.w, crop.h, crop.x, crop.y, crop.w, crop.h);
        });
      }
    }

    // the glass: it takes on a little of the open silo's colour
    if (pane) {
      if (!root.classList.contains('intro')) open = still ? 1 : Math.min(1, open + dt / 1.7);
      const key = root.classList.contains('focused') ? pages.find((p) => !p.panel.hidden)?.key : undefined;
      const k = still ? 1 : Math.min(1, dt * 2.2);
      if (key) lit.get(key)!.forEach((v, i) => (tint[i] += (v / 255 - tint[i]) * k));
      tint[3] += ((key ? 0.16 : 0) - tint[3]) * k;
      // what shows of each line, clear of the orbs at its ends and their names:
      // that's where it goes from one's colour to the other's
      const written = strands.length ? names.filter((n) => n.checkVisibility({ opacityProperty: true })).map((n) => n.getBoundingClientRect()) : [];
      for (const l of strands) {
        // the last step out from one end that's still behind something
        const from = (end: number, step: number) => {
          const [x, y] = [l.pts[end * 2], l.pts[end * 2 + 1]];
          const over = placed.filter((o) => Math.hypot(x - o.x, y - o.y) < o.r); // (it may be inside another)
          let last = end;
          for (let n = 0; n < 20 && Math.abs(end + n * step - last) < 4; n++) { // (not as far as the other end's name)
            const i = end + n * step;
            const [x, y] = [l.pts[i * 2], l.pts[i * 2 + 1]];
            if (over.some((o) => Math.hypot(x - o.x, y - o.y) < o.r) || written.some((b) => x > b.left - 14 && x < b.right + 14 && y > b.top - 14 && y < b.bottom + 14)) last = i;
          }
          return last;
        };
        const [a, b] = [from(0, 1), from(32, -1)];
        if (b - a > 2) l.bare = [a / 32, b / 32];
      }
      pane.show(wide, innerHeight, { open: 1 - (1 - open) ** 2, ...from, t: clock, tint, sky, strands, names: written, roof: root.classList.contains('focused') ? bar - scrollY : -99 });
      write!(still ? 0 : dt, open < 1);
    }

    // with a silo open, its neighbours fade out before they reach the header
    if (root.classList.contains('focused')) {
      const top = bar * dpr, to = (bar + 26) * dpr;
      const fade = map.g.createLinearGradient(0, top, 0, to);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'transparent');
      brush.then(() => {
        map.g.globalAlpha = 1;
        map.g.globalCompositeOperation = 'destination-out';
        map.g.fillStyle = fade;
        map.g.fillRect(0, 0, W, to);
        map.g.globalCompositeOperation = 'source-over';
      });
    }

    // a silo's page: a huge one, mostly off the edge (on a phone, rising
    // like a horizon above the words)
    for (const p of pages) {
      if (p.panel.hidden) continue;
      const w = Math.round(p.el.clientWidth * dpr), h = Math.round(p.el.clientHeight * dpr);
      if (!w || !h) continue;
      const at = p.el.getBoundingClientRect();
      if (at.bottom < 0 || at.top > innerHeight) continue; // (scrolled past, on a phone)
      fit(p.el, w, h);
      const s = state.get(p.key)!;
      const tall = h > w;
      const r = tall ? Math.max(h * 0.62, w * 1.6) : w * 0.72;
      const left = p.key === 'recording' || p.key === 'creators';
      const x = tall ? (left ? w - r : r) - (left ? 4 : -4) * dpr : w / 2;
      const y = tall ? h / 2 : r + 4 * dpr;
      p.g.clearRect(0, 0, w, h);
      stamp(p.g, 1, 0, 0, w, h, [{ key: p.key, x, y, r, flow: s.flow + 3, loud: s.loud }], dpr * 0.9, 1.9, 0.6, tall ? [left ? -0.62 : 0.62, 0] : [0, -0.5], [at.left * dpr, at.top * dpr]);
    }

    // the player's: the silo playing, or all four stuck together while none is
    if (player.dataset.open === 'true') {
      const w = Math.round(disc.el.clientWidth * dpr);
      if (w) {
        const key = player.dataset.pillar;
        const small = (key: string, x: number, y: number, r: number): Ball => ({ key, x, y, r, flow: state.get(key)!.flow, loud: state.get(key)!.loud });
        const show = (l: typeof disc, w: number, balls: Ball[], goo?: number) => {
          fit(l.el, w, w);
          l.g.clearRect(0, 0, w, w);
          stamp(l.g, 1, 0, 0, w, w, balls, dpr * 0.8, 1, goo);
        };
        if (key) show(disc, w, [small(key, w / 2, w / 2, w / 2 - 1)]);
        else show(disc, w, listed.map((l, i) => small(l.key, w * (i % 2 ? 0.735 : 0.265), w * (i < 2 ? 0.265 : 0.735), w * 0.25)), w * 0.012);
        if (!list.hidden)
          for (const l of listed) {
            const w = Math.round(l.el.clientWidth * dpr);
            if (w) show(l, w, [small(l.key, w / 2, w / 2, w / 2 - 1)]);
          }
      }
    }
    brush.done();
    if (!root.classList.contains('orbs')) root.classList.add('orbs'); // (pace.client.ts watches it)
  };
  requestAnimationFrame(frame);
}
