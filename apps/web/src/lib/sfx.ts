/**
 * PIKU Studio Real-World Foley & Biome Ambient Audio Engine
 * 100% real-world recorded CC0 & Wikimedia Commons foley and field ambience (.m4a AAC).
 * Features:
 *  - Zero synthetic oscillator chimes or generic beeps
 *  - Round-robin sample pools with organic pitch & gain micro-variation
 *  - Surface-aware companion footsteps (wood, grass, sand, stone, carpet)
 *  - Smooth 1.2s equal-power crossfading biome & weather ambient soundscapes
 *  - Separate persisted SFX and Ambience toggles & volume sliders
 *  - Automatic WebAudio unlock on first pointer/keyboard interaction
 */

export type FootstepSurface = 'wood' | 'grass' | 'sand' | 'stone' | 'carpet';

const SFX_ENABLED_KEY = 'piku_sfx_enabled_v1';
const SFX_VOL_KEY = 'piku_sfx_vol_v2';
const AMB_ENABLED_KEY = 'piku_amb_enabled_v2';
const AMB_VOL_KEY = 'piku_amb_vol_v3';

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'true';
  } catch {
    return fallback;
  }
}

function readNum(key: string, fallback: number): number {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  } catch {
    return fallback;
  }
}

let sfxEnabled = readBool(SFX_ENABLED_KEY, true);
let sfxVolume = readNum(SFX_VOL_KEY, 0.82);
let ambienceEnabled = readBool(AMB_ENABLED_KEY, true);
let ambienceVolume = readNum(AMB_VOL_KEY, 0.22);

let audioCtx: AudioContext | null = null;
let masterComp: DynamicsCompressorNode | null = null;
let sfxBus: GainNode | null = null;
let ambBus: GainNode | null = null;
let unlockBound = false;

const bufferCache = new Map<string, AudioBuffer>();
const inflightLoads = new Map<string, Promise<AudioBuffer | null>>();
const lastPoolIdx = new Map<string, number>();
const lastPlayAt = new Map<string, number>();

interface ActiveLoop {
  url: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
  baseGain: number;
}

let currentBiomeLoop: ActiveLoop | null = null;
let currentWeatherLoop: ActiveLoop | null = null;
let desiredEnv: { destId: string; weatherMode: string } = { destId: 'home', weatherMode: 'biome' };
let envRequestSerial = 0;

function ensureAudioGraph(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
    masterComp = audioCtx.createDynamicsCompressor();
    masterComp.threshold.value = -10;
    masterComp.knee.value = 18;
    masterComp.ratio.value = 3.2;
    masterComp.attack.value = 0.004;
    masterComp.release.value = 0.16;

    sfxBus = audioCtx.createGain();
    sfxBus.gain.value = sfxEnabled ? sfxVolume : 0;
    sfxBus.connect(masterComp);

    ambBus = audioCtx.createGain();
    ambBus.gain.value = ambienceEnabled ? ambienceVolume : 0;
    // Warm gentle low-pass shelf so background ambience sits softly behind foreground foley
    const ambFilter = audioCtx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 4800;
    ambFilter.Q.value = 0.5;
    ambBus.connect(ambFilter);
    ambFilter.connect(masterComp);

    masterComp.connect(audioCtx.destination);
  }
  if (!unlockBound) {
    unlockBound = true;
    const unlock = () => {
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx
          .resume()
          .then(() => {
            void syncAmbienceNow();
          })
          .catch(() => {});
      } else {
        void syncAmbienceNow();
      }
      // Pre-warm the core tactile foley clips silently right after first gesture
      void preloadCoreBuffers();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

async function loadBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(url);
  if (cached) return cached;
  const inflight = inflightLoads.get(url);
  if (inflight) return inflight;

  const ctx = ensureAudioGraph();
  if (!ctx) return null;

  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      bufferCache.set(url, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      inflightLoads.delete(url);
    }
  })();

  inflightLoads.set(url, promise);
  return promise;
}

