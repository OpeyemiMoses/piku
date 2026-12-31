import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { CompanionVoiceProfile, ConnectorCallRecord, VoiceEmotion, VoiceEmotionTone } from '@piku/shared';

const execFileAsync = promisify(execFile);

function spriteExecWithBinaryStdin(
  spriteName: string,
  args: string[],
  stdinData: Buffer,
  timeoutMs = 30_000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('sprite', ['exec', '--stdin', '-s', spriteName, '--', ...args], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    const timer = setTimeout(() => {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      reject(new Error(`Sprite Deepgram exec timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on('data', (c: Buffer) => outChunks.push(c));
    child.stderr.on('data', (c: Buffer) => errChunks.push(c));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(outChunks).toString('utf8');
      const stderr = Buffer.concat(errChunks).toString('utf8');
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.trim() || `sprite exec exited with code ${code}`));
    });

    child.stdin.write(stdinData);
    child.stdin.end();
  });
}

export interface DeepgramConnectorConfig {
  provider: 'deepgram';
  connectionId: string;
  gatewayBaseUrl: string;
  sttModel: string;
  spriteExecName?: string;
  timeoutMs?: number;
}

// 12 bespoke easygoing Alvin & the Chipmunks / Chipettes companion voice profiles!
// Natural, relaxed Chipmunk varispeed (+3.2 to +5.4 semitones) so every pet sounds cute,
// unmistakable, and easygoing rather than overly babyish or rushed.
export const SPECIES_VOICE_PROFILES: Record<string, CompanionVoiceProfile> = {
  easter_bunny: {
    speciesSlug: 'easter_bunny',
    personaName: 'Brittany Bunny Chipmunk',
    voiceStyle: 'Warm, cheerful easygoing Chipette voice (+4.8 st)',
    deepgramModel: 'aura-2-phoebe-en',
    pitchSemitones: 4.8,
    speakingRate: 1.0,
    formantBrightHz: 2650,
    warmthGainDb: 3.4,
    airSparkleDb: 1.2,
    chirpNotesHz: [523, 659, 784],
    chirpWave: 'sine',
  },
  mythical_unicorn: {
    speciesSlug: 'mythical_unicorn',
    personaName: 'Royal Sparkle Chipette',
    voiceStyle: 'Smooth, bright easygoing Chipette voice (+4.5 st)',
    deepgramModel: 'aura-2-aurora-en',
    pitchSemitones: 4.5,
    speakingRate: 0.98,
    formantBrightHz: 2800,
    warmthGainDb: 3.2,
    airSparkleDb: 1.6,
    chirpNotesHz: [587, 740, 880],
    chirpWave: 'sine',
  },
  dragon_lava: {
    speciesSlug: 'dragon_lava',
    personaName: 'Alvin Ember Chipmunk',
    voiceStyle: 'Relaxed, playful classic Alvin voice (+4.9 st)',
    deepgramModel: 'aura-2-thalia-en',
    pitchSemitones: 4.9,
    speakingRate: 1.01,
    formantBrightHz: 2450,
    warmthGainDb: 3.8,
    airSparkleDb: 1.2,
    chirpNotesHz: [392, 494, 587],
    chirpWave: 'triangle',
  },
  diamond_fox: {
    speciesSlug: 'diamond_fox',
    personaName: 'Jeanette Frost Chipette',
    voiceStyle: 'Clear, clever easygoing Jeanette voice (+4.3 st)',
    deepgramModel: 'aura-2-iris-en',
    pitchSemitones: 4.3,
    speakingRate: 0.99,
    formantBrightHz: 2700,
    warmthGainDb: 3.0,
    airSparkleDb: 1.5,
    chirpNotesHz: [659, 784, 988],
    chirpWave: 'sine',
  },
  galaxy_cat: {
    speciesSlug: 'galaxy_cat',
    personaName: 'Velvet Star Chipette',
    voiceStyle: 'Chill, soft melodic Chipette voice (+4.0 st)',
    deepgramModel: 'aura-2-luna-en',
    pitchSemitones: 4.0,
    speakingRate: 0.96,
    formantBrightHz: 2400,
    warmthGainDb: 4.0,
    airSparkleDb: 1.4,
    chirpNotesHz: [440, 554, 659],
    chirpWave: 'sine',
  },
  cloud_pup: {
    speciesSlug: 'cloud_pup',
    personaName: 'Eleanor Cloud Chipmunk',
    voiceStyle: 'Upbeat, friendly sunny Eleanor voice (+5.4 st)',
    deepgramModel: 'aura-2-callista-en',
    pitchSemitones: 5.4,
    speakingRate: 1.01,
    formantBrightHz: 2800,
    warmthGainDb: 3.2,
    airSparkleDb: 1.5,
    chirpNotesHz: [587, 784, 932],
    chirpWave: 'sine',
  },
  elf_fawn: {
    speciesSlug: 'elf_fawn',
    personaName: 'Meadow Sweet Chipette',
    voiceStyle: 'Gentle, breezy woodland Chipette voice (+4.2 st)',
    deepgramModel: 'aura-2-cora-en',
    pitchSemitones: 4.2,
    speakingRate: 0.98,
    formantBrightHz: 2600,
    warmthGainDb: 3.5,
    airSparkleDb: 1.4,
    chirpNotesHz: [494, 622, 740],
    chirpWave: 'sine',
  },
  yeti_snow: {
    speciesSlug: 'yeti_snow',
    personaName: 'Theodore Snow Chipmunk',
    voiceStyle: 'Cozy, warm, relaxed Theodore voice (+3.4 st)',
    deepgramModel: 'aura-2-helena-en',
    pitchSemitones: 3.4,
    speakingRate: 0.96,
    formantBrightHz: 2100,
    warmthGainDb: 4.6,
    airSparkleDb: 0.9,
    chirpNotesHz: [330, 415, 494],
    chirpWave: 'triangle',
  },
  moss_bear: {
    speciesSlug: 'moss_bear',
    personaName: 'Cozy Theodore Cub',
    voiceStyle: 'Mellow, warm-hearted Theodore voice (+3.2 st)',
    deepgramModel: 'aura-2-apollo-en',
    pitchSemitones: 3.2,
    speakingRate: 0.95,
    formantBrightHz: 2050,
    warmthGainDb: 4.8,
    airSparkleDb: 0.8,
    chirpNotesHz: [294, 370, 440],
    chirpWave: 'triangle',
  },
  ocean_otter: {
    speciesSlug: 'ocean_otter',
    personaName: 'Splashy Alvin Chipmunk',
    voiceStyle: 'Easygoing, playful Alvin-style voice (+4.6 st)',
    deepgramModel: 'aura-2-andromeda-en',
    pitchSemitones: 4.6,
    speakingRate: 1.0,
    formantBrightHz: 2600,
    warmthGainDb: 3.4,
    airSparkleDb: 1.4,
    chirpNotesHz: [523, 698, 880],
    chirpWave: 'sine',
  },
  honey_panda: {
    speciesSlug: 'honey_panda',
    personaName: 'Bakery Joy Chipette',
    voiceStyle: 'Warm, friendly easygoing Chipette voice (+4.7 st)',
    deepgramModel: 'aura-2-asteria-en',
    pitchSemitones: 4.7,
    speakingRate: 0.99,
    formantBrightHz: 2550,
    warmthGainDb: 3.6,
    airSparkleDb: 1.3,
    chirpNotesHz: [466, 587, 698],
    chirpWave: 'sine',
  },
  ancient_griffin: {
    speciesSlug: 'ancient_griffin',
    personaName: 'Simon Owl Chipmunk',
    voiceStyle: 'Calm, articulate classic Simon voice (+3.8 st)',
    deepgramModel: 'aura-2-orion-en',
    pitchSemitones: 3.8,
    speakingRate: 0.97,
    formantBrightHz: 2300,
    warmthGainDb: 4.0,
    airSparkleDb: 1.2,
    chirpNotesHz: [370, 466, 554],
    chirpWave: 'triangle',
  },
};

export function resolveSpeciesVoiceProfile(speciesSlug?: string | null): CompanionVoiceProfile {
  const raw = String(speciesSlug ?? '').toLowerCase().trim();
  if (SPECIES_VOICE_PROFILES[raw]) return SPECIES_VOICE_PROFILES[raw];
  // Map legacy speciesId strings (e.g., piku_sprout -> easter_bunny) cleanly
  for (const key of Object.keys(SPECIES_VOICE_PROFILES)) {
    if (raw.includes(key)) return SPECIES_VOICE_PROFILES[key];
  }
  return SPECIES_VOICE_PROFILES.easter_bunny;
}

export function loadDeepgramConfigFromEnv(): DeepgramConnectorConfig {
  return {
    provider: 'deepgram',
    connectionId: (process.env.SPRITES_DEEPGRAM_CONNECTION_ID || '').trim(),
    gatewayBaseUrl: (
      process.env.SPRITES_CONNECTOR_GATEWAY_BASE || 'https://api.sprites.dev/v1/gateway'
    ).replace(/\/+$/, ''),
    sttModel: (process.env.DEEPGRAM_STT_MODEL || 'nova-3').trim(),
    spriteExecName: process.env.PIKU_LIVE_SPRITE_NAME || undefined,
    timeoutMs: 30_000,
  };
}

export function buildDeepgramGatewayUrl(config: DeepgramConnectorConfig, pathAndQuery: string): string {
  const clean = pathAndQuery.replace(/^\/+/, '');
  const connId = config.connectionId || 'unconfigured';
  return `${config.gatewayBaseUrl}/${config.provider}/${connId}/${clean}`;
}

export function sanitizeTextForSpeech(text: string): string {
  return text
    .replace(/[*_~`#]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

// Keep every emotion strictly behind ONE unchanging character voice:
// tiny natural inflection (-0.16..+0.16 st), natural human cadence (0.93..1.04x),
// identical vocal timbre/EQ across all emotions, and expressive delivery via Aura-2 phrasing.
export const VOICE_EMOTION_PRESETS: Record<VoiceEmotion, VoiceEmotionTone> = {
  excited: {
    emotion: 'excited',
    label: 'Excited',
    pitchDelta: 0.16,
    rateScale: 1.04,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 1.0,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  festive: {
    emotion: 'festive',
    label: 'Festive',
    pitchDelta: 0.14,
    rateScale: 1.03,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 1.0,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  playful: {
    emotion: 'playful',
    label: 'Playful',
    pitchDelta: 0.12,
    rateScale: 1.03,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.99,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  proud: {
    emotion: 'proud',
    label: 'Proud',
    pitchDelta: 0.08,
    rateScale: 0.99,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 1.0,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  happy: {
    emotion: 'happy',
    label: 'Happy',
    pitchDelta: 0.06,
    rateScale: 1.01,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.98,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  curious: {
    emotion: 'curious',
    label: 'Curious',
    pitchDelta: 0.08,
    rateScale: 1.0,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.97,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  warm: {
    emotion: 'warm',
    label: 'Warm',
    pitchDelta: -0.04,
    rateScale: 0.97,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.96,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  cozy: {
    emotion: 'cozy',
    label: 'Cozy',
    pitchDelta: -0.08,
    rateScale: 0.96,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.95,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  tender: {
    emotion: 'tender',
    label: 'Tender',
    pitchDelta: -0.12,
    rateScale: 0.95,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.93,
    contourMode: 'steady',
    inflectionCents: 0,
  },
  sleepy: {
    emotion: 'sleepy',
    label: 'Sleepy',
    pitchDelta: -0.16,
    rateScale: 0.93,
    warmthDeltaDb: 0,
    brightnessDeltaDb: 0,
    lowpassHz: null,
    volumeScale: 0.91,
    contourMode: 'steady',
    inflectionCents: 0,
  },
};

export function detectVoiceEmotion(text: string, hint?: string | null): VoiceEmotion {
  const lowerHint = String(hint ?? '').toLowerCase().trim();
  const explicitMap: Record<string, VoiceEmotion> = {
    excited: 'excited',
    thrilled: 'excited',
    energized: 'excited',
    festive: 'festive',
    celebratory: 'festive',
    playful: 'playful',
    bouncy: 'playful',
    proud: 'proud',
    accomplished: 'proud',
    curious: 'curious',
    inquisitive: 'curious',
    warm: 'warm',
    affectionate: 'warm',
    grateful: 'warm',
    cozy: 'cozy',
    relaxed: 'cozy',
    calm: 'cozy',
    peaceful: 'cozy',
    content: 'cozy',
    sleepy: 'sleepy',
    tired: 'sleepy',
    drowsy: 'sleepy',
    tender: 'tender',
    sad: 'tender',
    shy: 'tender',
    lonely: 'tender',
    reflective: 'tender',
    happy: 'happy',
    joyful: 'happy',
  };

  const t = text.toLowerCase();
  const exclamations = (text.match(/!/g) || []).length;

  // Strong semantic cues in the actual spoken sentence override a generic 'happy' default
  if (/\b(zzz|sleepy|nap time|bedtime|lullaby|yawn|curled up|dozed|dreaming|pillow|tucked in)\b/.test(t)) {
    return 'sleepy';
  }
  if (/\b(christmas|new year|festive|holiday|confetti|unwrap|party|toast|firework|countdown)\b/.test(t)) {
    return 'festive';
  }
  if (/\b(woohoo|yay|hooray|boing|fetch|bounce|dj |on air|broadcast|teehee|giggle|tag|race)\b/.test(t)) {
    return 'playful';
  }
  if (/\b(unlocked|emblem|crafted|grew|milestone|victory|champion|cracked|solved|mastered|proud)\b/.test(t)) {
    return 'proud';
  }
  if (/\b(miss you|missed you|quiet|gentle|softly|heart|hug|cherish|comfort|shy|bittersweet)\b/.test(t)) {
    return 'tender';
  }
  if (/\b(wonder|curious|secret|riddle|cipher|mystery|clue|hmm|what if)\b/.test(t) || (text.includes('?') && exclamations === 0)) {
    return 'curious';
  }
  if (/\b(thank you|friend|welcome back|gifted|shared|together|home sweet|glad you)\b/.test(t)) {
    return 'warm';
  }
  if (/\b(cozy|tea|bakery|warm apple|meadow|peaceful|relaxed|fireplace|sunset|starlit)\b/.test(t)) {
    return 'cozy';
  }
  if (exclamations >= 2 || /\b(amazing|incredible|treasure|adventure|explore|discover|sparkle|popped out|hatched)\b/.test(t)) {
    return 'excited';
  }

  if (lowerHint && explicitMap[lowerHint]) {
    return explicitMap[lowerHint];
  }
  return 'happy';
}

export function resolveVoiceEmotionTone(emotionHint?: string | null, text = ''): VoiceEmotionTone {
  const lower = String(emotionHint ?? '').toLowerCase().trim();
  // If caller explicitly passed a specific non-generic emotion (anything other than blank/'auto'/'happy'), honor it;
  // otherwise let text-aware detection pick the richest fitting emotion.
  if (lower && lower !== 'auto' && lower !== 'happy') {
    const mapped = detectVoiceEmotion('', lower);
    if (mapped !== 'happy') {
      return VOICE_EMOTION_PRESETS[mapped];
    }
  }
  const detected = detectVoiceEmotion(text, lower || null);
  return VOICE_EMOTION_PRESETS[detected];
}

export function shapeTextForEmotion(text: string, emotion: VoiceEmotion): string {
  const base = sanitizeTextForSpeech(text);
  if (!base) return '';
  if (emotion === 'sleepy' || emotion === 'tender') {
    // Gentle unhurried breathing pauses between sentences for Aura-2 natural softness
    return base.replace(/([.!?])\s+/g, '... ').replace(/!/g, '.').slice(0, 1200);
  }
  if (emotion === 'cozy' || emotion === 'warm') {
    return base.replace(/\s*-\s*/g, ', ').slice(0, 1200);
  }
  if (emotion === 'excited' || emotion === 'festive' || emotion === 'playful') {
    // Keep crisp upbeat energy on final sentence if it ended flatly
    return /[.]$/.test(base) ? `${base.slice(0, -1)}!` : base;
  }
  return base;
}

export async function synthesizeCompanionSpeech(params: {
  companionId: string;
  spriteId: string;
  speciesSlug: string;
  text: string;
  emotion?: string;
  config: DeepgramConnectorConfig;
}): Promise<{
  ok: boolean;
  source: 'deepgram' | 'browser_cute_voice';
  audioBase64: string | null;
  mimeType: string;
  voiceProfile: CompanionVoiceProfile;
  emotion: VoiceEmotion;
  emotionLabel: string;
  emotionTone: VoiceEmotionTone;
  emotionPitchDelta: number;
  emotionRateScale: number;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const voiceProfile = resolveSpeciesVoiceProfile(params.speciesSlug);
  const rawClean = sanitizeTextForSpeech(params.text);
  const emotionTone = resolveVoiceEmotionTone(params.emotion, rawClean);
  const cleanText = shapeTextForEmotion(rawClean, emotionTone.emotion);
  const speakPath = `v1/speak?model=${encodeURIComponent(voiceProfile.deepgramModel)}&encoding=mp3`;
  const gatewayUrl = buildDeepgramGatewayUrl(params.config, speakPath);

  const emotionPitchDelta = emotionTone.pitchDelta;
  const emotionRateScale = emotionTone.rateScale;

  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'deepgram',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'voice_tts' as const,
    gatewayUrl,
    model: voiceProfile.deepgramModel,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId || !cleanText) {
    return {
      ok: false,
      source: 'browser_cute_voice',
      audioBase64: null,
      mimeType: 'audio/mpeg',
      voiceProfile,
      emotion: emotionTone.emotion,
      emotionLabel: emotionTone.label,
      emotionTone,
      emotionPitchDelta,
      emotionRateScale,
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: !params.config.connectionId
          ? 'SPRITES_DEEPGRAM_CONNECTION_ID not configured; using Web Audio cute companion vocal fallback.'
          : 'Empty text input.',
      },
    };
  }

  const payloadJson = JSON.stringify({ text: cleanText });

  // Zero raw Deepgram API keys inside Sprite or app: Fly.io Sprites Gateway attaches the credential.
  if (params.config.spriteExecName) {
    try {
      const b64In = Buffer.from(payloadJson, 'utf8').toString('base64');
      const { stdout } = await execFileAsync(
        'sprite',
        [
          'exec',
          '-s',
          params.config.spriteExecName,
          '--',
          'bash',
          '-c',
          `echo ${b64In} | base64 -d | curl -fsS -X POST '${gatewayUrl}' -H 'Content-Type: application/json' --data-binary @- | base64 | tr -d '\\n'`,
        ],
        { timeout: params.config.timeoutMs ?? 30_000, maxBuffer: 12 * 1024 * 1024 },
      );
      const audioBase64 = stdout.trim();
      if (!audioBase64 || audioBase64.length < 64) {
        throw new Error('Empty audio payload returned from Deepgram Sprites Connector');
      }
      return {
        ok: true,
        source: 'deepgram',
        audioBase64,
        mimeType: 'audio/mpeg',
        voiceProfile,
        emotion: emotionTone.emotion,
        emotionLabel: emotionTone.label,
        emotionTone,
        emotionPitchDelta,
        emotionRateScale,
        record: {
          ...recordBase,
          status: 'success',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: null,
        },
      };
    } catch (err) {
      return {
        ok: false,
        source: 'browser_cute_voice',
        audioBase64: null,
        mimeType: 'audio/mpeg',
        voiceProfile,
        emotion: emotionTone.emotion,
        emotionLabel: emotionTone.label,
        emotionTone,
        emotionPitchDelta,
        emotionRateScale,
        record: {
          ...recordBase,
          status: 'error',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: err instanceof Error ? err.message : 'Live Sprite Deepgram TTS failed',
        },
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.config.timeoutMs ?? 25_000);
  try {
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadJson,
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 240);
      return {
        ok: false,
        source: 'browser_cute_voice',
        audioBase64: null,
        mimeType: 'audio/mpeg',
        voiceProfile,
        emotion: emotionTone.emotion,
        emotionLabel: emotionTone.label,
        emotionTone,
        emotionPitchDelta,
        emotionRateScale,
        record: {
          ...recordBase,
          status: 'error',
          latencyMs,
          tokenUsage: null,
          errorMessage: `Deepgram TTS Gateway HTTP ${res.status}: ${errText}`,
        },
      };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return {
      ok: true,
      source: 'deepgram',
      audioBase64: buf.toString('base64'),
      mimeType: res.headers.get('content-type') || 'audio/mpeg',
      voiceProfile,
      emotion: emotionTone.emotion,
      emotionLabel: emotionTone.label,
      emotionTone,
      emotionPitchDelta,
      emotionRateScale,
      record: {
        ...recordBase,
        status: 'success',
        latencyMs,
        tokenUsage: null,
        errorMessage: null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      source: 'browser_cute_voice',
      audioBase64: null,
      mimeType: 'audio/mpeg',
      voiceProfile,
      emotion: emotionTone.emotion,
      emotionLabel: emotionTone.label,
      emotionTone,
      emotionPitchDelta,
      emotionRateScale,
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: err instanceof Error ? err.message : 'Deepgram TTS request failed',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribePlayerVoiceNote(params: {
  companionId: string;
  spriteId: string;
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
  config: DeepgramConnectorConfig;
}): Promise<{
  ok: boolean;
  source: 'deepgram' | 'fallback';
  transcript: string;
  confidence: number;
  detectedLanguage: string;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const langParam = (params.language || 'multi').trim().toLowerCase() || 'multi';
  const listenPath = `v1/listen?model=${encodeURIComponent(params.config.sttModel)}&smart_format=true&punctuate=true&language=${encodeURIComponent(langParam)}`;
  const gatewayUrl = buildDeepgramGatewayUrl(params.config, listenPath);
  const safeMime = (params.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'deepgram',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'voice_stt' as const,
    gatewayUrl,
    model: params.config.sttModel,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId) {
    return {
      ok: false,
      source: 'fallback',
      transcript: '',
      confidence: 0,
      detectedLanguage: langParam === 'multi' ? 'en' : langParam,
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'SPRITES_DEEPGRAM_CONNECTION_ID not configured; use browser Web Speech recognition fallback.',
      },
    };
  }

  if (params.config.spriteExecName) {
    try {
      // Stream raw audio bytes directly over stdin so any clip size (up to 12 MB) never hits shell ARG_MAX!
      const stdout = await spriteExecWithBinaryStdin(
        params.config.spriteExecName,
        ['curl', '-fsS', '-X', 'POST', gatewayUrl, '-H', `Content-Type: ${safeMime}`, '--data-binary', '@-'],
        params.audioBuffer,
        params.config.timeoutMs ?? 30_000,
      );
      const jsonStart = stdout.indexOf('{');
      const data = JSON.parse(jsonStart >= 0 ? stdout.slice(jsonStart) : stdout) as {
        results?: {
          channels?: Array<{
            detected_language?: string;
            alternatives?: Array<{ transcript?: string; confidence?: number; languages?: string[] }>;
          }>;
        };
      };
      const ch0 = data.results?.channels?.[0];
      const alt = ch0?.alternatives?.[0];
      const transcript = String(alt?.transcript ?? '').trim();
      const confidence = Number(alt?.confidence ?? 0);
      const detectedLanguage = String(
        ch0?.detected_language || alt?.languages?.[0] || (langParam === 'multi' ? 'en' : langParam),
      );
      return {
        ok: transcript.length > 0,
        source: 'deepgram',
        transcript,
        confidence,
        detectedLanguage,
        record: {
          ...recordBase,
          status: transcript.length > 0 ? 'success' : 'error',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: transcript.length > 0 ? null : 'No speech detected in audio clip.',
        },
      };
    } catch (err) {
      return {
        ok: false,
        source: 'fallback',
        transcript: '',
        confidence: 0,
        detectedLanguage: langParam === 'multi' ? 'en' : langParam,
        record: {
          ...recordBase,
          status: 'error',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: err instanceof Error ? err.message : 'Live Sprite Deepgram STT failed',
        },
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.config.timeoutMs ?? 25_000);
  try {
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': safeMime },
      body: new Uint8Array(params.audioBuffer),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 240);
      return {
        ok: false,
        source: 'fallback',
        transcript: '',
        confidence: 0,
        detectedLanguage: langParam === 'multi' ? 'en' : langParam,
        record: {
          ...recordBase,
          status: 'error',
          latencyMs,
          tokenUsage: null,
          errorMessage: `Deepgram STT Gateway HTTP ${res.status}: ${errText}`,
        },
      };
    }
    const data = (await res.json()) as {
      results?: {
        channels?: Array<{
          detected_language?: string;
          alternatives?: Array<{ transcript?: string; confidence?: number; languages?: string[] }>;
        }>;
      };
    };
    const ch0 = data.results?.channels?.[0];
    const alt = ch0?.alternatives?.[0];
    const transcript = String(alt?.transcript ?? '').trim();
    const confidence = Number(alt?.confidence ?? 0);
    const detectedLanguage = String(
      ch0?.detected_language || alt?.languages?.[0] || (langParam === 'multi' ? 'en' : langParam),
    );
    return {
      ok: transcript.length > 0,
      source: 'deepgram',
      transcript,
      confidence,
      detectedLanguage,
      record: {
        ...recordBase,
        status: transcript.length > 0 ? 'success' : 'error',
        latencyMs,
        tokenUsage: null,
        errorMessage: transcript.length > 0 ? null : 'No speech detected in audio clip.',
      },
    };
  } catch (err) {
    return {
      ok: false,
      source: 'fallback',
      transcript: '',
      confidence: 0,
      detectedLanguage: langParam === 'multi' ? 'en' : langParam,
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: err instanceof Error ? err.message : 'Deepgram STT request failed',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
