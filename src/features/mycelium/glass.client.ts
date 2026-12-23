// The orbs look: the backdrop. Black while the orbs are one mass; then a sheet
// of pale frosted glass spreads out from the one picked, over the whole page,
// with the sky behind it (sky.ts).
// What's under it (each orb's light) is drawn small on
// `under`, and the glass scatters it: every speck of frost looks through to a
// slightly different spot. Without WebGL the plain pale page stays.
import type { Sky } from './sky';

// The lines: hair-fine strands lying on a narrow ribbon that folds; where it
// turns over they crowd into a crease.
const HAIR = `
precision highp float;
attribute vec2 q;        // how far along, and which strand
uniform vec2 pts[33];    // the line it follows, in page pixels
uniform vec2 view;
uniform vec3 a, b;       // the colours it runs between
uniform vec2 run;        // how much of it is drawn; opacity
uniform vec3 near;       // how much only one end's in sight, which, how far it's seen
uniform vec4 fold;       // width, length (pixels), turn, sheet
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
void main() {
  float t = q.x;
  vec2 dir = normalize(on(min(t + 0.012, 1.0)) - on(max(t - 0.012, 0.0)) + 1e-5);
  vec2 side = vec2(-dir.y, dir.x);
  float f = q.y, w = fold.z, s = fold.w;
  // where this strand lies across the sheet: a slow sum of folds
  float x = 0.58 * sin(f * 2.7 + t * 2.6 + w + s * 2.1)
          + 0.30 * sin(f * 5.1 - t * 3.4 - w * 0.7 + s * 4.0)
          + 0.16 * sin(f * 1.3 + t * 6.1 + w * 1.3 + s);
  float body = pow(max(sin(3.14159 * t), 0.0), 0.75);
  vec2 p = on(t) + side * x * (fold.x * body + 0.8);
  gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0, 1);
  float r = near.z;
  float shade = mix(ease(0.12, 0.88, t), mix(ease(0.1, 0.7, t / r), 1.0 - ease(0.1, 0.7, (1.0 - t) / r), near.y), near.x);
  float seen = mix(1.0, mix(1.0 - ease(0.4, 1.0, t / r), 1.0 - ease(0.4, 1.0, (1.0 - t) / r), near.y), near.x);
  float o = run.y * seen * step(t, run.x + 1e-4);
  o *= 0.45 + 1.1 * fract(sin(f * 912.7 + s * 37.0) * 43758.5);
  o *= smoothstep(roof, roof + 26.0, p.y);
  col = vec4(mix(a, b, shade), 1) * o;
}`;

const FRAG = `
precision highp float;
uniform sampler2D under;
uniform sampler2D hair;
uniform float dark;    // 0 by day, 1 at night
uniform float disc;    // the sun has a body, the moon hardly
uniform vec3 top, mid, low, sun; // the sky (sky.ts)
uniform vec3 at;       // where the sun is, 0 to 1, and how strong
uniform vec2 size;     // of the glass, in pixels
uniform float dpr;
uniform vec3 from;     // where it spreads from, and how far it has got (0 to 1)
uniform float t;
uniform vec4 tint;     // the open silo's colour, and how much of it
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
  // the lines lie right up against it, so they stay sharp
  vec4 v = vec4(0);
  for (int i = 0; i < 4; i++) {
    vec3 k = hash(speck + float(i) * 23.1 + 5.0);
    float a = k.x * 6.2832;
    v += texture2D(hair, (px + 0.5 * dpr * sqrt(k.y) * vec2(cos(a), sin(a))) / size);
  }
  v /= 4.0;
  // ink in the creases; on the dark glass, light
  float crease = smoothstep(0.3, 0.95, v.a);
  v.rgb = mix(v.rgb, mix(v.rgb * 0.66, mix(v.rgb, vec3(v.a), 0.3), dark), crease * 0.85);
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
  col = col * (1.0 - v.a) + v.rgb;
  col += (h.x - 0.5) * mix(0.055, 0.04, dark);
  // spreading over the black, ragged with frost at its edge
  vec2 away = max(from.xy, size - from.xy);
  float d = length(px - from.xy) / length(away);
  float m = smoothstep(0.0, 0.34, from.z * 1.42 - d + (h.y - 0.5) * 0.16);
  if (from.z >= 1.0) m = 1.0;
  gl_FragColor = vec4(mix(vec3(0.02), col, m), 1);
}`;