let preloaded = false;
async function preloadCoreBuffers(): Promise<void> {
  if (preloaded) return;
  preloaded = true;
  const core = [
    '/audio/sfx/ui_tap_01.m4a',
    '/audio/sfx/ui_tap_02.m4a',
    '/audio/sfx/diary_flip_01.m4a',
    '/audio/sfx/diary_flip_02.m4a',
    '/audio/sfx/step_wood_01.m4a',
    '/audio/sfx/step_wood_02.m4a',
    '/audio/sfx/step_grass_01.m4a',
    '/audio/sfx/step_grass_02.m4a',
    '/audio/sfx/coins_01.m4a',
    '/audio/sfx/cloth_01.m4a',
    '/audio/sfx/camera_shutter.m4a',
  ];
  await Promise.all(core.map((u) => loadBuffer(u)));
}

interface PlayOpts {
  gain?: number;
  rate?: number;
  rateJitter?: number;
  gainJitter?: number;
  minGapMs?: number;
  delaySec?: number;
  lowpassFreq?: number;
  fadeInSec?: number;
  key?: string;
}

function playSamplePool(urls: readonly string[], opts: PlayOpts = {}): void {
  if (!sfxEnabled || urls.length === 0) return;
  const ctx = ensureAudioGraph();
  if (!ctx || !sfxBus) return;

  const poolKey = opts.key ?? urls[0];
  const nowMs = performance.now();
  const minGap = opts.minGapMs ?? 0;
  if (minGap > 0) {
    const prev = lastPlayAt.get(poolKey) ?? 0;
    if (nowMs - prev < minGap) return;
    lastPlayAt.set(poolKey, nowMs);
  }

  // Round-robin avoiding immediate repeat
  let idx = Math.floor(Math.random() * urls.length);
  if (urls.length > 1) {
    const prevIdx = lastPoolIdx.get(poolKey);
    if (prevIdx === idx) {
      idx = (idx + 1 + Math.floor(Math.random() * (urls.length - 1))) % urls.length;
    }
  }
  lastPoolIdx.set(poolKey, idx);
  const chosenUrl = urls[idx];

  const trigger = (buf: AudioBuffer) => {
    if (!sfxEnabled || !audioCtx || !sfxBus) return;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;

    const baseRate = opts.rate ?? 1.0;
    const jitter = opts.rateJitter ?? 0.04;
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, baseRate + (Math.random() * 2 - 1) * jitter));

    const gNode = audioCtx.createGain();
    const baseGain = opts.gain ?? 0.65;
    const gJitter = opts.gainJitter ?? 0.08;
    const finalGain = Math.max(0.01, baseGain * (1 + (Math.random() * 2 - 1) * gJitter));
    const startAt = audioCtx.currentTime + (opts.delaySec ?? 0);

    if (opts.fadeInSec && opts.fadeInSec > 0) {
      gNode.gain.setValueAtTime(0.001, startAt);
      gNode.gain.linearRampToValueAtTime(finalGain, startAt + opts.fadeInSec);
      const dur = buf.duration / src.playbackRate.value;
      const tailStart = Math.max(startAt + opts.fadeInSec, startAt + dur - 0.045);
      gNode.gain.setValueAtTime(finalGain, tailStart);
      gNode.gain.linearRampToValueAtTime(0.0005, startAt + dur);
    } else {
      gNode.gain.value = finalGain;
    }

    if (opts.lowpassFreq && opts.lowpassFreq > 0) {
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = opts.lowpassFreq;
      lp.Q.value = 0.7;
      src.connect(lp);
      lp.connect(gNode);
    } else {
      src.connect(gNode);
    }
    gNode.connect(sfxBus);
    src.start(startAt);
  };

  const cached = bufferCache.get(chosenUrl);
  if (cached) {
    trigger(cached);
  } else {
    void loadBuffer(chosenUrl).then((buf) => {
      if (buf) trigger(buf);
    });
  }
}

