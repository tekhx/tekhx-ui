/* The kit's sound engine. Every sound is SYNTHESISED with the Web Audio API from
 * a tiny recipe, so the kit ships no audio files and no library; a pack is a
 * plain object, and a buyer can swap a whole pack, one sound, or point a sound
 * at their own audio file.
 *
 * Silent until something turns it on (`AliveProvider` does), and silent until
 * the visitor's first press or key: browsers hold audio until a gesture, so a
 * hover before that is skipped rather than queued. */

/** The sounds the components and icons ask for. */
export type SoundName =
  // controls
  | "hover" | "press" | "toggleOn" | "toggleOff" | "check" | "uncheck" | "select" | "tab" | "type" | "tick"
  // surfaces
  | "open" | "close" | "slide"
  // outcomes
  | "success" | "error" | "warning" | "notify" | "delete" | "copy" | "drop"
  // icon characters
  | "pop" | "whir" | "ding" | "coin" | "swoosh" | "scribble" | "thud" | "chirp" | "blip" | "click" | "shutter" | "crumple";

export const SOUND_NAMES: SoundName[] = [
  "hover", "press", "toggleOn", "toggleOff", "check", "uncheck", "select", "tab", "type", "tick",
  "open", "close", "slide", "success", "error", "warning", "notify", "delete", "copy", "drop",
  "pop", "whir", "ding", "coin", "swoosh", "scribble", "thud", "chirp", "blip", "click", "shutter", "crumple",
];

/** One voice of a sound: a tone or a burst of noise, with a quick attack and a decay. */
export type SoundVoice = {
  /** "noise" is white noise, best through a `filter`. Default "sine". */
  wave?: OscillatorType | "noise";
  /** Start pitch in Hz (ignored for noise). */
  freq?: number;
  /** Glide to this pitch over the voice. */
  to?: number;
  /** Seconds from the sound's start. */
  at?: number;
  /** Seconds until silent. */
  dur: number;
  /** Peak level, 0–1. Default 0.2. */
  gain?: number;
  /** Seconds to reach the peak. Default 0.004. */
  attack?: number;
  filter?: { type: BiquadFilterType; freq: number; to?: number; q?: number };
};

/** A recipe (voices played together), or your own file. */
export type SoundRecipe = SoundVoice[] | { url: string; gain?: number };

export type SoundPack = {
  name: string;
  /** Level of the whole pack, 0–1. Default 1. */
  gain?: number;
  sounds: Partial<Record<SoundName, SoundRecipe>>;
};

/* ── Packs ───────────────────────────────────────────────────────────────── */

const C6 = 1046.5, E6 = 1318.5, G6 = 1568, C7 = 2093;

