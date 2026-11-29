// The jukebox in the homepage drawing, drawn as a record (markup:
// MyceliumNet.astro). Picking a silo plays its music, spins the record, grows
// a strand from that silo's button to its node and sets the node's mark
// spinning; picking it again stops, and picking another
// pulls the old strand back. Both drawings (wide and tall) stay in step.
//
// A silo with a track (catalog `music.src`) plays that file. Until then it
// plays a placeholder: a soft loop made in the browser with Web Audio, each
// silo in its own key and tempo.
import { onActivate, reduceMotion as reduce } from '@shared/lib/reveal';

interface Player {
  stop(): void;
}

// ------------------------------------------------------------ placeholders
const PRESETS: Record<string, { root: number; scale: number[]; bpm: number; wave: OscillatorType }> = {
  recording: { root: 110, scale: [0, 3, 7, 10, 12, 15, 19], bpm: 84, wave: 'triangle' },
  decamp: { root: 98, scale: [0, 2, 4, 7, 9, 12, 14], bpm: 92, wave: 'triangle' },
  creators: { root: 130.81, scale: [0, 4, 7, 11, 14, 16], bpm: 72, wave: 'sine' },
  label: { root: 146.83, scale: [0, 2, 3, 7, 8, 12, 15], bpm: 108, wave: 'square' },
};

function placeholder(key: string): Player {
  const p = PRESETS[key] ?? PRESETS.recording;
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1400;
  // a little room: a soft echo
  const echo = ctx.createDelay();
  echo.delayTime.value = (60 / p.bpm) * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  echo.connect(feedback).connect(echo);
  tone.connect(master);
  tone.connect(echo).connect(master);
  master.connect(ctx.destination);

  // a low pad: the root and fifth, slightly detuned, breathing slowly
  const pad = ctx.createGain();
  pad.gain.value = 0.05;
  const padTone = ctx.createBiquadFilter();
  padTone.type = 'lowpass';
  padTone.frequency.value = 500;
  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  lfo.frequency.value = 0.08;
  lfoDepth.gain.value = 0.025;
  lfo.connect(lfoDepth).connect(pad.gain);
  pad.connect(padTone).connect(master);
  const drones = [p.root / 2, (p.root / 2) * 1.498, p.root / 2 + 0.6].map((f) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.connect(pad);
    o.start();
    return o;
  });
  lfo.start();

  // a wandering arpeggio over it
  const step = 60 / p.bpm / 2;
  let next = ctx.currentTime + 0.2;
  let i = 0;
  const note = (t: number) => {
    const deg = p.scale[(i * 3 + Math.floor(i / 8)) % p.scale.length];
    i++;
    if (i % 8 === 7) return; // a breath every bar
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = p.wave;
    o.frequency.value = p.root * 2 ** (deg / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(p.wave === 'square' ? 0.035 : 0.1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + step * 1.8);
    o.connect(g).connect(tone);
    o.start(t);
    o.stop(t + step * 2);
  };
  const timer = setInterval(() => {
    while (next < ctx.currentTime + 0.3) {
      note(next);
      next += step;
    }
  }, 100);

  return {
    stop() {
      clearInterval(timer);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 0.6);
      setTimeout(() => {
        drones.forEach((o) => o.stop());
        ctx.close();
      }, 700);
    },
  };
}

/** A real track, looping, faded in and out. */
function track(src: string): Player {
  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = 0;
  audio.play().catch(() => {});
  const fade = (to: number, done?: () => void) => {
    const from = audio.volume;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      audio.volume = from + (to - from) * k;
      if (k < 1) requestAnimationFrame(tick);
      else done?.();
    };
    requestAnimationFrame(tick);
  };
  fade(1);
  return { stop: () => fade(0, () => audio.pause()) };
}

// ------------------------------------------------------------ the jukebox
/** Text to print round the record's label: repeated to go most of the way round. */
const ring = (t: string) => {
  let out = `${t} · `;
  while (out.length < 40) out += `${t} · `;
  return out.slice(0, Math.max(out.length - 3, t.length));
};

export function initJukebox(root: HTMLElement) {
  const boxes = [...root.querySelectorAll<SVGGElement>('.jukebox')];
  if (!boxes.length) return;
  let playing = '';
  let player: Player | null = null;

  // grow (or pull back) the strand from the jukebox to a node, in the drawing on screen
  function strand(key: string, on: boolean, wait = 0) {
    boxes.forEach((box) => {
      const g = box.querySelector<SVGGElement>(`.jb-thread[data-for="${key}"]`);
      if (!g) return;
      g.classList.toggle('on', on);
      if (reduce.matches || !box.ownerSVGElement!.checkVisibility()) return;
      g.querySelectorAll<SVGPathElement>('path').forEach((p) => {
        p.animate(
          { strokeDashoffset: on ? [1.5, 0] : [0, 1.5] },
          on
            ? { duration: Number(p.dataset.dur), delay: wait + Number(p.dataset.delay), easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'backwards' }
            : { duration: 450, easing: 'ease-in' },
        );
      });
    });
  }

  function show(key: string) {
    if (key) root.dataset.playing = key;
    else delete root.dataset.playing;
    boxes.forEach((box) => {
      const btn = box.querySelector<SVGGElement>(`.jb-btn[data-play="${key}"]`);
      box.querySelectorAll<SVGGElement>('.jb-btn').forEach((b) => {
        const on = b.dataset.play === key;
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', `${on ? 'Stop' : 'Play'} ${b.dataset.name}`);
      });
      box.querySelector('.jb-now textPath')!.textContent = ring(btn ? `Now playing · ${btn.dataset.title ?? btn.dataset.name}` : 'Pick a silo');
    });
  }

  function pick(key: string, btn: SVGGElement) {
    player?.stop();
    player = null;
    if (playing) strand(playing, false);
    if (playing === key) {
      playing = '';
      show('');
      return;
    }
    playing = key;
    player = btn.dataset.src ? track(btn.dataset.src) : placeholder(key);
    // picked on the way in: the record settles and the nodes burst out first
    const entering = root.classList.contains('intro');
    if (entering) root.dispatchEvent(new CustomEvent('myc-enter'));
    strand(key, true, entering ? 1300 : 0);
    show(key);
  }

  boxes.forEach((box) =>
    box.querySelectorAll<SVGGElement>('.jb-btn').forEach((btn) => onActivate(btn, () => pick(btn.dataset.play!, btn))),
  );
}