// ==================== SAMPLE POOLS ====================
const POOLS = {
  uiTap: ['/audio/sfx/ui_tap_01.m4a', '/audio/sfx/ui_tap_02.m4a'],
  diaryOpen: ['/audio/sfx/diary_open.m4a'],
  diaryClose: ['/audio/sfx/diary_close.m4a'],
  diaryFlip: ['/audio/sfx/diary_flip_01.m4a', '/audio/sfx/diary_flip_02.m4a', '/audio/sfx/diary_flip_03.m4a'],
  stepWood: ['/audio/sfx/step_wood_01.m4a', '/audio/sfx/step_wood_02.m4a', '/audio/sfx/step_wood_03.m4a', '/audio/sfx/step_wood_04.m4a'],
  stepGrass: ['/audio/sfx/step_grass_01.m4a', '/audio/sfx/step_grass_02.m4a', '/audio/sfx/step_grass_03.m4a', '/audio/sfx/step_grass_04.m4a'],
  stepSand: ['/audio/sfx/step_sand_01.m4a', '/audio/sfx/step_sand_02.m4a', '/audio/sfx/step_sand_03.m4a', '/audio/sfx/step_sand_04.m4a'],
  stepStone: ['/audio/sfx/step_stone_01.m4a', '/audio/sfx/step_stone_02.m4a', '/audio/sfx/step_stone_03.m4a', '/audio/sfx/step_stone_04.m4a'],
  stepCarpet: ['/audio/sfx/step_carpet_01.m4a', '/audio/sfx/step_carpet_02.m4a', '/audio/sfx/step_carpet_03.m4a'],
  cloth: ['/audio/sfx/cloth_01.m4a', '/audio/sfx/cloth_02.m4a', '/audio/sfx/cloth_03.m4a'],
  bagLeather: ['/audio/sfx/bag_leather.m4a'],
  coins: ['/audio/sfx/coins_01.m4a', '/audio/sfx/coins_02.m4a'],
  coinsBag: ['/audio/sfx/coins_bag.m4a'],
  treasureSpark: ['/audio/sfx/treasure_spark.m4a'],
  camera: ['/audio/sfx/camera_shutter.m4a', '/audio/sfx/camera_slr.m4a'],
  doorKnock: ['/audio/sfx/door_knock.m4a'],
  doorOpen: ['/audio/sfx/door_open.m4a'],
  coffeePour: ['/audio/sfx/coffee_pour.m4a'],
  waterSplash: ['/audio/sfx/water_splash.m4a'],
  campfireBurst: ['/audio/sfx/campfire_burst.m4a'],
  balloonBurner: ['/audio/sfx/balloon_burner.m4a'],
  clockTick: ['/audio/sfx/clock_tick.m4a'],
  ballToss: ['/audio/sfx/ball_toss.m4a'],
  ballBounce: ['/audio/sfx/ball_bounce_01.m4a', '/audio/sfx/ball_bounce_02.m4a'],
  woodDrum: ['/audio/sfx/wood_drum_01.m4a', '/audio/sfx/wood_drum_02.m4a'],
  bubblePop: ['/audio/sfx/bubble_pop.m4a'],
  dig: ['/audio/sfx/dig_01.m4a', '/audio/sfx/dig_02.m4a'],
  lampOn: ['/audio/sfx/lamp_on.m4a'],
  lampOff: ['/audio/sfx/lamp_off.m4a'],
  eggCrack: ['/audio/sfx/egg_crack.m4a'],
  eatCrunch: [
    '/audio/sfx/eat_crunch_01.m4a',
    '/audio/sfx/eat_crunch_02.m4a',
  ],
  petWarm: ['/audio/sfx/pet_warm.m4a'],
  lullaby: ['/audio/sfx/lullaby_chime.m4a'],
} as const;

