export interface ClientVoiceProfile {
  speciesSlug: string;
  personaName: string;
  voiceStyle: string;
  deepgramModel: string;
  pitchSemitones: number;
  speakingRate: number;
  formantBrightHz: number;
  warmthGainDb: number;
  airSparkleDb: number;
  chirpNotesHz: number[];
  chirpWave: 'sine' | 'triangle';
}

export interface SpeakResponsePayload {
  ok: boolean;
  source: 'deepgram' | 'browser_cute_voice';
  audioBase64: string | null;
  mimeType: string;
  voiceProfile: ClientVoiceProfile;
  emotionPitchDelta?: number;
  emotionRateScale?: number;
}

// Acoustic formant-vowel character recipes for each of the 12 PIKU species!
// Inspired by Nintendo / Animal Crossing / Pixar cozy creature vocal design:
// Zero robotic OS Siri speech; instead warm dual-formant vocal tract syllables with real prosody,
// gentle breath air, expressive vibrato/glides, and soft cottage room resonance.
interface SpeciesVocalSynthRecipe {
  baseF0: number;          // fundamental pitch in Hz (musical, cozy, cute)
  formantScale: number;    // vocal tract miniature scaling (1.15 .. 1.48)
  syllableMs: number;      // natural syllable length
  bounceRatio: number;     // upward cute pitch scoop per syllable (1.06 .. 1.24)
  vibratoHz: number;       // gentle purr / shimmer LFO
  vibratoCents: number;    // subtle organic warmth
  breathMix: number;       // soft airy whisper blend
  harmonicWarmth: number;  // blend of triangle vs soft harmonic richness
  melodyIntervals: number[]; // pentatonic cute interval palette in semitones
}

const SPECIES_VOCAL_SYNTH: Record<string, SpeciesVocalSynthRecipe> = {
  easter_bunny: {
    baseF0: 435,
    formantScale: 1.38,
    syllableMs: 112,
    bounceRatio: 1.18,
    vibratoHz: 6.2,
    vibratoCents: 14,
    breathMix: 0.09,
    harmonicWarmth: 0.32,
    melodyIntervals: [0, 2, 4, 7, 9, 12],
  },
  mythical_unicorn: {
    baseF0: 465,
    formantScale: 1.42,
    syllableMs: 132,
    bounceRatio: 1.12,
    vibratoHz: 5.4,
    vibratoCents: 18,
    breathMix: 0.12,
    harmonicWarmth: 0.24,
    melodyIntervals: [0, 2, 4, 7, 11, 12],
  },
  dragon_lava: {
    baseF0: 340,
    formantScale: 1.22,
    syllableMs: 116,
    bounceRatio: 1.21,
    vibratoHz: 11.5, // cute tiny-dragon ember purr
    vibratoCents: 22,
    breathMix: 0.08,
    harmonicWarmth: 0.48,
    melodyIntervals: [0, 3, 5, 7, 10, 12],
  },
  diamond_fox: {
    baseF0: 450,
    formantScale: 1.40,
    syllableMs: 115,
    bounceRatio: 1.16,
    vibratoHz: 5.8,
    vibratoCents: 12,
    breathMix: 0.10,
    harmonicWarmth: 0.26,
    melodyIntervals: [0, 2, 5, 7, 9, 12],
  },
  galaxy_cat: {
    baseF0: 388,
    formantScale: 1.34,
    syllableMs: 142,
    bounceRatio: 1.15,
    vibratoHz: 14.0, // soft velvet kitten purr
    vibratoCents: 16,
    breathMix: 0.14,
    harmonicWarmth: 0.30,
    melodyIntervals: [0, 2, 4, 7, 9, 11],
  },
  cloud_pup: {
    baseF0: 472,
    formantScale: 1.45,
    syllableMs: 104,
    bounceRatio: 1.24,
    vibratoHz: 6.8,
    vibratoCents: 15,
    breathMix: 0.11,
    harmonicWarmth: 0.34,
    melodyIntervals: [0, 4, 7, 9, 12, 14],
  },
  elf_fawn: {
    baseF0: 422,
    formantScale: 1.36,
    syllableMs: 136,
    bounceRatio: 1.11,
    vibratoHz: 5.0,
    vibratoCents: 15,
    breathMix: 0.16, // airy woodland flute breath
    harmonicWarmth: 0.22,
    melodyIntervals: [0, 2, 4, 7, 9, 12],
  },
  yeti_snow: {
    baseF0: 288,
    formantScale: 1.16,
    syllableMs: 138,
    bounceRatio: 1.14,
    vibratoHz: 4.8,
    vibratoCents: 14,
    breathMix: 0.10,
    harmonicWarmth: 0.38,
    melodyIntervals: [0, 2, 5, 7, 9, 12],
  },
  moss_bear: {
    baseF0: 266,
    formantScale: 1.14,
    syllableMs: 146,
    bounceRatio: 1.10,
    vibratoHz: 4.5,
    vibratoCents: 13,
    breathMix: 0.08,
    harmonicWarmth: 0.42,
    melodyIntervals: [0, 2, 4, 7, 9],
  },
  ocean_otter: {
    baseF0: 416,
    formantScale: 1.35,
    syllableMs: 108,
    bounceRatio: 1.22,
    vibratoHz: 7.4,
    vibratoCents: 18,
    breathMix: 0.10,
    harmonicWarmth: 0.28,
    melodyIntervals: [0, 2, 5, 7, 10, 12],
  },
  honey_panda: {
    baseF0: 402,
    formantScale: 1.32,
    syllableMs: 120,
    bounceRatio: 1.17,
    vibratoHz: 5.6,
    vibratoCents: 14,
    breathMix: 0.10,
    harmonicWarmth: 0.35,
    melodyIntervals: [0, 2, 4, 7, 9, 12],
  },
  ancient_griffin: {
    baseF0: 318,
    formantScale: 1.20,
    syllableMs: 144,
    bounceRatio: 1.09,
    vibratoHz: 5.2,
    vibratoCents: 16,
    breathMix: 0.15, // soft ocarina owl breath
    harmonicWarmth: 0.25,
    melodyIntervals: [0, 2, 5, 7, 9, 12],
  },
};

