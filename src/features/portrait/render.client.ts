// Paints a scene (compose.ts) into an orb. Every mark is one instanced quad,
// drawn over a ground into a square picture; then the orb shows that picture
// through thick glass, with film grain laid in.
import { rgb, STRIDE, type Scene, type Style } from './compose';

const NOISE = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float cloud(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+19.)*.15; }`;

const FULL = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p; gl_Position=vec4(p,0,1); }`;

const GROUND = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec3 a,b,c; uniform float dark,t,seed;
${NOISE}
void main(){
  vec2 q=uv+seed;
  float n=cloud(q*1.3+vec2(t*.02,0)), m=cloud(q*1.1+vec2(9.,t*.015));
  vec3 col;
  if(dark>.5){
    // ground, sky, and a glow where they meet
    float line=-.12+.3*(n-.5);
    col=mix(a,b,smoothstep(line,1.25,uv.y+.5*(m-.5))*.85);
    col+=c*.55*exp(-pow((uv.y-line+.12)*3.2,2.))*(.4+m);
    col*=.75+.5*n;
  } else {
    col=mix(a,b,smoothstep(.3,.7,n));
    col=mix(col,c,smoothstep(.45,.8,m)*.85);
    // brushed on
    float br=noise(vec2(uv.x*3.+uv.y*2.,uv.y*60.+n*9.));
    col*=.975+.05*br;
  }
  o=vec4(col,1);
}`;

const MARK_V = `#version 300 es
in vec2 p;
in vec4 m0,m1,m2,m3,m4,m5,m6; // see compose.ts
uniform float upto,t,rows;
uniform vec4 go[3]; // rows on the move: where to, what size, and how much of it still shows
uniform vec2 mid[3];
out vec2 on; flat out vec3 disc;
out vec2 l; flat out vec2 h; flat out vec4 k; flat out vec3 e,m,c; flat out float ph, glow;
void main(){
  // it opens out of its middle as its entry arrives
  float in_=clamp((upto-m3.z)*1.6-m3.w*.6,0.,1.); in_=1.-pow(1.-in_,3.);
  h=m1.xy*mix(.2,1.,in_);
  float soft=m1.w, shape=m2.x;
  vec2 pad = shape<.5 ? h*(1.1+soft) : shape<1.5 ? h+soft*2.8 : vec2(h.x*1.02,h.y*1.6+abs(m2.y)*h.x);
  l=p*pad;
  float a=m1.z+sin(t*.35+m3.x)*m3.y*6.;
  vec2 r=vec2(l.x*cos(a)-l.y*sin(a), l.x*sin(a)+l.y*cos(a));
  vec2 at=mix(m0.zw,m0.xy,in_)+m3.y*vec2(sin(t*.27+m3.x),cos(t*.21+m3.x*1.7));
  k=vec4(shape,soft,m2.y,m2.z*in_); ph=m3.x; e=m4.rgb; m=m5.rgb; c=m6.rgb;
  on=at+r; disc=vec3(0,0,99);
  if(rows>.5){ int i=int(m3.z+.5); on=go[i].xy+on*go[i].z; disc=vec3(mid[i],go[i].w); }
  gl_Position=vec4(on,0,1);
  h=max(h,vec2(1e-4));
  glow=m2.w;
}`;

const MARK_F = `#version 300 es
precision highp float;
in vec2 on; flat in vec3 disc;
in vec2 l; flat in vec2 h; flat in vec4 k; flat in vec3 e,m,c; flat in float ph, glow;
out vec4 o;
${NOISE}
float lit(float x,float w,float s){ return .5*(tanh(1.25*(x+w)/s)-tanh(1.25*(x-w)/s)); }
void main(){
  float a;
  if(k.x<.5){
    float w=noise(l/h*1.6+ph*9.)-.5;
    float d=length(l/h)+w*.35*(1.-k.y);
    a=1.-smoothstep(1.-k.y,1.+k.y*.9,d);
    if(k.y>.9) a*=a;
  } else if(k.x<1.5){
    a=lit(l.x,h.x,k.y)*lit(l.y,h.y,k.y);
  } else {
    float x=l.x/h.x;
    float y=l.y-k.z*h.x*(x*x-.33);
    // pressed down, then dragged off thin
    float w=h.y*pow(max(0.,1.-x*x*x*x),.6)*mix(1.,.35,.5+.5*x);
    a=1.-smoothstep(1.-k.y,1.+k.y,abs(y)/max(w,1e-4));
    // bristles, running dry
    float b=noise(vec2(x*2.2+ph*5.,y/h.y*5.+ph*3.));
    a*=mix(1.,smoothstep(.2,.7,b+(1.-x)*.26),.9);
  }
  vec3 col=mix(e,m,smoothstep(.2,.55,a)); col=mix(col,c,smoothstep(.55,.92,a));
  a*=k.w*(1.-smoothstep(disc.z*.93,disc.z*1.02+1e-4,length(on-disc.xy)));
  o=vec4(col*a,a*(1.-glow));
}`;

const ORB = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D art; uniform float px,grit,dark,rough,bare; uniform vec3 rim;
${NOISE}
vec3 see(vec2 q){ return texture(art,q*.5+.5).rgb; }
void main(){
  if(bare>.5){ o=vec4(see(uv),1); return; }
  float pix=2./px, r=length(uv)*(1.+pix*1.5);
  float edge=clamp((1.-r)/pix+.5,0.,1.);
  if(edge<=0.){ o=vec4(0); return; }
  float z=sqrt(max(0.,1.-r*r));
  // through glass: calm in the middle, bent hard at the edge
  float bend=.80+.17*pow(r,3.);
  vec2 cell=floor(gl_FragCoord.xy/grit);
  // grain first breaks the picture up, as it does on film
  vec2 j=(vec2(hash(cell+11.),hash(cell+57.))-.5);
  vec2 q=uv*bend+j*rough;
  float split=.012*pow(r,4.);
  vec3 col=vec3(see(q*(1.+split)).r,see(q).g,see(q*(1.-split)).b);
  float top=max(col.r,max(col.g,col.b));
  col/=1.+max(0.,top-.85)*.75;
  float f=pow(1.-z,3.);
  col*=mix(.8,1.05,smoothstep(-1.,.7,uv.y));
  if(dark>.5){ col*=1.-.45*f; col+=rim*f*(.2+.35*smoothstep(-.3,1.,uv.y+uv.x*.3)); }
  else col=mix(col,vec3(1),f*.42*smoothstep(-.7,.9,uv.y))*(1.-.16*f);
  float g=hash(cell+3.)-.5, lum=dot(col,vec3(.3,.59,.11));
  vec3 tint=vec3(hash(cell+71.),hash(cell+131.),hash(cell+191.))-.5;
  float amount=dark>.5 ? .11+.34*sqrt(max(lum,0.)) : .1;
  col+=(g*.75+tint*.4)*amount;
  o=vec4(clamp(col,0.,1.),1)*edge;
}`;