// ==================== BIOME & WEATHER AMBIENCE ENGINE ====================
function getBiomeAmbienceTrack(destId: string): { url: string; gain: number } {
  switch (destId) {
    case 'home':
      return { url: '/audio/ambience/amb_home.m4a', gain: 0.20 };
    case 'park':
      return { url: '/audio/ambience/amb_park.m4a', gain: 0.30 };
    case 'forest':
      return { url: '/audio/ambience/amb_forest.m4a', gain: 0.32 };
    case 'beach':
      return { url: '/audio/ambience/amb_beach.m4a', gain: 0.30 };
    case 'cafe':
      return { url: '/audio/ambience/amb_cafe.m4a', gain: 0.24 };
    case 'marketplace':
      return { url: '/audio/ambience/amb_market.m4a', gain: 0.20 };
    case 'city':
      return { url: '/audio/ambience/amb_plaza.m4a', gain: 0.26 };
    case 'arcade':
      return { url: '/audio/ambience/amb_cafe.m4a', gain: 0.16 };
    case 'hotsprings':
      return { url: '/audio/ambience/amb_forest.m4a', gain: 0.24 };
    case 'crystal_cave':
      return { url: '/audio/ambience/amb_plaza.m4a', gain: 0.18 };
    case 'floating_ruins':
      return { url: '/audio/ambience/amb_park.m4a', gain: 0.22 };
    case 'bakery_interior':
      return { url: '/audio/ambience/amb_cafe.m4a', gain: 0.24 };
    case 'observatory':
      return { url: '/audio/ambience/amb_home.m4a', gain: 0.22 };
    default:
      return { url: '/audio/ambience/amb_park.m4a', gain: 0.28 };
  }
}

function getWeatherAmbienceTrack(destId: string, weatherMode: string): { url: string; gain: number } | null {
  // Indoors stays cozy and dry!
  if (destId === 'home') return null;
  if (weatherMode === 'rain') {
    return { url: '/audio/ambience/amb_rain.m4a', gain: 0.28 };
  }
  return null;
}

function fadeOutAndStop(loop: ActiveLoop | null, fadeSec = 1.0): void {
  if (!loop || !audioCtx) return;
  const now = audioCtx.currentTime;
  try {
    loop.gain.gain.cancelScheduledValues(now);
    loop.gain.gain.setValueAtTime(Math.max(0.0001, loop.gain.gain.value), now);
    loop.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    window.setTimeout(() => {
      try {
        loop.source.stop();
        loop.source.disconnect();
        loop.gain.disconnect();
      } catch {
        // already stopped
      }
    }, Math.ceil((fadeSec + 0.12) * 1000));
  } catch {
    // ignore
  }
}

async function crossfadeLayer(
  slot: 'biome' | 'weather',
  spec: { url: string; gain: number } | null,
  serial: number,
): Promise<void> {
  const existing = slot === 'biome' ? currentBiomeLoop : currentWeatherLoop;

  if (!ambienceEnabled || !spec) {
    if (existing) {
      fadeOutAndStop(existing, 0.9);
      if (slot === 'biome') currentBiomeLoop = null;
      else currentWeatherLoop = null;
    }
    return;
  }

  if (existing && existing.url === spec.url) {
    if (audioCtx && Math.abs(existing.baseGain - spec.gain) > 0.02) {
      const now = audioCtx.currentTime;
      existing.baseGain = spec.gain;
      existing.gain.gain.cancelScheduledValues(now);
      existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
      existing.gain.gain.linearRampToValueAtTime(spec.gain, now + 0.8);
    }
    return;
  }

  const ctx = ensureAudioGraph();
  if (!ctx || !ambBus || ctx.state === 'suspended') return;

  const buf = await loadBuffer(spec.url);
  if (!buf || serial !== envRequestSerial || !ambienceEnabled || !audioCtx || !ambBus) return;

  // Fade out previous track in this slot
  const prev = slot === 'biome' ? currentBiomeLoop : currentWeatherLoop;
  if (prev) fadeOutAndStop(prev, 1.15);

  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const gNode = audioCtx.createGain();
  const now = audioCtx.currentTime;
  gNode.gain.setValueAtTime(0.0001, now);
  gNode.gain.linearRampToValueAtTime(spec.gain, now + 1.25);

  src.connect(gNode);
  gNode.connect(ambBus);
  src.start(now, Math.random() * Math.max(0.5, buf.duration * 0.4));

  const nextLoop: ActiveLoop = { url: spec.url, source: src, gain: gNode, baseGain: spec.gain };
  if (slot === 'biome') currentBiomeLoop = nextLoop;
  else currentWeatherLoop = nextLoop;
}

