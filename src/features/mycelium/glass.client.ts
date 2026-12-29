// The orbs look: the backdrop. Black while the orbs are one mass; then a sheet
// of pale frosted glass spreads out from the one picked, over the whole page,
// with the sky behind it (sky.ts).
// What's under it (each orb's light) is drawn small on
// `under`, and the glass scatters it: every speck of frost looks through to a
// slightly different spot. Without WebGL the plain pale page stays.
import type { Sky } from './sky';

/** pixels from one step to the next along a line, and the most it can have */
const GAP = 4.6, MOST = 440;

// The lines are the opening's web, the one the pointer finds under the black:
// the same dots in the same places, let through along the way from one orb to
// the other (`web`, below). This draws where that is, on a sheet of its own: red
// for how much of the web shows, green for the one vein that runs the whole way,
// blue for the lights going along it. Its colours go on another: each orb's own
// at its end, running into the other's on the way.
const THREAD = `
precision highp float;
attribute float q;       // which step along
uniform vec2 pts[33];    // the line it follows, in page pixels
uniform vec2 view;
uniform vec3 near;       // how much only one end's in sight, which, how far it's seen
uniform vec2 strip;      // how far it strays, its length (pixels)
uniform vec2 run;        // how much of it is drawn; opacity
uniform float seed, time, dpr, fine;
uniform float wide;      // 0 for the vein, 1 for the web round it, 2 and up for its colours
uniform vec2 bare;       // the part of it that shows, between the orbs
uniform vec3 inks[4];    // the first end's two colours, then the other's
uniform float roof;      // where it fades out, under the header
varying vec4 col;
float ease(float a, float b, float x) { return smoothstep(a, b, x); }
vec2 on(float t) {
  float x = clamp(t, 0.0, 0.9999) * 32.0;
  int i = int(x);
  float k = x - float(i);
  vec2 p1 = pts[i], p2 = pts[i + 1];
  vec2 p0 = i > 0 ? pts[i - 1] : 2.0 * p1 - p2;
  vec2 p3 = i < 31 ? pts[i + 2] : 2.0 * p2 - p1;
  return 0.5 * (2.0 * p1 + (p2 - p0) * k + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * k * k + (3.0 * p1 - p0 - 3.0 * p2 + p3) * k * k * k);
}
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float noise(float x) {
  float i = floor(x), f = x - i;
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}
void main() {
  float s = q * ${GAP.toFixed(1)};   // pixels along
  float t = s / strip.y;
  vec2 dir = normalize(on(min(t + 0.012, 1.0)) - on(max(t - 0.012, 0.0)) + 1e-5);
  vec2 side = vec2(-dir.y, dir.x);
  // held at both ends, wandering between them
  float hold = sin(3.14159 * clamp(t, 0.0, 1.0));
  float x = strip.x * hold * ((noise(s / 75.0 + seed * 13.0 + time * 0.05) - 0.5) * 2.6 + (noise(s / 27.0 + seed * 31.0 - time * 0.07) - 0.5) * 1.1);
  vec2 p = on(min(t, 1.0)) + side * x;
  gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0, 1);
  float r = near.z;
  float seen = mix(1.0, mix(1.0 - ease(0.4, 1.0, t / r), 1.0 - ease(0.4, 1.0, (1.0 - t) / r), near.y), near.x);
  // what's travelling along it: a bright head, and a tail thinning out behind
  float light = 0.0;
  for (int i = 0; i < 3; i++) {
    float gap = mod(time * (30.0 + 5.0 * hash(seed + float(i))) + float(i) * 173.0 + seed * 91.0 - s, 520.0);
    light = max(light, exp(-gap / 40.0) * smoothstep(0.0, 8.0, gap));
  }
  float o = run.y * seen * step(t, min(run.x, 0.9999)) * smoothstep(roof, roof + 26.0, p.y);
  // nothing shows between an orb and its name; and the web stays close to the
  // vein, and off the orbs altogether
  o *= mix(smoothstep(bare.x - 0.04, bare.x, t) * (1.0 - smoothstep(bare.y, bare.y + 0.04, t)), 1.0, near.x);
  float mid = (t - bare.x) / (bare.y - bare.x);
  if (wide > 0.5 && wide < 1.5) o *= smoothstep(0.08, 0.30, mid) * (1.0 - smoothstep(0.70, 0.92, mid));
  // the web comes and goes along it, never a band
  float reach = strip.x * (1.0 + 0.8 * noise(s / 60.0 + seed * 5.0 + time * 0.04));
  float size = wide < 0.5 ? (21.0 + 5.0 * light) * fine : wide < 1.5 ? 2.0 * reach : wide < 2.5 ? 2.4 * reach : wide < 3.5 ? 70.0 * fine : 40.0 * fine;
  gl_PointSize = o > 0.01 ? size * dpr + 1.0 : 0.0;
  float shade = mix(ease(0.25, 0.75, (t - bare.x) / (bare.y - bare.x)), mix(ease(0.2, 0.9, t / r), 1.0 - ease(0.2, 0.9, (1.0 - t) / r), near.y), near.x);
  float fleck = 0.85 * ease(0.60, 0.76, noise(s / 34.0 + seed * 17.0 - time * 0.12));
  vec3 tone = mix(mix(inks[0], inks[1], fleck), mix(inks[2], inks[3], fleck), shade);
  col = wide < 0.5 ? vec4(0.0, o, o * light, 0.0) : wide < 1.5 ? vec4(o * (0.75 + 0.25 * light), 0.0, 0.0, 0.0) : vec4(tone, 1.0);
}`;