/** "soft": warm, rounded, quiet. The default: an office can leave it on. */
export const softPack: SoundPack = {
  name: "soft",
  sounds: {
    hover: [{ freq: 1800, to: 1900, dur: 0.035, gain: 0.035 }],
    press: [{ wave: "triangle", freq: 480, to: 330, dur: 0.07, gain: 0.2 }, { wave: "noise", dur: 0.012, gain: 0.05, filter: { type: "bandpass", freq: 2400, q: 1.2 } }],
    toggleOn: [{ freq: 660, dur: 0.07, gain: 0.14 }, { freq: 990, at: 0.05, dur: 0.1, gain: 0.14 }],
    toggleOff: [{ freq: 990, dur: 0.07, gain: 0.12 }, { freq: 660, at: 0.05, dur: 0.1, gain: 0.12 }],
    check: [{ wave: "triangle", freq: 880, to: 1320, dur: 0.08, gain: 0.15 }],
    uncheck: [{ wave: "triangle", freq: 1100, to: 760, dur: 0.07, gain: 0.12 }],
    select: [{ freq: 1050, to: 1250, dur: 0.06, gain: 0.12 }],
    tab: [{ wave: "triangle", freq: 720, to: 820, dur: 0.06, gain: 0.13 }],
    type: [{ wave: "noise", dur: 0.018, gain: 0.05, filter: { type: "bandpass", freq: 1900, q: 2 } }],
    tick: [{ freq: 2600, dur: 0.018, gain: 0.06 }],
    open: [{ freq: 420, to: 820, dur: 0.14, gain: 0.1 }, { freq: 840, to: 1240, at: 0.03, dur: 0.14, gain: 0.05 }],
    close: [{ freq: 820, to: 420, dur: 0.12, gain: 0.09 }],
    slide: [{ wave: "noise", dur: 0.22, gain: 0.07, filter: { type: "bandpass", freq: 500, to: 2200, q: 0.9 } }],
    success: [{ wave: "triangle", freq: C6, dur: 0.14, gain: 0.13 }, { wave: "triangle", freq: E6, at: 0.07, dur: 0.14, gain: 0.13 }, { wave: "triangle", freq: G6, at: 0.14, dur: 0.3, gain: 0.13 }],
    error: [{ wave: "square", freq: 240, dur: 0.12, gain: 0.07, filter: { type: "lowpass", freq: 1200 } }, { wave: "square", freq: 185, at: 0.11, dur: 0.18, gain: 0.07, filter: { type: "lowpass", freq: 1000 } }],
    warning: [{ wave: "triangle", freq: 587, dur: 0.1, gain: 0.14 }, { wave: "triangle", freq: 587, at: 0.13, dur: 0.12, gain: 0.12 }],
    notify: [{ freq: 1175, dur: 0.3, gain: 0.12 }, { freq: G6, at: 0.09, dur: 0.45, gain: 0.11 }],
    delete: [{ wave: "noise", dur: 0.2, gain: 0.1, filter: { type: "lowpass", freq: 3200, to: 260 } }, { freq: 320, to: 110, dur: 0.18, gain: 0.14 }],
    copy: [{ freq: 1400, dur: 0.04, gain: 0.09 }, { freq: 1900, at: 0.05, dur: 0.06, gain: 0.09 }],
    drop: [{ freq: 640, to: 210, dur: 0.12, gain: 0.15 }],
    pop: [{ freq: 280, to: 920, dur: 0.06, gain: 0.16 }],
    whir: [{ wave: "noise", dur: 0.26, gain: 0.05, filter: { type: "bandpass", freq: 300, to: 1600, q: 3 } }, { wave: "triangle", freq: 180, to: 420, dur: 0.24, gain: 0.05 }],
    ding: [{ freq: 1760, dur: 0.55, gain: 0.09 }, { freq: 3520, dur: 0.25, gain: 0.025 }],
    coin: [{ wave: "square", freq: 988, dur: 0.06, gain: 0.05, filter: { type: "lowpass", freq: 3000 } }, { wave: "square", freq: E6, at: 0.06, dur: 0.26, gain: 0.05, filter: { type: "lowpass", freq: 3200 } }],
    swoosh: [{ wave: "noise", dur: 0.2, gain: 0.07, filter: { type: "bandpass", freq: 700, to: 3400, q: 1.1 } }],
    scribble: [{ wave: "noise", dur: 0.05, gain: 0.05, filter: { type: "bandpass", freq: 3200, q: 4 } }, { wave: "noise", at: 0.07, dur: 0.05, gain: 0.04, filter: { type: "bandpass", freq: 2600, q: 4 } }, { wave: "noise", at: 0.14, dur: 0.06, gain: 0.04, filter: { type: "bandpass", freq: 3600, q: 4 } }],
    thud: [{ freq: 140, to: 60, dur: 0.14, gain: 0.25 }],
    chirp: [{ freq: 2000, to: 3000, dur: 0.05, gain: 0.06 }, { freq: 2300, to: 3400, at: 0.07, dur: 0.05, gain: 0.05 }],
    blip: [{ freq: 1250, dur: 0.035, gain: 0.08 }],
    click: [{ wave: "noise", dur: 0.012, gain: 0.12, filter: { type: "highpass", freq: 2500 } }, { freq: 2200, dur: 0.015, gain: 0.05 }],
    shutter: [{ wave: "noise", dur: 0.03, gain: 0.12, filter: { type: "highpass", freq: 1800 } }, { wave: "noise", at: 0.07, dur: 0.04, gain: 0.1, filter: { type: "highpass", freq: 1400 } }],
    crumple: [{ wave: "noise", dur: 0.06, gain: 0.07, filter: { type: "bandpass", freq: 1800, q: 1.5 } }, { wave: "noise", at: 0.06, dur: 0.07, gain: 0.06, filter: { type: "bandpass", freq: 1200, q: 1.5 } }, { wave: "noise", at: 0.13, dur: 0.09, gain: 0.05, filter: { type: "bandpass", freq: 900, q: 1.5 } }],
  },
};

