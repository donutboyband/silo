// The jukebox in the homepage drawing, drawn as a record (markup:
// MyceliumNet.astro). Picking a silo plays its music, spins the record, grows
// a strand from that silo's button to its node and sets the node's mark
// spinning; picking it again stops, and picking another
// pulls the old strand back. Both drawings (wide and tall) stay in step. A
// player strip (markup: Mycelium.astro) slides up from the bottom while a silo
// plays, with play and pause, the next and previous silo, and volume.
//
// A silo with a track (catalog `music.src`) plays that file. Until then it
// plays a placeholder: a soft loop made in the browser with Web Audio, each
// silo in its own key and tempo.
import { find } from '@shared/lib/eggs';
import { onActivate, reduceMotion as reduce } from '@shared/lib/reveal';
import { glowWith } from './glow.client';
import { stir } from './orbs.client';

interface Player {
  stop(): void;
  pause(): void;
  resume(): void;
  /** 0 to 1 */
  volume(v: number): void;
  /** how loud it is right now, 0 to 1 */
  level(): number;
  /** seconds played so far */
  elapsed(): number;
}

/** Listens in on `from` and says how loud it is, 0 to 1. */
function meter(ctx: AudioContext, from: AudioNode, gain: number) {
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  from.connect(ear);
  const wave = new Float32Array(ear.fftSize);
  return () => {
    ear.getFloatTimeDomainData(wave);
    let sum = 0;
    for (const v of wave) sum += v * v;
    return Math.min(1, Math.sqrt(sum / wave.length) * gain);
  };
}

// ------------------------------------------------------------ placeholders
const PRESETS: Record<string, { root: number; scale: number[]; bpm: number; wave: OscillatorType }> = {
  recording: { root: 110, scale: [0, 3, 7, 10, 12, 15, 19], bpm: 84, wave: 'triangle' },
  decamp: { root: 98, scale: [0, 2, 4, 7, 9, 12, 14], bpm: 92, wave: 'triangle' },
  creators: { root: 130.81, scale: [0, 4, 7, 11, 14, 16], bpm: 72, wave: 'sine' },
  label: { root: 146.83, scale: [0, 2, 3, 7, 8, 12, 15], bpm: 108, wave: 'square' },
};

function placeholder(key: string, vol: number): Player {
  const p = PRESETS[key] ?? PRESETS.recording;
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.5 * vol, ctx.currentTime + 1.2);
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

  const t0 = ctx.currentTime;
  // before the volume, so it moves the same however quiet it's turned
  const ear = ctx.createGain();
  tone.connect(ear);
  return {
    level: meter(ctx, ear, 14),
    pause: () => void ctx.suspend(),
    resume: () => void ctx.resume(),
    volume(v) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.5 * v, ctx.currentTime, 0.05);
    },
    // the clock stops while suspended, so this is time actually heard
    elapsed: () => ctx.currentTime - t0,
    stop() {
      clearInterval(timer);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 0.6);
      if (ctx.state === 'suspended') return void ctx.close();
      setTimeout(() => {
        drones.forEach((o) => o.stop());
        ctx.close();
      }, 700);
    },
  };
}

/** A real track, looping, faded in and out. */
function track(src: string, vol: number): Player {
  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = 0;
  audio.play().catch(() => {});
  const ctx = new AudioContext();
  const out = ctx.createMediaElementSource(audio);
  out.connect(ctx.destination);
  let level = vol;
  let run = 0;
  const fade = (to: number, done?: () => void) => {
    const from = audio.volume;
    const t0 = performance.now();
    const me = ++run;
    const tick = (now: number) => {
      if (me !== run) return;
      const k = Math.min(1, (now - t0) / 700);
      audio.volume = from + (to - from) * k;
      if (k < 1) requestAnimationFrame(tick);
      else done?.();
    };
    requestAnimationFrame(tick);
  };
  fade(level);
  return {
    level: meter(ctx, out, 3),
    pause: () => fade(0, () => audio.pause()),
    resume() {
      audio.play().catch(() => {});
      fade(level);
    },
    volume(v) {
      level = v;
      run++;
      audio.volume = v;
    },
    elapsed: () => audio.currentTime,
    stop: () =>
      fade(0, () => {
        audio.pause();
        ctx.close();
      }),
  };
}