const DOT = `
precision mediump float;
varying vec4 col;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float o = 1.0 - smoothstep(0.15, 1.0, d);
  gl_FragColor = col * o;
}`;

const FRAG = `
precision highp float;
uniform sampler2D under;
uniform sampler2D hair;
uniform sampler2D dye;
uniform float fine;    // how big the web is drawn: 1, less on a phone
uniform float dark;    // 0 by day, 1 at night
uniform float disc;    // the sun has a body, the moon hardly
uniform vec3 top, mid, low, sun; // the sky (sky.ts)
uniform vec3 at;       // where the sun is, 0 to 1, and how strong
uniform vec2 size;     // of the glass, in pixels
uniform float dpr;
uniform vec3 from;     // where it spreads from, and how far it has got (0 to 1)
uniform float t;
uniform vec4 tint;     // the open silo's colour, and how much of it
uniform vec4 names[6]; // what's written on the page: middle, half its size
uniform vec3 trail[16]; // the way in: where the pointer's been (pixels), and how lately
uniform float teased;  // has it been anywhere lately? 1 or 0
uniform float lined;   // are there any lines? 1 or 0
float bump(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  vec4 k = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
  return mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y);
}
// A web of coloured lines in dots, over the whole page. Under the black, the
// pointer lets a little of it through as it goes by; after that it's what
// connects the orbs.
float vein(vec2 cell) {
  cell /= fine;
  vec2 q = cell / 105.0 + 0.7 * vec2(bump(cell / 80.0), bump(cell / 80.0 + 31.0));
  q += 0.05 * vec2(sin(t * 0.4), cos(t * 0.33));
  return clamp(max(1.0 - abs(bump(q) - 0.5) * 9.0, 1.0 - abs(bump(q * 1.6 + 17.0) - 0.5) * 11.0), 0.0, 1.0);
}
// the four silos' colours, running into each other
vec3 inked(vec2 cell) {
  cell /= fine;
  float hue = bump(cell / 260.0 + t * 0.03) * 3.0 + bump(cell / 60.0 + 9.0) * 0.8 - 0.2;
  vec3 ink = mix(vec3(0.96, 0.46, 0.18), vec3(0.95, 0.47, 0.66), smoothstep(0.3, 1.0, hue));
  ink = mix(ink, vec3(0.42, 0.50, 0.98), smoothstep(1.1, 1.8, hue));
  return mix(ink, vec3(0.58, 0.82, 0.32), smoothstep(2.0, 2.8, hue));
}
float spot(vec2 p, vec2 cell, float r) { return 1.0 - smoothstep(r - 0.7, r + 0.3, length(p - cell) / fine); }
vec3 tease(vec2 p) {
  vec2 cell = (floor(p / (5.0 * fine)) + 0.5) * 5.0 * fine;
  float lit = 0.0;
  for (int i = 0; i < 16; i++) {
    vec2 d = (cell - trail[i].xy) / (70.0 + 60.0 * trail[i].z);
    lit = max(lit, trail[i].z * exp(-dot(d, d)));
  }
  if (lit < 0.02) return vec3(0);
  float v = vein(cell);
  return inked(cell) * spot(p, cell, 2.3 * sqrt(lit) * (0.2 + 0.8 * v)) * lit * (0.10 + 0.90 * v);
}
// and between the orbs: its colour, and how much of it there is
vec4 tether(vec2 p) {
  vec2 cell = (floor(p / (5.0 * fine)) + 0.5) * 5.0 * fine;
  vec3 k = texture2D(hair, cell * dpr / size).rgb;
  if (max(k.r, k.g) < 0.02) return vec4(0);
  // (keeping clear of the names)
  float clear = 1.0;
  for (int i = 0; i < 6; i++) clear = min(clear, smoothstep(3.0, 20.0, length(max(abs(cell - names[i].xy) - names[i].zw, 0.0))));
  k *= clear;
  float lit = max(k.r, k.g);
  float v = max(vein(cell), 0.9 * k.g * k.g);
  vec4 c = texture2D(dye, cell * dpr / size);
  vec3 ink = c.rgb / max(c.a, 0.004);
  ink = mix(ink * mix(0.84, 1.04, dark), mix(ink * 0.62, vec3(1.0, 0.95, 0.82), dark), 0.55 * k.b);
  return vec4(ink, spot(p, cell, 2.3 * sqrt(lit) * (0.2 + 0.8 * v)) * lit * (0.12 + 0.88 * v));
}
vec3 hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
float cloud(vec2 p) {
  p += 0.8 * sin(p.yx * 1.3 + t * vec2(0.05, -0.04));
  p += 0.5 * sin(p.yx * 2.1 + t * vec2(-0.06, 0.05) + 2.0);
  return 0.5 + 0.5 * sin(p.x * 1.2 + p.y * 0.7);
}
void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 p = px / dpr;                      // in page pixels
  vec2 speck = floor(px / (dpr * 0.8));   // the frost doesn't move
  vec3 h = hash(speck + 17.0);
  float body = cloud(p / 420.0);
  // looking through
  float spread = mix(2.5, 7.0, body);
  vec4 u = vec4(0);
  for (int i = 0; i < 6; i++) {
    vec3 k = hash(speck + float(i) * 61.7);
    float a = k.x * 6.2832;
    u += texture2D(under, (p + spread * sqrt(k.y) * vec2(cos(a), sin(a))) * dpr / size);
  }
  u /= 6.0;
  // the glass itself
  // the sky through it: washes of colour, banked in long low clouds
  vec2 q = px / size;
  float drift = sin(q.x * 2.3 + t * 0.03) * 0.05 + sin(q.x * 5.1 - t * 0.02 + 1.0) * 0.025;
  float y = q.y + drift + (body - 0.5) * 0.16;
  vec3 col = mix(low, mid, smoothstep(0.0, 0.46, y));
  col = mix(col, top, smoothstep(0.36, 1.0, y));
  float bank = sin(y * 15.0 + sin(q.x * 2.7 + t * 0.025) * 1.8 + body * 2.0);
  col = mix(col, mix(low, sun, 0.35), smoothstep(0.35, 1.0, bank) * 0.3 * at.z * (1.0 - smoothstep(0.1, 0.75, q.y)));
  // the sun: a bloom, its glow, and its light spread along the horizon
  vec2 off = (px - at.xy * size) / min(size.x, size.y) + spread * (h.xy - 0.5) * 0.004;
  float d2 = dot(off, off);
  float level = at.z * smoothstep(-0.25, 0.05, at.y);
  col = mix(col, sun, level * 0.62 * exp(-d2 * 3.2));
  col = mix(col, sun, level * 0.35 * exp(-off.y * off.y * 26.0 - off.x * off.x * 0.9));
  // (hottest at its heart; no edge to it)
  vec3 heart = mix(sun, vec3(1.0, 0.94, 0.7), 0.7 * disc);
  col = mix(col, mix(sun, heart, 0.5), level * disc * 0.6 * exp(-d2 * 16.0));
  col = mix(col, mix(heart, vec3(1.0, 0.99, 0.93), 0.4), level * disc * 0.95 * exp(-d2 * d2 * 1500.0));
  col = mix(col, tint.rgb * mix(1.0, 0.55, dark), tint.a * (0.25 + 0.75 * cloud(p / 300.0 + 4.0)));
  col = col * (1.0 - u.a) + u.rgb;
  col += (h.x - 0.5) * mix(0.055, 0.04, dark);
  // the lines, right up against it
  if (lined > 0.5) {
    vec4 v = tether(p);
    col = mix(col, v.rgb, v.a);
  }
  // spreading over the black, ragged with frost at its edge
  vec2 away = max(from.xy, size - from.xy);
  float d = length(px - from.xy) / length(away);
  float m = smoothstep(0.0, 0.34, from.z * 1.42 - d + (h.y - 0.5) * 0.16);
  if (from.z >= 1.0) m = 1.0;
  // matte: a soft black with a bit of tooth to it, never pure
  vec3 black = vec3(0.066, 0.065, 0.068) + (h.z - 0.5) * 0.02;
  if (m < 1.0 && teased > 0.5) black += tease(p);
  gl_FragColor = vec4(mix(black, col, m), 1);
}`;