// Authentic human/storybook vowel formant targets [F1_Hz, F2_Hz]
const VOWEL_FORMANTS: Record<string, [number, number]> = {
  a: [760, 1320],
  e: [520, 1980],
  i: [340, 2380],
  o: [490, 960],
  u: [360, 820],
};

let voiceCtx: AudioContext | null = null;
let roomImpulse: AudioBuffer | null = null;
let noiseBuffer: AudioBuffer | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeMasterGain: GainNode | null = null;
let activePlayId = 0;
let activeEndTimer: number | null = null;

function getVoiceAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!voiceCtx) voiceCtx = new Ctx();
  if (voiceCtx.state === 'suspended') {
    void voiceCtx.resume().catch(() => {});
  }
  return voiceCtx;
}

function getCozyRoomImpulse(ctx: AudioContext): AudioBuffer {
  if (roomImpulse && roomImpulse.sampleRate === ctx.sampleRate) return roomImpulse;
  const length = Math.floor(ctx.sampleRate * 0.22);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 3.2);
      data[i] = (Math.random() * 2 - 1) * decay * 0.18;
    }
  }
  roomImpulse = buf;
  return buf;
}

function getSoftBreathNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 1.0);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Soft pink-ish lowpass breath texture
    last = 0.84 * last + 0.16 * white;
    data[i] = last;
  }
  noiseBuffer = buf;
  return buf;
}

export function stopCompanionSpeech(): void {
  activePlayId += 1;
  if (activeEndTimer !== null) {
    window.clearTimeout(activeEndTimer);
    activeEndTimer = null;
  }
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {
      // ignore
    }
    try {
      activeSource.disconnect();
    } catch {
      // ignore
    }
    activeSource = null;
  }
  if (activeMasterGain && voiceCtx) {
    try {
      const g = activeMasterGain;
      const now = voiceCtx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    } catch {
      // ignore
    }
    activeMasterGain = null;
  }
}