async function syncAmbienceNow(): Promise<void> {
  const serial = ++envRequestSerial;
  const biomeSpec = getBiomeAmbienceTrack(desiredEnv.destId);
  const weatherSpec = getWeatherAmbienceTrack(desiredEnv.destId, desiredEnv.weatherMode);
  await Promise.all([
    crossfadeLayer('biome', biomeSpec, serial),
    crossfadeLayer('weather', weatherSpec, serial),
  ]);
}

// ==================== PUBLIC PREFERENCE CONTROLS ====================
export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  try {
    localStorage.setItem(SFX_ENABLED_KEY, String(enabled));
  } catch {
    // ignore
  }
  if (sfxBus && audioCtx) {
    sfxBus.gain.setTargetAtTime(enabled ? sfxVolume : 0, audioCtx.currentTime, 0.03);
  }
}

export function getSfxVolume(): number {
  return sfxVolume;
}

export function setSfxVolume(vol: number): void {
  sfxVolume = Math.max(0, Math.min(1, vol));
  try {
    localStorage.setItem(SFX_VOL_KEY, String(sfxVolume));
  } catch {
    // ignore
  }
  if (sfxBus && audioCtx && sfxEnabled) {
    sfxBus.gain.setTargetAtTime(sfxVolume, audioCtx.currentTime, 0.03);
  }
}

export function isAmbienceEnabled(): boolean {
  return ambienceEnabled;
}

export function setAmbienceEnabled(enabled: boolean): void {
  ambienceEnabled = enabled;
  try {
    localStorage.setItem(AMB_ENABLED_KEY, String(enabled));
  } catch {
    // ignore
  }
  if (ambBus && audioCtx) {
    ambBus.gain.setTargetAtTime(enabled ? ambienceVolume : 0, audioCtx.currentTime, 0.08);
  }
  void syncAmbienceNow();
}

export function getAmbienceVolume(): number {
  return ambienceVolume;
}

export function setAmbienceVolume(vol: number): void {
  ambienceVolume = Math.max(0, Math.min(1, vol));
  try {
    localStorage.setItem(AMB_VOL_KEY, String(ambienceVolume));
  } catch {
    // ignore
  }
  if (ambBus && audioCtx && ambienceEnabled) {
    ambBus.gain.setTargetAtTime(ambienceVolume, audioCtx.currentTime, 0.05);
  }
}

export function setAudioEnvironment(destId: string, weatherMode = 'biome'): void {
  if (desiredEnv.destId === destId && desiredEnv.weatherMode === weatherMode && currentBiomeLoop) {
    return;
  }
  desiredEnv = { destId, weatherMode };
  if (audioCtx && audioCtx.state === 'running') {
    void syncAmbienceNow();
  }
}

export function getSurfaceForDestination(destId: string, onBridge = false, onRug = false): FootstepSurface {
  if (onBridge) return 'wood';
  if (destId === 'home') return onRug ? 'carpet' : 'wood';
  if (destId === 'beach' || destId === 'hotsprings') return 'sand';
  if (destId === 'park' || destId === 'forest') return 'grass';
  return 'stone';
}