/** A line for the threads to follow, in page pixels from the window's corner. */
export interface Strand {
  pts: Float32Array; // 33 points
  len: number;
  inks: Float32Array; // each end's two colours, 0 to 1
  bare?: [number, number]; // the part of it that shows, between the orbs, 0 to 1
  t1: number; // how much of it is drawn
  alpha: number;
  near: number; // how much only its near end is in sight, and which that is
  v: number;
  reach: number;
  turn: number;
  n: number;
}

/** `wide`: how far a line strays each side (pixels), and at most as a share of its length */
const LINES = { wide: 15, share: 0.07 };

/** `under`'s size against the page: it's all soft light, so half looks the same */
const SMALL = 0.5;

export function glass() {
  const canvas = document.createElement('canvas');
  canvas.className = 'glass';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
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
  gl.uniform1i(gl.getUniformLocation(prog, 'hair'), 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'dye'), 2);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const cover = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer;
  const p = gl.getAttribLocation(prog, 'p');
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const u = Object.fromEntries(['size', 'dpr', 'from', 't', 'tint', 'top', 'mid', 'low', 'sun', 'at', 'dark', 'disc', 'trail', 'names', 'fine', 'teased', 'lined'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  // ---- the lines, on a sheet of their own
  const comb = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, THREAD],
    [gl.FRAGMENT_SHADER, DOT],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(comb, s);
  }
  gl.linkProgram(comb);
  if (!gl.getProgramParameter(comb, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(comb));
  const h = Object.fromEntries(['pts', 'view', 'run', 'near', 'strip', 'seed', 'time', 'dpr', 'wide', 'fine', 'inks', 'bare', 'roof'].map((n) => [n, gl.getUniformLocation(comb, n)]));
  const hq = gl.getAttribLocation(comb, 'q');
  const strands = Float32Array.from({ length: MOST }, (_, k) => k);
  const hairs = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hairs);
  gl.bufferData(gl.ARRAY_BUFFER, strands, gl.STATIC_DRAW);
  // two sheets: where the lines are, and their colours
  const boards = [gl.TEXTURE1, gl.TEXTURE2].map((unit) => {
    const tex = gl.createTexture()!;
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); // (until there are lines)
    return { unit, tex, frame: gl.createFramebuffer() };
  });
  gl.activeTexture(gl.TEXTURE0);
  /** set up to draw the glass itself, not the lines */
  const ready = () => {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, cover);
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  };
  ready(); // (there may never be any lines)
  let bw = 0, bh = 0;
  const most = gl.getExtension('EXT_blend_minmax');
  const combOut = (W: number, H: number, w: number, ht: number, list: Strand[], roof: number, time: number, fine: number) => {
    const fresh = bw !== W || bh !== H;
    [bw, bh] = [W, H];
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    if (list.length) {
      gl.useProgram(comb);
      gl.enable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, hairs);
      gl.enableVertexAttribArray(hq);
      gl.vertexAttribPointer(hq, 1, gl.FLOAT, false, 0, 0);
      gl.uniform2f(h.view, w, ht);
      gl.uniform1f(h.roof, roof);
      gl.uniform1f(h.time, time);
      gl.uniform1f(h.fine, fine);
      gl.uniform1f(h.dpr, W / w);
    }
    boards.forEach(({ unit, tex, frame }, dye) => {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      if (fresh) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      // (not both its own source and target)
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // (the brightest of what's there, so it never builds up; colours go over each other)
      gl.blendEquation(!dye && most ? most.MAX_EXT : gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, dye ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      // the colours go on from the outside in, so where two lines pass close by
      // each is its own nearest itself
      for (const wide of dye ? [2, 3, 4] : [1, 0]) {
        if (list.length) gl.uniform1f(h.wide, wide);
        for (const l of list) {
          gl.uniform2fv(h.pts, l.pts);
          gl.uniform3fv(h.inks, l.inks);
          gl.uniform2fv(h.bare, l.bare ?? [0, 1]);
          gl.uniform3f(h.near, l.near, l.v, l.reach);
          gl.uniform2f(h.run, l.t1, l.alpha);
          gl.uniform2f(h.strip, Math.min(LINES.wide * fine, l.len * LINES.share), l.len);
          gl.uniform1f(h.seed, l.n + 1);
          gl.drawArrays(gl.POINTS, 0, Math.min(MOST, Math.ceil(l.len / GAP)));
        }
      }
    });
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const { unit, tex } of boards) {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
    gl.activeTexture(gl.TEXTURE0);
    ready();
  };

  // where the pointer's been, newest first, for the black on the way in
  const been: { x: number; y: number; at: number }[] = [];
  addEventListener('pointermove', (e) => {
    const last = been[0];
    if (last && performance.now() - last.at < 400 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 22) return void (last.x = e.clientX, last.y = e.clientY, last.at = performance.now());
    been.unshift({ x: e.clientX, y: e.clientY, at: performance.now() });
    been.length = Math.min(been.length, 16);
  }, { passive: true });
  const trail = new Float32Array(48);
  const written = new Float32Array(24);

  const sheet = document.createElement('canvas');
  const under = sheet.getContext('2d')!;
  document.body.prepend(canvas);

  let seen: { w: number; h: number; o: Parameters<typeof api.show>[2] } | null = null;
  const api = {
    /** how bright it is at a spot on the page, 0 to 1: the shader's sky again,
     * without its drifting (for what's written over it, ink.client.ts) */
    brightAt(x: number, y: number) {
      if (!seen) return 0;
      const { w, h, o } = seen;
      const ease = (a: number, b: number, v: number) => {
        const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      const up = 1 - y / h, { sky } = o, small = Math.min(w, h);
      const [dx, dy] = [(x - sky.x * w) / small, (up * h - sky.y * h) / small];
      const d2 = dx * dx + dy * dy;
      const level = sky.glow * ease(-0.25, 0.05, sky.y);
      const far = Math.hypot(Math.max(o.x, w - o.x), Math.max(o.y, h - o.y));
      const lit = o.open >= 1 ? 1 : ease(0, 0.34, o.open * 1.42 - Math.hypot(x - o.x, y - o.y) / far);
      let sum = 0;
      [0.2126, 0.7152, 0.0722].forEach((share, i) => {
        const to = (c: number, v: number, k: number) => c + (v - c) * k;
        let c = to(to(sky.low[i], sky.mid[i], ease(0, 0.46, up)), sky.top[i], ease(0.36, 1, up));
        c = to(c, sky.sun[i], level * 0.62 * Math.exp(-d2 * 3.2));
        c = to(c, sky.sun[i], level * 0.35 * Math.exp(-dy * dy * 26 - dx * dx * 0.9));
        const heart = to(sky.sun[i], [1, 0.94, 0.7][i], 0.7 * sky.disc);
        c = to(c, to(sky.sun[i], heart, 0.5), level * sky.disc * 0.6 * Math.exp(-d2 * 16));
        c = to(c, to(heart, [1, 0.99, 0.93][i], 0.4), level * sky.disc * 0.95 * Math.exp(-d2 * d2 * 1500));
        c = to(c, o.tint[i] * (1 - 0.45 * sky.night), o.tint[3] * 0.6);
        sum += share * to(0.066, c, lit) ** 2.2;
      });
      return sum;
    },
    /** what's under the glass: draw here, in page pixels, after wipe() */
    under,
    wipe(w: number, h: number) {
      const W = Math.ceil(w * SMALL), H = Math.ceil(h * SMALL);
      if (sheet.width !== W) sheet.width = W;
      if (sheet.height !== H) sheet.height = H;
      under.setTransform(1, 0, 0, 1, 0, 0);
      under.globalAlpha = 1;
      under.clearRect(0, 0, W, H);
      under.setTransform(SMALL, 0, 0, SMALL, 0, 0);
    },
    lost: () => gl.isContextLost(),
    show(w: number, h: number, o: { open: number; x: number; y: number; t: number; tint: number[]; sky: Sky; strands: Strand[]; names: DOMRect[]; roof: number }) {
      seen = { w, h, o };
      if (gl.isContextLost()) return void canvas.remove();
      const dpr = Math.min(1.5, devicePixelRatio);
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      const fine = Math.min(1, Math.max(0.68, w / 760));
      // (they're off but for the working tools: nothing to draw, and nothing to look up)
      gl.uniform1f(u.lined, o.strands.length ? 1 : 0);
      if (o.strands.length) combOut(Math.ceil(w / 2), Math.ceil(h / 2), w, h, o.strands, o.roof, o.t, fine); // (soft, so half size will do)
      gl.viewport(0, 0, W, H);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.uniform2f(u.size, W, H);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.fine, fine);
      gl.uniform3f(u.from, o.x * dpr, (h - o.y) * dpr, o.open);
      gl.uniform1f(u.t, o.t);
      if (o.open < 1) {
        const now = performance.now();
        trail.fill(0);
        been.forEach((b, i) => trail.set([b.x, h - b.y, Math.max(0, 1 - (now - b.at) / 1500) ** 1.5], i * 3));
        gl.uniform3fv(u.trail, trail);
        gl.uniform1f(u.teased, trail.some((v, i) => i % 3 === 2 && v >= 0.02) ? 1 : 0);
      }
      written.fill(-9999);
      o.names.slice(0, 6).forEach((b, i) => written.set([b.x + b.width / 2, h - b.y - b.height / 2, b.width / 2, b.height / 2], i * 4));
      gl.uniform4fv(u.names, written);
      gl.uniform4fv(u.tint, o.tint);
      for (const k of ['top', 'mid', 'low', 'sun'] as const) gl.uniform3fv(u[k], o.sky[k]);
      gl.uniform1f(u.dark, o.sky.night);
      gl.uniform1f(u.disc, o.sky.disc);
      gl.uniform3f(u.at, o.sky.x, o.sky.y, o.sky.glow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}