interface ParsedSyllable {
  vowel: 'a' | 'e' | 'i' | 'o' | 'u';
  pitchStep: number;
  durationScale: number;
  pauseAfterMs: number;
  inflection: 'normal' | 'happy' | 'question' | 'cozy';
}

function parseTextToCuteSyllables(text: string): ParsedSyllable[] {
  const clean = text.replace(/[*_~`#]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean).slice(0, 22);
  const out: ParsedSyllable[] = [];
  const vowelKeys: Array<'a' | 'e' | 'i' | 'o' | 'u'> = ['a', 'e', 'i', 'o', 'u'];

  for (let wi = 0; wi < words.length; wi++) {
    const raw = words[wi];
    const endsExclaim = raw.includes('!');
    const endsQuestion = raw.includes('?');
    const endsComma = raw.endsWith(',');
    const endsPeriod = raw.endsWith('.') || endsExclaim || endsQuestion;
    const endsTilde = raw.includes('~');
    const letters = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (!letters) continue;

    // Derive 1-2 adorable syllables per word so long diary pages sound musical and never tedious
    const sylCount = letters.length >= 6 ? 2 : 1;
    for (let si = 0; si < sylCount; si++) {
      const slice = si === 0 ? letters.slice(0, Math.ceil(letters.length / sylCount)) : letters.slice(Math.ceil(letters.length / sylCount));
      let vowel: 'a' | 'e' | 'i' | 'o' | 'u' = vowelKeys[(letters.charCodeAt(0) + si * 2) % vowelKeys.length];
      for (const ch of slice) {
        if (ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u') {
          vowel = ch;
          break;
        }
      }
      const isLastOfWord = si === sylCount - 1;
      const hash = (letters.charCodeAt(0) * 7 + wi * 3 + si * 5) % 6;
      out.push({
        vowel,
        pitchStep: hash,
        durationScale: isLastOfWord && endsTilde ? 1.35 : isLastOfWord && endsPeriod ? 1.18 : 0.92 + (slice.length % 3) * 0.08,
        pauseAfterMs: !isLastOfWord ? 18 : endsPeriod ? 170 : endsComma ? 115 : 46,
        inflection:
          isLastOfWord && endsQuestion
            ? 'question'
            : isLastOfWord && endsExclaim
              ? 'happy'
              : isLastOfWord && endsTilde
                ? 'cozy'
                : 'normal',
      });
      if (out.length >= 26) return out;
    }
  }
  return out.length > 0
    ? out
    : [
        { vowel: 'i', pitchStep: 2, durationScale: 1.0, pauseAfterMs: 40, inflection: 'happy' },
        { vowel: 'a', pitchStep: 4, durationScale: 1.15, pauseAfterMs: 80, inflection: 'happy' },
      ];
}

function scheduleFormantSyllable(params: {
  ctx: AudioContext;
  dest: AudioNode;
  startTime: number;
  durationSec: number;
  f0: number;
  vowel: 'a' | 'e' | 'i' | 'o' | 'u';
  recipe: SpeciesVocalSynthRecipe;
  inflection: 'normal' | 'happy' | 'question' | 'cozy';
  gainScale?: number;
}) {
  const { ctx, dest, startTime, durationSec, f0, vowel, recipe, inflection } = params;
  const vol = (params.gainScale ?? 1.0) * 0.24;

  // Dual harmonic glottal source: warm triangle core + gentle rounded upper-harmonic sine
  const oscCore = ctx.createOscillator();
  oscCore.type = 'triangle';
  const oscAir = ctx.createOscillator();
  oscAir.type = 'sine';

  // Pitch contour: cute upward scoop at onset, expressive ending lift for ? / !
  const startHz = f0 * 0.91;
  const peakHz =
    inflection === 'happy'
      ? f0 * recipe.bounceRatio * 1.08
      : inflection === 'question'
        ? f0 * 1.04
        : f0 * recipe.bounceRatio;
  const endHz =
    inflection === 'question'
      ? f0 * 1.32
      : inflection === 'happy'
        ? f0 * 1.14
        : inflection === 'cozy'
          ? f0 * 0.95
          : f0 * 0.98;

  oscCore.frequency.setValueAtTime(startHz, startTime);
  oscCore.frequency.exponentialRampToValueAtTime(peakHz, startTime + durationSec * 0.42);
  oscCore.frequency.exponentialRampToValueAtTime(endHz, startTime + durationSec);

  oscAir.frequency.setValueAtTime(startHz * 2.0, startTime);
  oscAir.frequency.exponentialRampToValueAtTime(peakHz * 2.0, startTime + durationSec * 0.42);
  oscAir.frequency.exponentialRampToValueAtTime(endHz * 2.0, startTime + durationSec);

  // Subtle cute organic vibrato / purr modulation
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(recipe.vibratoHz, startTime);
  lfoGain.gain.setValueAtTime(f0 * (recipe.vibratoCents / 1200), startTime);
  lfo.connect(lfoGain);
  lfoGain.connect(oscCore.frequency);

  // Mix core + gentle 2nd harmonic + breath air into the vocal tract formants
  const sourceBus = ctx.createGain();
  const coreGain = ctx.createGain();
  coreGain.gain.value = 1.0;
  const airHarmGain = ctx.createGain();
  airHarmGain.gain.value = recipe.harmonicWarmth * 0.45;
  oscCore.connect(coreGain);
  oscAir.connect(airHarmGain);
  coreGain.connect(sourceBus);
  airHarmGain.connect(sourceBus);

  // Soft breathy air whisper for fluffy organic pet feel
  const breath = ctx.createBufferSource();
  breath.buffer = getSoftBreathNoise(ctx);
  breath.loop = true;
  const breathGain = ctx.createGain();
  breathGain.gain.value = recipe.breathMix;
  breath.connect(breathGain);
  breathGain.connect(sourceBus);

  // Parallel Vocal-Tract Formant Filters (F1 + F2) -> makes it sound genuinely like a tiny voice!
  const [f1Base, f2Base] = VOWEL_FORMANTS[vowel] ?? VOWEL_FORMANTS.a;
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.frequency.setValueAtTime(Math.min(3200, f1Base * recipe.formantScale), startTime);
  f1.Q.value = 4.2;

  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass';
  f2.frequency.setValueAtTime(Math.min(4600, f2Base * recipe.formantScale), startTime);
  f2.Q.value = 5.4;

  const f1Gain = ctx.createGain();
  f1Gain.gain.value = 1.45;
  const f2Gain = ctx.createGain();
  f2Gain.gain.value = 0.85;

  // Soft warm fundamental bypass so tiny voices stay cozy and plush
  const warmLp = ctx.createBiquadFilter();
  warmLp.type = 'lowpass';
  warmLp.frequency.setValueAtTime(f0 * 2.4, startTime);
  const warmGain = ctx.createGain();
  warmGain.gain.value = 0.62;

  const env = ctx.createGain();
  const attack = Math.min(0.022, durationSec * 0.22);
  const release = Math.min(0.048, durationSec * 0.36);
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(vol, startTime + attack);
  env.gain.setValueAtTime(vol * 0.88, Math.max(startTime + attack + 0.01, startTime + durationSec - release));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec + 0.015);

  sourceBus.connect(f1);
  sourceBus.connect(f2);
  sourceBus.connect(warmLp);
  f1.connect(f1Gain);
  f2.connect(f2Gain);
  warmLp.connect(warmGain);
  f1Gain.connect(env);
  f2Gain.connect(env);
  warmGain.connect(env);
  env.connect(dest);

  const stopAt = startTime + durationSec + 0.03;
  oscCore.start(startTime);
  oscAir.start(startTime);
  lfo.start(startTime);
  breath.start(startTime);
  oscCore.stop(stopAt);
  oscAir.stop(stopAt);
  lfo.stop(stopAt);
  breath.stop(stopAt);
}

export function playSpeciesSignatureChirp(profile: ClientVoiceProfile): void {
  const ctx = getVoiceAudioContext();
  if (!ctx) return;
  const recipe = SPECIES_VOCAL_SYNTH[profile.speciesSlug] ?? SPECIES_VOCAL_SYNTH.easter_bunny;
  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  // Cute 2-syllable organic vocal greeting ("pi-pa!" / "mew-ma!" / "bo-mu!")
  const now = ctx.currentTime + 0.015;
  scheduleFormantSyllable({
    ctx,
    dest: master,
    startTime: now,
    durationSec: 0.085,
    f0: recipe.baseF0,
    vowel: 'i',
    recipe,
    inflection: 'happy',
    gainScale: 0.85,
  });
  scheduleFormantSyllable({
    ctx,
    dest: master,
    startTime: now + 0.105,
    durationSec: 0.115,
    f0: recipe.baseF0 * Math.pow(2, (recipe.melodyIntervals[2] ?? 4) / 12),
    vowel: 'a',
    recipe,
    inflection: 'happy',
    gainScale: 0.95,
  });
}

function playCutePetVocalize(
  profile: ClientVoiceProfile,
  text: string,
  emotionPitchDelta: number,
  emotionRateScale: number,
  onEnded?: () => void,
): void {
  const ctx = getVoiceAudioContext();
  if (!ctx) {
    onEnded?.();
    return;
  }

  const playId = ++activePlayId;
  const recipe = SPECIES_VOCAL_SYNTH[profile.speciesSlug] ?? SPECIES_VOCAL_SYNTH.easter_bunny;
  const syllables = parseTextToCuteSyllables(text);

  // Cozy studio vocal bus: dry cute voice + subtle warm cottage reverb + smooth compressor
  const master = ctx.createGain();
  master.gain.value = 0.95;
  activeMasterGain = master;

  const dry = ctx.createGain();
  dry.gain.value = 0.88;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  const reverb = ctx.createConvolver();
  reverb.buffer = getCozyRoomImpulse(ctx);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 2.6;

  master.connect(dry);
  master.connect(reverb);
  reverb.connect(wet);
  dry.connect(comp);
  wet.connect(comp);
  comp.connect(ctx.destination);

  const emoScale = Math.pow(2, (emotionPitchDelta || 0) / 12);
  const rateScale = Math.max(0.86, Math.min(1.16, emotionRateScale || 1.0));
  let cursor = ctx.currentTime + 0.03;

  for (const syl of syllables) {
    const semi = recipe.melodyIntervals[syl.pitchStep % recipe.melodyIntervals.length] ?? 0;
    const f0 = recipe.baseF0 * Math.pow(2, semi / 12) * emoScale;
    const durSec = ((recipe.syllableMs * syl.durationScale) / 1000) / rateScale;

    scheduleFormantSyllable({
      ctx,
      dest: master,
      startTime: cursor,
      durationSec: durSec,
      f0,
      vowel: syl.vowel,
      recipe,
      inflection: syl.inflection,
    });

    cursor += durSec + (syl.pauseAfterMs / 1000) / rateScale;
  }

  const totalMs = Math.max(350, Math.ceil((cursor - ctx.currentTime + 0.12) * 1000));
  activeEndTimer = window.setTimeout(() => {
    if (activePlayId === playId) {
      activeMasterGain = null;
      activeEndTimer = null;
      onEnded?.();
    }
  }, totalMs);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function playModeledCompanionSpeech(
  payload: SpeakResponsePayload,
  fallbackText: string,
  onEnded?: () => void,
): Promise<void> {
  stopCompanionSpeech();
  const profile = payload.voiceProfile;

  // Path A: Studio Deepgram Aura-2 audio shaped with natural, tasteful storybook warmth
  // (+0.6 to +1.8 semitones MAX, de-essed EQ, cozy micro-reverb, zero chipmunk helium!)
  if (payload.ok && payload.audioBase64) {
    const ctx = getVoiceAudioContext();
    if (ctx) {
      try {
        playSpeciesSignatureChirp(profile);
        const rawBuf = base64ToArrayBuffer(payload.audioBase64);
        const audioBuf = await ctx.decodeAudioData(rawBuf.slice(0));
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;

        // Gentle, natural storybook pitch lift (strictly capped to <= 1.12x so it stays warm & adorable)
        const clampedSemi = Math.max(-0.5, Math.min(1.9, (profile.pitchSemitones ?? 1.2) + (payload.emotionPitchDelta ?? 0) * 0.5));
        src.playbackRate.value = Math.max(0.94, Math.min(1.12, Math.pow(2, clampedSemi / 12)));

        const warmShelf = ctx.createBiquadFilter();
        warmShelf.type = 'lowshelf';
        warmShelf.frequency.value = 230;
        warmShelf.gain.value = Math.min(4.2, profile.warmthGainDb ?? 3.0);

        // Smooth de-esser dip to remove any harsh digital sibilance
        const deEss = ctx.createBiquadFilter();
        deEss.type = 'peaking';
        deEss.frequency.value = 5200;
        deEss.Q.value = 2.0;
        deEss.gain.value = -2.4;

        const sparkle = ctx.createBiquadFilter();
        sparkle.type = 'highshelf';
        sparkle.frequency.value = 8200;
        sparkle.gain.value = Math.min(2.4, profile.airSparkleDb ?? 1.8);

        const dry = ctx.createGain();
        dry.gain.value = 0.90;
        const wet = ctx.createGain();
        wet.gain.value = 0.14;
        const reverb = ctx.createConvolver();
        reverb.buffer = getCozyRoomImpulse(ctx);

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 2.8;

        const outGain = ctx.createGain();
        outGain.gain.value = 0.94;
        activeMasterGain = outGain;

        src.connect(warmShelf);
        warmShelf.connect(deEss);
        deEss.connect(sparkle);
        sparkle.connect(dry);
        sparkle.connect(reverb);
        reverb.connect(wet);
        dry.connect(comp);
        wet.connect(comp);
        comp.connect(outGain);
        outGain.connect(ctx.destination);

        activeSource = src;
        src.onended = () => {
          if (activeSource === src) activeSource = null;
          onEnded?.();
        };
        src.start(ctx.currentTime + 0.22);
        return;
      } catch (err) {
        console.warn('Deepgram audio decode failed, falling back to cute formant pet voice:', err);
      }
    }
  }

  // Path B: Studio Formant-Vowel Cute Pet Voice ("Piku-ese" Animal-Crossing style, zero robotic Siri!)
  playCutePetVocalize(
    profile,
    fallbackText,
    payload.emotionPitchDelta ?? 0,
    payload.emotionRateScale ?? 1.0,
    onEnded,
  );
}

export interface ActiveVoiceRecorder {
  stop: () => Promise<{ audioBase64: string; mimeType: string } | null>;
  cancel: () => void;
}

export async function startMicRecorder(): Promise<ActiveVoiceRecorder> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('Microphone recording is not supported in this browser.');
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: Blob[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.start(150);

  const cleanup = () => {
    stream.getTracks().forEach((tr) => tr.stop());
  };

  return {
    stop: () =>
      new Promise((resolve) => {
        if (recorder.state === 'inactive') {
          cleanup();
          resolve(null);
          return;
        }
        recorder.onstop = () => {
          cleanup();
          const finalType = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: finalType });
          if (blob.size < 200) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result || '');
            const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
            resolve({ audioBase64: b64, mimeType: finalType });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        };
        recorder.stop();
      }),
    cancel: () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
    },
  };
}

export function runBrowserSpeechRecognitionOnce(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Speech recognition unavailable'));
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      reject(new Error('Browser speech recognition is unavailable; add SPRITES_DEEPGRAM_CONNECTION_ID for Nova-3 voice notes.'));
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let settled = false;
    rec.onresult = (ev: any) => {
      if (settled) return;
      settled = true;
      const transcript = String(ev.results?.[0]?.[0]?.transcript ?? '').trim();
      resolve(transcript);
    };
    rec.onerror = (ev: any) => {
      if (settled) return;
      settled = true;
      reject(new Error(ev?.error ? `Voice error: ${ev.error}` : 'Could not hear speech'));
    };
    rec.onend = () => {
      if (!settled) {
        settled = true;
        resolve('');
      }
    };
    rec.start();
  });
}