/** Re-voice a pack: one wave for every tone, pitch and length scaled. */
function revoice(base: SoundPack, name: string, o: { wave?: OscillatorType; pitch?: number; decay?: number; gain?: number; keep?: SoundName[] }, own: SoundPack["sounds"] = {}): SoundPack {
  const sounds: SoundPack["sounds"] = {};
  for (const [k, r] of Object.entries(base.sounds) as [SoundName, SoundRecipe][]) {
    if (!Array.isArray(r) || o.keep?.includes(k)) { sounds[k] = r; continue; }
    sounds[k] = r.map((v) => v.wave === "noise" ? { ...v, dur: v.dur * (o.decay ?? 1) } : {
      ...v,
      wave: o.wave ?? v.wave,
      freq: v.freq != null ? v.freq * (o.pitch ?? 1) : v.freq,
      to: v.to != null ? v.to * (o.pitch ?? 1) : v.to,
      dur: v.dur * (o.decay ?? 1),
    });
  }
  return { name, gain: o.gain, sounds: { ...sounds, ...own } };
}

/** "glass": bright, crystalline pings with a longer ring. */
export const glassPack: SoundPack = revoice(softPack, "glass", { wave: "sine", pitch: 1.5, decay: 1.6, gain: 0.85 }, {
  press: [{ freq: 1320, dur: 0.12, gain: 0.12 }, { freq: 2640, dur: 0.08, gain: 0.04 }],
  hover: [{ freq: 3100, dur: 0.05, gain: 0.025 }],
  success: [{ freq: E6, dur: 0.3, gain: 0.1 }, { freq: G6, at: 0.08, dur: 0.3, gain: 0.1 }, { freq: C7, at: 0.16, dur: 0.6, gain: 0.1 }, { freq: C7 * 2, at: 0.16, dur: 0.3, gain: 0.025 }],
  ding: [{ freq: 2637, dur: 0.9, gain: 0.08 }, { freq: 5274, dur: 0.4, gain: 0.02 }],
});

/** "mech": a mechanical keyboard — dry clicks and clacks. */
export const mechPack: SoundPack = revoice(softPack, "mech", { wave: "triangle", pitch: 0.8, decay: 0.8 }, {
  hover: [{ wave: "noise", dur: 0.008, gain: 0.03, filter: { type: "highpass", freq: 5000 } }],
  press: [{ wave: "noise", dur: 0.02, gain: 0.2, filter: { type: "bandpass", freq: 3000, q: 1.4 } }, { wave: "triangle", freq: 190, to: 120, dur: 0.05, gain: 0.18 }, { wave: "noise", at: 0.045, dur: 0.015, gain: 0.08, filter: { type: "bandpass", freq: 2200, q: 1.4 } }],
  type: [{ wave: "noise", dur: 0.016, gain: 0.14, filter: { type: "bandpass", freq: 2800, q: 1.6 } }, { wave: "triangle", freq: 220, dur: 0.03, gain: 0.08 }],
  toggleOn: [{ wave: "noise", dur: 0.02, gain: 0.16, filter: { type: "bandpass", freq: 3600, q: 2 } }, { wave: "triangle", freq: 260, at: 0.01, dur: 0.05, gain: 0.14 }],
  toggleOff: [{ wave: "noise", dur: 0.02, gain: 0.14, filter: { type: "bandpass", freq: 2400, q: 2 } }, { wave: "triangle", freq: 180, at: 0.01, dur: 0.05, gain: 0.14 }],
  check: [{ wave: "noise", dur: 0.015, gain: 0.16, filter: { type: "bandpass", freq: 3400, q: 2 } }],
  uncheck: [{ wave: "noise", dur: 0.015, gain: 0.13, filter: { type: "bandpass", freq: 2400, q: 2 } }],
  tick: [{ wave: "noise", dur: 0.01, gain: 0.12, filter: { type: "highpass", freq: 3500 } }],
});