/** A line for the fibres to follow, in page pixels from the window's corner. */
export interface Strand {
  pts: Float32Array; // 33 points
  len: number;
  a: number[]; // colours, 0 to 1
  b: number[];
  t1: number; // how much of it is drawn
  alpha: number;
  near: number; // how much only its near end is in sight, and which that is
  v: number;
  reach: number;
  turn: number;
  n: number;
}

/** `wide`: the most a line spreads (pixels), and as a share of its length */
const THREADS = { strands: 54, sheets: 2, wide: 19, share: 0.08, alpha: 0.17 };

const SMALL = 1; // `under`'s size against the page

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
  const u = Object.fromEntries(['size', 'dpr', 'from', 't', 'tint', 'top', 'mid', 'low', 'sun', 'at', 'dark', 'disc'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  // ---- the fibres, on a sheet of their own
  const comb = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, HAIR],
    [gl.FRAGMENT_SHADER, 'precision mediump float;varying vec4 col;void main(){gl_FragColor=col;}'],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(comb, s);
  }
  gl.linkProgram(comb);
  if (!gl.getProgramParameter(comb, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(comb));
  const h = Object.fromEntries(['pts', 'view', 'a', 'b', 'run', 'near', 'fold', 'roof'].map((n) => [n, gl.getUniformLocation(comb, n)]));
  const hq = gl.getAttribLocation(comb, 'q');
  const STRANDS = THREADS.strands, STEPS = 90;
  const strands = new Float32Array(STRANDS * STEPS * 4);
  for (let f = 0, i = 0; f < STRANDS; f++)
    for (let k = 0; k < STEPS; k++) for (const e of [k, k + 1]) (strands[i++] = e / STEPS), (strands[i++] = (f * 0.618034) % 1);
  const hairs = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hairs);
  gl.bufferData(gl.ARRAY_BUFFER, strands, gl.STATIC_DRAW);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  const board = gl.createFramebuffer();
  const boardTex = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture;
  let bw = 0, bh = 0;
  const combOut = (W: number, H: number, w: number, ht: number, list: Strand[], roof: number) => {
    gl.activeTexture(gl.TEXTURE1);
    if (bw !== W || bh !== H) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, (bw = W), (bh = H), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, board);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, boardTex, 0);
    }
    // (not both its own source and target)
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, board);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (list.length) {
      gl.useProgram(comb);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, hairs);
      gl.enableVertexAttribArray(hq);
      gl.vertexAttribPointer(hq, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(h.view, w, ht);
      gl.uniform1f(h.roof, roof);
      for (const l of list) {
        gl.uniform2fv(h.pts, l.pts);
        gl.uniform3fv(h.a, l.a);
        gl.uniform3fv(h.b, l.b);
        gl.uniform3f(h.near, l.near, l.v, l.reach);
        for (let s = 0; s < THREADS.sheets; s++) {
          gl.uniform2f(h.run, l.t1, l.alpha * THREADS.alpha);
          gl.uniform4f(h.fold, Math.min(THREADS.wide, l.len * THREADS.share) * (s ? 0.65 : 1), l.len, l.turn * (s ? -0.8 : 1), s + l.n * 1.7);
          gl.drawArrays(gl.LINES, 0, STRANDS * STEPS * 2);
        }
      }
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, boardTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, cover);
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  };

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
        sum += share * to(0.02, c, lit) ** 2.2;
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
    show(w: number, h: number, o: { open: number; x: number; y: number; t: number; tint: number[]; sky: Sky; strands: Strand[]; roof: number }) {
      seen = { w, h, o };
      if (gl.isContextLost()) return void canvas.remove();
      const dpr = Math.min(1.5, devicePixelRatio);
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      combOut(W, H, w, h, o.strands, o.roof);
      gl.viewport(0, 0, W, H);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.uniform2f(u.size, W, H);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform3f(u.from, o.x * dpr, (h - o.y) * dpr, o.open);
      gl.uniform1f(u.t, o.t);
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
