import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CompanionVoiceProfile, ConnectorCallRecord } from '@piku/shared';

const execFileAsync = promisify(execFile);

export interface DeepgramConnectorConfig {
  provider: 'deepgram';
  connectionId: string;
  gatewayBaseUrl: string;
  sttModel: string;
  spriteExecName?: string;
  timeoutMs?: number;
}

// 12 bespoke Alvin & the Chipmunks / Chipettes companion voice profiles!
// Every species pairs a verified Deepgram Aura-2 English voice with authentic tape-style
// varispeed Chipmunk formant + pitch shifting (+5.0 to +8.2 semitones) while keeping
// every single spoken English word 100% crystal-clear and easy to understand!
export const SPECIES_VOICE_PROFILES: Record<string, CompanionVoiceProfile> = {
  easter_bunny: {
    speciesSlug: 'easter_bunny',
    personaName: 'Brittany Bunny Chipmunk',
    voiceStyle: 'Bright, bubbly, sweet Chipette voice (+7.2 st)',
    deepgramModel: 'aura-2-phoebe-en',
    pitchSemitones: 7.2,
    speakingRate: 1.04,
    formantBrightHz: 2900,
    warmthGainDb: 3.0,
    airSparkleDb: 1.5,
    chirpNotesHz: [523, 659, 784],
    chirpWave: 'sine',
  },
  mythical_unicorn: {
    speciesSlug: 'mythical_unicorn',
    personaName: 'Royal Sparkle Chipette',
    voiceStyle: 'Cheerful, sparkling high Chipette voice (+7.0 st)',
    deepgramModel: 'aura-2-aurora-en',
    pitchSemitones: 7.0,
    speakingRate: 1.02,
    formantBrightHz: 3100,
    warmthGainDb: 2.8,
    airSparkleDb: 2.0,
    chirpNotesHz: [587, 740, 880],
    chirpWave: 'sine',
  },
  dragon_lava: {
    speciesSlug: 'dragon_lava',
    personaName: 'Alvin Ember Chipmunk',
    voiceStyle: 'Cheeky, energetic classic Alvin voice (+7.6 st)',
    deepgramModel: 'aura-2-thalia-en',
    pitchSemitones: 7.6,
    speakingRate: 1.06,
    formantBrightHz: 2650,
    warmthGainDb: 3.4,
    airSparkleDb: 1.4,
    chirpNotesHz: [392, 494, 587],
    chirpWave: 'triangle',
  },
  diamond_fox: {
    speciesSlug: 'diamond_fox',
    personaName: 'Jeanette Frost Chipette',
    voiceStyle: 'Sweet, clever, crisp Jeanette voice (+6.6 st)',
    deepgramModel: 'aura-2-iris-en',
    pitchSemitones: 6.6,
    speakingRate: 1.02,
    formantBrightHz: 3000,
    warmthGainDb: 2.6,
    airSparkleDb: 1.8,
    chirpNotesHz: [659, 784, 988],
    chirpWave: 'sine',
  },
  galaxy_cat: {
    speciesSlug: 'galaxy_cat',
    personaName: 'Velvet Star Chipette',
    voiceStyle: 'Soft, melodic dreamy Chipette voice (+6.2 st)',
    deepgramModel: 'aura-2-luna-en',
    pitchSemitones: 6.2,
    speakingRate: 1.0,
    formantBrightHz: 2600,
    warmthGainDb: 3.6,
    airSparkleDb: 1.6,
    chirpNotesHz: [440, 554, 659],
    chirpWave: 'sine',
  },
  cloud_pup: {
    speciesSlug: 'cloud_pup',
    personaName: 'Eleanor Cloud Chipmunk',
    voiceStyle: 'Super-cute, giggly high Eleanor voice (+8.2 st)',
    deepgramModel: 'aura-2-callista-en',
    pitchSemitones: 8.2,
    speakingRate: 1.06,
    formantBrightHz: 3150,
    warmthGainDb: 2.8,
    airSparkleDb: 1.8,
    chirpNotesHz: [587, 784, 932],
    chirpWave: 'sine',
  },
  elf_fawn: {
    speciesSlug: 'elf_fawn',
    personaName: 'Meadow Sweet Chipette',
    voiceStyle: 'Gentle, sunny woodland Chipette voice (+6.8 st)',
    deepgramModel: 'aura-2-cora-en',
    pitchSemitones: 6.8,
    speakingRate: 1.01,
    formantBrightHz: 2800,
    warmthGainDb: 3.2,
    airSparkleDb: 1.6,
    chirpNotesHz: [494, 622, 740],
    chirpWave: 'sine',
  },
  yeti_snow: {
    speciesSlug: 'yeti_snow',
    personaName: 'Theodore Snow Chipmunk',
    voiceStyle: 'Round, warm, lovable Theodore voice (+5.2 st)',
    deepgramModel: 'aura-2-helena-en',
    pitchSemitones: 5.2,
    speakingRate: 0.99,
    formantBrightHz: 2250,
    warmthGainDb: 4.4,
    airSparkleDb: 1.0,
    chirpNotesHz: [330, 415, 494],
    chirpWave: 'triangle',
  },
  moss_bear: {
    speciesSlug: 'moss_bear',
    personaName: 'Cozy Theodore Cub',
    voiceStyle: 'Sweet, chubby-cheeked warm Theodore voice (+5.0 st)',
    deepgramModel: 'aura-2-apollo-en',
    pitchSemitones: 5.0,
    speakingRate: 0.98,
    formantBrightHz: 2150,
    warmthGainDb: 4.6,
    airSparkleDb: 0.9,
    chirpNotesHz: [294, 370, 440],
    chirpWave: 'triangle',
  },
  ocean_otter: {
    speciesSlug: 'ocean_otter',
    personaName: 'Splashy Alvin Chipmunk',
    voiceStyle: 'Playful, bubbly upbeat Alvin-style voice (+7.1 st)',
    deepgramModel: 'aura-2-andromeda-en',
    pitchSemitones: 7.1,
    speakingRate: 1.05,
    formantBrightHz: 2850,
    warmthGainDb: 3.0,
    airSparkleDb: 1.6,
    chirpNotesHz: [523, 698, 880],
    chirpWave: 'sine',
  },
  honey_panda: {
    speciesSlug: 'honey_panda',
    personaName: 'Bakery Joy Chipette',
    voiceStyle: 'Upbeat, sweet, cheerful Chipette voice (+7.4 st)',
    deepgramModel: 'aura-2-asteria-en',
    pitchSemitones: 7.4,
    speakingRate: 1.04,
    formantBrightHz: 2750,
    warmthGainDb: 3.4,
    airSparkleDb: 1.5,
    chirpNotesHz: [466, 587, 698],
    chirpWave: 'sine',
  },
  ancient_griffin: {
    speciesSlug: 'ancient_griffin',
    personaName: 'Simon Owl Chipmunk',
    voiceStyle: 'Articulate, clever classic Simon voice (+5.9 st)',
    deepgramModel: 'aura-2-orion-en',
    pitchSemitones: 5.9,
    speakingRate: 1.01,
    formantBrightHz: 2450,
    warmthGainDb: 3.8,
    airSparkleDb: 1.4,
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
  emotionPitchDelta: number;
  emotionRateScale: number;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const voiceProfile = resolveSpeciesVoiceProfile(params.speciesSlug);
  const cleanText = sanitizeTextForSpeech(params.text);
  const speakPath = `v1/speak?model=${encodeURIComponent(voiceProfile.deepgramModel)}&encoding=mp3`;
  const gatewayUrl = buildDeepgramGatewayUrl(params.config, speakPath);

  const em = String(params.emotion ?? 'happy').toLowerCase();
  const emotionPitchDelta =
    em === 'excited' || em === 'proud' ? 0.45 : em === 'tired' || em === 'sad' ? -0.45 : 0;
  const emotionRateScale =
    em === 'excited' ? 1.05 : em === 'tired' || em === 'relaxed' ? 0.94 : 1.0;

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
  config: DeepgramConnectorConfig;
}): Promise<{
  ok: boolean;
  source: 'deepgram' | 'fallback';
  transcript: string;
  confidence: number;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const listenPath = `v1/listen?model=${encodeURIComponent(params.config.sttModel)}&smart_format=true&punctuate=true&language=en`;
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
      const b64Audio = params.audioBuffer.toString('base64');
      const { stdout } = await execFileAsync(
        'sprite',
        [
          'exec',
          '-s',
          params.config.spriteExecName,
          '--',
          'bash',
          '-c',
          `echo ${b64Audio} | base64 -d | curl -fsS -X POST '${gatewayUrl}' -H 'Content-Type: ${safeMime}' --data-binary @-`,
        ],
        { timeout: params.config.timeoutMs ?? 30_000, maxBuffer: 4 * 1024 * 1024 },
      );
      const jsonStart = stdout.indexOf('{');
      const data = JSON.parse(jsonStart >= 0 ? stdout.slice(jsonStart) : stdout) as {
        results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }> };
      };
      const alt = data.results?.channels?.[0]?.alternatives?.[0];
      const transcript = String(alt?.transcript ?? '').trim();
      const confidence = Number(alt?.confidence ?? 0);
      return {
        ok: transcript.length > 0,
        source: 'deepgram',
        transcript,
        confidence,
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
      results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }> };
    };
    const alt = data.results?.channels?.[0]?.alternatives?.[0];
    const transcript = String(alt?.transcript ?? '').trim();
    const confidence = Number(alt?.confidence ?? 0);
    return {
      ok: transcript.length > 0,
      source: 'deepgram',
      transcript,
      confidence,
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