/** "arcade": square-wave bleeps from an 8-bit console. */
export const arcadePack: SoundPack = revoice(softPack, "arcade", { wave: "square", decay: 0.9, gain: 0.55, keep: ["slide", "swoosh", "scribble", "crumple", "shutter"] }, {
  hover: [{ wave: "square", freq: 1760, dur: 0.02, gain: 0.03 }],
  press: [{ wave: "square", freq: 523, to: 784, dur: 0.06, gain: 0.12 }],
  success: [{ wave: "square", freq: 784, dur: 0.08, gain: 0.1 }, { wave: "square", freq: 1047, at: 0.08, dur: 0.08, gain: 0.1 }, { wave: "square", freq: 1568, at: 0.16, dur: 0.2, gain: 0.1 }],
  error: [{ wave: "sawtooth", freq: 160, to: 90, dur: 0.3, gain: 0.1 }],
  pop: [{ wave: "square", freq: 400, to: 1600, dur: 0.07, gain: 0.08 }],
});

export const SOUND_PACKS: Record<string, SoundPack> = { soft: softPack, glass: glassPack, mech: mechPack, arcade: arcadePack };

/** Start a pack of your own from one of ours: `definePack("brand", softPack, { press: [...], success: { url: "/sfx/ok.mp3" } })`. */
export function definePack(name: string, base: SoundPack, sounds: SoundPack["sounds"], gain?: number): SoundPack {
  return { name, gain: gain ?? base.gain, sounds: { ...base.sounds, ...sounds } };
}

/* ── Engine ──────────────────────────────────────────────────────────────── */

type Engine = { pack: SoundPack; volume: number; enabled: boolean };
/** How much louder than the written recipes everything plays. */
const BOOST = 2.6;
const engine: Engine = { pack: softPack, volume: 0.85, enabled: false };
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const files = new Map<string, Promise<AudioBuffer | null>>();
const lastAt = new Map<string, number>();
let voices = 0;
let unlocked = false;

const hasAudio = () => typeof window !== "undefined" && typeof (window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) === "function";

function audio(): AudioContext | null {
  if (!hasAudio()) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = engine.volume;
    /* The recipes are written quiet; this stage makes them clearly heard, and a
       limiter after it keeps a chord of voices from clipping. */
    const boost = ctx.createGain();
    boost.gain.value = BOOST;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 6;
    limit.ratio.value = 12;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    master.connect(boost).connect(limit).connect(ctx.destination);
  }
  return ctx;
}

/** Browsers hold audio until a gesture: the first press or key wakes it. */
function armUnlock() {
  if (unlocked || typeof window === "undefined") return;
  const wake = () => {
    unlocked = true;
    const a = audio();
    if (a && a.state === "suspended") void a.resume();
    window.removeEventListener("pointerdown", wake, true);
    window.removeEventListener("keydown", wake, true);
  };
  window.addEventListener("pointerdown", wake, true);
  window.addEventListener("keydown", wake, true);
}

function noiseBuffer(a: AudioContext) {
  if (noise) return noise;
  noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.5), a.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