const SIDE = 1280; // the picture's own size

/** A row of the picture that's moved: its middle was `from`, it's now at x, y,
 * `size` times as big, and only what's within `shows` of there is seen. */
export interface Row {
  from: { x: number; y: number };
  x: number;
  y: number;
  size: number;
  shows: number;
}

export function renderer() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const make = (v: string, f: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p');
    for (let i = 0; i < STRIDE / 4; i++) gl.bindAttribLocation(p, i + 1, `m${i}`);
    gl.linkProgram(p);
    const at = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => (at.has(n) ? at.get(n)! : (at.set(n, gl.getUniformLocation(p, n)), at.get(n)!)) };
  };
  const ground = make(FULL, GROUND), mark = make(MARK_V, MARK_F), orb = make(FULL, ORB);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // light adds up past white, so keep more than 8 bits if we can
  const deep = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const art = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, art);
  gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA8, SIDE, SIDE, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, art, 0);

  const buffers = new WeakMap<Scene, WebGLBuffer>();
  const marksOf = (s: Scene) => {
    let b = buffers.get(s);
    if (!b) {
      buffers.set(s, (b = gl.createBuffer()!));
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, s.marks, gl.STATIC_DRAW);
    }
    return b;
  };
  const GRAIN: Record<Style, number> = { dark: 0.03, petals: 0.004, garden: 0.02 };

  return {
    canvas,
    /** let a scene's marks go once it's been replaced */
    drop: (s: Scene) => gl.deleteBuffer(buffers.get(s) ?? null),
    /** `bare`: just the square picture, for something else to put behind glass.
     * `size` in pixels; `upto`: how many of its entries have arrived */
    paint(s: Scene, size: number, upto: number, t: number, grit: number, seed = 0, bare = false, rows?: Row[]) {
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const dark = s.style === 'petals' ? 0 : 1;
      const [a, b, c] = (dark ? s.palette.night : s.palette.wash).map(rgb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, SIDE, SIDE);
      gl.disable(gl.BLEND);
      gl.useProgram(ground.p);
      gl.uniform3fv(ground.u('a'), a);
      gl.uniform3fv(ground.u('b'), b);
      gl.uniform3fv(ground.u('c'), c);
      gl.uniform1f(ground.u('dark'), dark);
      gl.uniform1f(ground.u('t'), t);
      gl.uniform1f(ground.u('seed'), seed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (s.count) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(mark.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, marksOf(s));
        for (let i = 0; i < STRIDE / 4; i++) {
          gl.enableVertexAttribArray(i + 1);
          gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
          gl.vertexAttribDivisor(i + 1, 1);
        }
        gl.uniform1f(mark.u('upto'), upto);
        gl.uniform1f(mark.u('t'), t);
        gl.uniform1f(mark.u('rows'), rows ? 1 : 0);
        if (rows) {
          gl.uniform4fv(mark.u('go'), rows.flatMap((r) => [r.x - r.from.x * r.size, r.y - r.from.y * r.size, r.size, r.shows]));
          gl.uniform2fv(mark.u('mid'), rows.flatMap((r) => [r.x, r.y]));
        }
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.count);
        for (let i = 0; i < STRIDE / 4; i++) gl.disableVertexAttribArray(i + 1);
        gl.disable(gl.BLEND);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, size, size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(orb.p);
      gl.uniform1f(orb.u('bare'), bare ? 1 : 0);
      gl.uniform1f(orb.u('px'), size);
      gl.uniform1f(orb.u('grit'), grit);
      gl.uniform1f(orb.u('dark'), dark);
      gl.uniform1f(orb.u('rough'), GRAIN[s.style]);
      gl.uniform3fv(orb.u('rim'), rgb(s.palette.warm[1]));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