// ------------------------------------------------------------ the jukebox
/** Text to print round the record's label: repeated to go most of the way round. */
const ring = (t: string) => {
  let out = `${t} · `;
  while (out.length < 40) out += `${t} · `;
  return out.slice(0, Math.max(out.length - 3, t.length));
};

/** 75 -> "1:15" */
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export function initJukebox(root: HTMLElement) {
  const boxes = [...root.querySelectorAll<SVGSVGElement>('.net')];
  // the play buttons: on each drawing's record, by its nodes (glow), or in the
  // player's list (orbs)
  const btns = [...root.querySelectorAll<HTMLElement | SVGGElement>('.jb-btn')];
  const { look } = document.documentElement.dataset;
  let settle: (() => void) | undefined;
  if (!btns.length) return;
  const keys = [...new Set(btns.map((b) => b.dataset.play!))];
  let playing = '';
  const played = new Set<string>();
  let paused = false;
  let player: Player | null = null;

  // ---- the player strip
  const bar = root.querySelector<HTMLElement>('.player')!;
  const $ = <T extends Element>(s: string) => bar.querySelector<T>(s)!;
  const silo = $<HTMLElement>('.pl-silo');
  const title = $<HTMLElement>('.pl-title');
  const time = $<HTMLElement>('.pl-time');
  const toggle = $<HTMLButtonElement>('.pl-toggle');
  const mute = $<HTMLButtonElement>('.pl-mute');
  const slider = $<HTMLInputElement>('.pl-slider');
  const list = bar.querySelector<HTMLElement>('.pl-list'); // the orbs look only

  // volume, remembered between visits
  let vol = 0.8;
  let muted = false;
  try {
    const v = Number(localStorage.getItem('myc-volume'));
    if (localStorage.getItem('myc-volume') !== null && v >= 0 && v <= 1) vol = v;
  } catch {}
  const level = () => (muted ? 0 : vol);
  function showVolume() {
    const shown = Math.round(level() * 100);
    slider.value = String(shown);
    slider.style.setProperty('--v', `${shown}%`);
    mute.setAttribute('aria-pressed', String(muted));
    mute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }
  showVolume();

  let ticker = 0;
  const tick = () => (time.textContent = clock(player?.elapsed() ?? 0));

  // grow (or pull back) the strand from the jukebox to a node, in the drawing on screen
  function strand(key: string, on: boolean, wait = 0) {
    boxes.forEach((box) => {
      const g = box.querySelector<SVGGElement>(`.jb-thread[data-for="${key}"]`);
      if (!g) return;
      g.classList.toggle('on', on);
      if (reduce.matches || !box.checkVisibility()) return;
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
    const b = btns.find((b) => b.dataset.play === key);
    btns.forEach((b) => {
      const on = b.dataset.play === key;
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', list ? `${on ? 'Playing' : 'Play'} ${b.dataset.name}` : `${on ? 'Stop' : 'Play'} ${b.dataset.name}`);
    });
    const name = b?.dataset.title ?? b?.dataset.name ?? '';
    boxes.forEach((box) => {
      const now = box.querySelector('.jb-now textPath');
      if (now) now.textContent = ring(b ? `Now playing · ${name}` : 'Pick a silo');
    });

    // the strip
    clearInterval(ticker);
    // with a list to pick from it stays, quiet, once you're in
    const there = !!b || (!!list && !root.classList.contains('intro'));
    bar.dataset.open = String(there);
    bar.inert = !there;
    bar.toggleAttribute('data-idle', !b);
    if (!b) {
      if (list) {
        delete bar.dataset.pillar;
        title.textContent = 'Choose a silo to play';
      }
      return;
    }
    bar.dataset.pillar = key;
    silo.textContent = b.dataset.title ? `${b.dataset.name}${b.dataset.artist ? ` · ${b.dataset.artist}` : ''}` : 'Now playing';
    title.textContent = name;
    tick();
    ticker = window.setInterval(tick, 500);
  }

  function setPaused(on: boolean) {
    paused = on;
    if (on) root.dataset.paused = '';
    else delete root.dataset.paused;
    toggle.setAttribute('aria-label', on ? 'Play' : 'Pause');
  }

  function pick(key: string) {
    player?.stop();
    player = null;
    settle?.();
    settle = undefined;
    setPaused(false);
    if (playing) strand(playing, false);
    if (playing === key || !key) {
      playing = '';
      show('');
      return;
    }
    playing = key;
    if (played.add(key).size === keys.length) find('rotation');
    const btn = btns.find((b) => b.dataset.play === key)!;
    player = btn.dataset.src ? track(btn.dataset.src, level()) : placeholder(key, level());
    const sound = () => (paused ? 0 : (player?.level() ?? 0));
    if (look === 'glow') settle = glowWith(root, key, sound);
    if (look === 'orbs') settle = stir(key, sound);
    // picked on the way in: the record settles and the nodes burst out first
    const entering = root.classList.contains('intro');
    if (entering) root.dispatchEvent(new CustomEvent('myc-enter'));
    strand(key, true, entering ? 1300 : 0);
    show(key);
  }

  /** the silo before or after the one playing, round the record */
  const step = (by: number) => pick(keys[(keys.indexOf(playing) + by + keys.length) % keys.length]);

  if (!list) btns.forEach((btn) => onActivate(btn as SVGGElement, () => pick(btn.dataset.play!)));
  else {
    // the orbs look: the player's orb opens the list, each silo's orb popping
    // out of it; picking one plays it
    const opener = $<HTMLButtonElement>('.pl-pick');
    const open = (on: boolean) => {
      if (list.hidden === !on) return;
      opener.setAttribute('aria-expanded', String(on));
      list.hidden = !on;
      if (!on) return;
      (btns.find((b) => b.dataset.play === playing) ?? btns[0]).focus({ preventScroll: true });
      if (reduce.matches) return;
      const from = opener.querySelector('.pl-disc')!.getBoundingClientRect();
      btns.forEach((b, i) => {
        const orb = b.querySelector<HTMLElement>('.pl-orb')!;
        const at = orb.getBoundingClientRect();
        const wait = (btns.length - 1 - i) * 45;
        orb.animate(
          { transform: [`translate(${from.left + from.width / 2 - at.left - at.width / 2}px, ${from.top + from.height / 2 - at.top - at.height / 2}px) scale(0.5)`, 'none'] },
          { duration: 520, delay: wait, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)', fill: 'backwards' },
        );
        b.querySelectorAll('.pl-name, .pl-eq').forEach((n) => n.animate({ opacity: [0, 1] }, { duration: 250, delay: wait + 200, fill: 'backwards' }));
      });
    };
    opener.addEventListener('click', () => open(list.hidden));
    $('.pl-info').addEventListener('click', () => open(list.hidden));
    btns.forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.play !== playing) pick(b.dataset.play!);
        else if (paused) toggle.click();
        open(false);
        opener.focus({ preventScroll: true });
      }),
    );
    document.addEventListener('pointerdown', (e) => {
      // (the shape in the middle opens and closes it itself)
      if (!bar.contains(e.target as Node) && !(e.target as Element).closest('.middle')) open(false);
    });
    // Escape closes the list first, before it closes the silo
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape' || list.hidden) return;
        e.stopImmediatePropagation();
        open(false);
        opener.focus({ preventScroll: true });
      },
      true,
    );
    // there from the start, or once in without sound
    show('');
    root.addEventListener('myc-in', () => playing || show(''));
  }

  // a node picked on the way in (trial looks)
  root.addEventListener('myc-pick', (e) => pick((e as CustomEvent<string>).detail));

  toggle.addEventListener('click', () => {
    if (!player) return;
    if (paused) player.resume();
    else player.pause();
    setPaused(!paused);
  });
  $('.pl-prev').addEventListener('click', () => step(-1));
  $('.pl-next').addEventListener('click', () => step(1));
  $('.pl-close').addEventListener('click', () => {
    pick('');
    if (list && !list.hidden) $<HTMLButtonElement>('.pl-pick').click(); // its list goes with it
  });
  mute.addEventListener('click', () => {
    muted = !muted;
    player?.volume(level());
    showVolume();
  });
  slider.addEventListener('input', () => {
    vol = Number(slider.value) / 100;
    muted = false;
    player?.volume(level());
    showVolume();
    try {
      localStorage.setItem('myc-volume', String(vol));
    } catch {}
  });
}