function voice(a: AudioContext, out: AudioNode, v: SoundVoice, t0: number, pitch: number) {
  const start = t0 + (v.at ?? 0);
  const end = start + v.dur;
  const g = a.createGain();
  const peak = Math.max(0.0002, v.gain ?? 0.2);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + Math.min(v.attack ?? 0.004, v.dur / 2));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  let src: AudioScheduledSourceNode;
  if (v.wave === "noise") {
    const n = a.createBufferSource();
    n.buffer = noiseBuffer(a);
    src = n;
  } else {
    const o = a.createOscillator();
    o.type = v.wave ?? "sine";
    const f = (v.freq ?? 440) * pitch;
    o.frequency.setValueAtTime(f, start);
    if (v.to) o.frequency.exponentialRampToValueAtTime(v.to * pitch, end);
    src = o;
  }
  let node: AudioNode = src;
  if (v.filter) {
    const bq = a.createBiquadFilter();
    bq.type = v.filter.type;
    bq.frequency.setValueAtTime(v.filter.freq, start);
    if (v.filter.to) bq.frequency.exponentialRampToValueAtTime(v.filter.to, end);
    if (v.filter.q != null) bq.Q.value = v.filter.q;
    node.connect(bq);
    node = bq;
  }
  node.connect(g).connect(out);
  voices++;
  src.onended = () => { voices--; g.disconnect(); };
  src.start(start);
  src.stop(end + 0.02);
}

function loadFile(a: AudioContext, url: string) {
  let p = files.get(url);
  if (!p) {
    p = fetch(url).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).catch(() => null);
    files.set(url, p);
  }
  return p;
}

export type PlayOptions = {
  /** 0–1, on top of the master volume. Default 1. */
  volume?: number;
  /** Shift the pitch: 1.2 is higher. Default 1, with a hair of random so repeats feel alive. */
  pitch?: number;
  /** Play from this pack instead of the current one (a scoped AliveProvider uses its own). */
  pack?: SoundPack;
  /** Play even though the page-wide sound is off (a scoped provider decides for itself). */
  force?: boolean;
};

/** Play a sound from the current pack. Does nothing while sound is off, before the first gesture, or when the pack has no such sound. */
export function playSound(name: SoundName, options: PlayOptions = {}) {
  if (!engine.enabled && !options.force) return;
  const pack = options.pack ?? engine.pack;
  const recipe = pack.sounds[name];
  if (!recipe) return;
  const a = audio();
  if (!a || !master) return;
  if (a.state === "suspended") { if (unlocked) void a.resume(); else { armUnlock(); return; } }
  // the same sound twice within 45ms is one sound (a hover sweep across a toolbar)
  const now = a.currentTime;
  if (now - (lastAt.get(name) ?? -1) < 0.045 || voices > 24) return;
  lastAt.set(name, now);
  const level = (options.volume ?? 1) * (pack.gain ?? 1);
  const out = a.createGain();
  out.gain.value = level;
  out.connect(master);
  setTimeout(() => out.disconnect(), 2000);
  if (Array.isArray(recipe)) {
    const pitch = (options.pitch ?? 1) * (1 + (Math.random() - 0.5) * 0.04);
    for (const v of recipe) voice(a, out, v, now + 0.005, pitch);
  } else {
    out.gain.value = level * (recipe.gain ?? 1);
    void loadFile(a, recipe.url).then((buf) => {
      if (!buf) return;
      const s = a.createBufferSource();
      s.buffer = buf;
      if (options.pitch) s.playbackRate.value = options.pitch;
      s.connect(out);
      s.start();
    });
  }
}

export type SoundSettings = {
  /** Sound on or off. */
  enabled?: boolean;
  /** A pack, or the name of a built-in one ("soft", "glass", "mech", "arcade"). */
  pack?: SoundPack | string;
  /** Master volume, 0–1. */
  volume?: number;
};

/** Turn sound on or off, pick the pack, set the volume. `AliveProvider` calls this for you. */
export function configureSound(s: SoundSettings) {
  if (s.pack !== undefined) engine.pack = typeof s.pack === "string" ? SOUND_PACKS[s.pack] ?? softPack : s.pack;
  if (s.volume !== undefined) {
    engine.volume = Math.min(1, Math.max(0, s.volume));
    if (master && ctx) master.gain.setTargetAtTime(engine.volume, ctx.currentTime, 0.02);
  }
  if (s.enabled !== undefined) engine.enabled = s.enabled;
  if (engine.enabled) armUnlock();
}

export const soundSettings = (): Readonly<Engine> => engine;