// ==================== REAL-WORLD FOLEY SFX API ====================
export const pikuSfx = {
  /** Subtle tactile mechanical/wood UI tap (never a harsh synth beep) */
  tap() {
    playSamplePool(POOLS.uiTap, { gain: 0.42, rateJitter: 0.05, minGapMs: 35, key: 'uiTap' });
  },

  /** Real leather hardcover diary cover opening */
  bookOpen() {
    playSamplePool(POOLS.diaryOpen, { gain: 0.68, rateJitter: 0.03, key: 'bookOpen' });
  },

  /** Real leather hardcover diary cover closing */
  bookClose() {
    playSamplePool(POOLS.diaryClose, { gain: 0.66, rateJitter: 0.03, key: 'bookClose' });
  },

  /** Real crisp parchment paper page flip (3 variations round-robin!) */
  pageFlip() {
    playSamplePool(POOLS.diaryFlip, { gain: 0.72, rateJitter: 0.05, minGapMs: 90, key: 'pageFlip' });
  },

  /** Surface-aware real companion footsteps (wood, grass, sand, stone, carpet) */
  footstep(surface: FootstepSurface = 'grass', sprint = false) {
    const pool =
      surface === 'wood'
        ? POOLS.stepWood
        : surface === 'sand'
          ? POOLS.stepSand
          : surface === 'stone'
            ? POOLS.stepStone
            : surface === 'carpet'
              ? POOLS.stepCarpet
              : POOLS.stepGrass;
    playSamplePool(pool, {
      gain: sprint ? 0.21 : 0.14,
      rate: sprint ? 1.24 : 1.15,
      rateJitter: 0.06,
      gainJitter: 0.12,
      minGapMs: sprint ? 205 : 310,
      key: `step_${surface}`,
    });
  },

  /** Real vintage mechanical camera shutter click (Photo Booth & Field Camera!) */
  cameraShutter() {
    playSamplePool(POOLS.camera, { gain: 0.78, rateJitter: 0.02, minGapMs: 180, key: 'camera' });
  },

  /** Real clothing fabric rustle when dressing companion in Closet */
  cloth() {
    playSamplePool(POOLS.cloth, { gain: 0.64, rateJitter: 0.06, minGapMs: 90, key: 'cloth' });
  },

  /** Real canvas/leather adventure backpack rustle */
  bagLeather() {
    playSamplePool(POOLS.bagLeather, { gain: 0.66, rateJitter: 0.05, minGapMs: 100, key: 'bag' });
  },

  /** Real clinking metal coins + subtle crystal pickup clink (Shop & Treasures!) */
  sparkle() {
    playSamplePool(POOLS.coins, { gain: 0.62, rateJitter: 0.05, minGapMs: 110, key: 'coins' });
    playSamplePool(POOLS.treasureSpark, { gain: 0.34, rate: 1.15, delaySec: 0.06, key: 'tspark' });
  },

  /** Heavy bag of coins jingle for big treasure unpacks & arcade wins */
  coinsBag() {
    playSamplePool(POOLS.coinsBag, { gain: 0.68, rateJitter: 0.03, minGapMs: 250, key: 'coinsBag' });
  },

  /** Real warm acoustic pluck + gentle fabric nuzzle when petting/comforting */
  petHeart() {
    playSamplePool(POOLS.petWarm, { gain: 0.56, rate: 1.0, rateJitter: 0.05, minGapMs: 120, key: 'petWarm' });
    playSamplePool(POOLS.cloth, { gain: 0.24, delaySec: 0.04, key: 'petCloth' });
  },

  /** Soft, gentle natural nibbling foley when eating meals/snacks */
  snack() {
    playSamplePool(POOLS.eatCrunch, {
      gain: 0.16,
      rate: 0.92,
      rateJitter: 0.06,
      gainJitter: 0.12,
      lowpassFreq: 1750,
      fadeInSec: 0.025,
      minGapMs: 560,
      key: 'snack',
    });
  },

  /** Real hot coffee/tea pouring into ceramic mug at Whisker Cafe */
  coffeePour() {
    playSamplePool(POOLS.coffeePour, { gain: 0.62, rateJitter: 0.03, minGapMs: 350, key: 'coffee' });
  },

  /** Real water splash for Wooden Rowboat oars & seaside splashes */
  waterSplash() {
    playSamplePool(POOLS.waterSplash, { gain: 0.54, rateJitter: 0.08, minGapMs: 240, key: 'waterSplash' });
  },

  /** Real crackling wood campfire embers when sitting by Campfire Ring */
  campfire() {
    playSamplePool(POOLS.campfireBurst, { gain: 0.65, rateJitter: 0.04, minGapMs: 400, key: 'campfire' });
  },

  /** Real warm propane flame roar when climbing in the Hot-Air Balloon */
  balloonBurner() {
    playSamplePool(POOLS.balloonBurner, { gain: 0.62, rateJitter: 0.05, minGapMs: 350, key: 'burner' });
  },

  /** Tactile brass ignition click + soft warm mount thud for Pastel Scooter */
  scooterStart() {
    playSamplePool(POOLS.lampOn, { gain: 0.54, rate: 0.88, key: 'scooterClick' });
    playSamplePool(POOLS.woodDrum, { gain: 0.34, rate: 0.72, delaySec: 0.05, key: 'scooterThud' });
  },

  /** Real knuckle knock on wooden door (inspecting locked cottages!) */
  doorKnock() {
    playSamplePool(POOLS.doorKnock, { gain: 0.72, rateJitter: 0.03, minGapMs: 300, key: 'doorKnock' });
  },

  /** Real wooden cottage door opening when returning Home */
  doorOpen() {
    playSamplePool(POOLS.doorOpen, { gain: 0.58, rateJitter: 0.03, minGapMs: 250, key: 'doorOpen' });
  },

  /** Real shovel digging into sand/earth at buried treasure mounds */
  dig() {
    playSamplePool(POOLS.dig, { gain: 0.66, rateJitter: 0.07, minGapMs: 180, key: 'dig' });
  },

  /** Real physical toss whoosh */
  ballToss() {
    playSamplePool(POOLS.ballToss, { gain: 0.62, rateJitter: 0.06, minGapMs: 100, key: 'ballToss' });
  },

  /** Velocity-scaled soft physical floor bounce thud */
  ballBounce(strength = 1) {
    const s = Math.max(0.22, Math.min(1, strength));
    playSamplePool(POOLS.ballBounce, {
      gain: 0.18 + 0.48 * s,
      rate: 0.90 + 0.22 * s,
      rateJitter: 0.05,
      minGapMs: 55,
      key: 'ballBounce',
    });
  },

  /** Real warm wooden hand-drum hit */
  woodDrum() {
    playSamplePool(POOLS.woodDrum, { gain: 0.70, rateJitter: 0.07, minGapMs: 85, key: 'woodDrum' });
  },

  /** Real liquid bubble pop for Starlight Bubble Wand */
  bubblePop() {
    playSamplePool(POOLS.bubblePop, { gain: 0.64, rateJitter: 0.12, minGapMs: 65, key: 'bubblePop' });
  },

  /** Real tactile mechanical switch click for cottage lamps */
  lampToggle(on: boolean) {
    playSamplePool(on ? POOLS.lampOn : POOLS.lampOff, { gain: 0.62, rateJitter: 0.03, key: 'lamp' });
  },

  /** Real eggshell crack during egg incubation & hatching */
  eggCrack() {
    playSamplePool(POOLS.eggCrack, { gain: 0.76, rateJitter: 0.08, minGapMs: 120, key: 'eggCrack' });
  },

  /** Real wooden mantle clock tick-tock */
  clockTick() {
    playSamplePool(POOLS.clockTick, { gain: 0.56, rateJitter: 0.02, minGapMs: 300, key: 'clockTick' });
  },

  /** Soft warm resonant acoustic bell when curling up to sleep */
  lullaby() {
    playSamplePool(POOLS.lullaby, { gain: 0.52, rate: 0.96, rateJitter: 0.02, minGapMs: 400, key: 'lullaby' });
  },
};
