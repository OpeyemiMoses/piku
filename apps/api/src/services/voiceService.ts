import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DbClient } from '@piku/db';
import type { DeepgramVoiceStatus } from '@piku/shared';
import {
  SPECIES_VOICE_PROFILES,
  buildDeepgramGatewayUrl,
  loadDeepgramConfigFromEnv,
  resolveSpeciesVoiceProfile,
  sanitizeTextForSpeech,
  synthesizeCompanionSpeech,
  transcribePlayerVoiceNote,
} from '@piku/sprite-runtime';
import { recordConnectorCalls } from './memoryBrainService.js';

const execFileAsync = promisify(execFile);

// Distinct, clear base voices for local macOS pre-slowed easygoing Chipmunk varispeed synthesis
// Relaxed tempo (~126-138 wpm) x varispeed (1.20x-1.36x) -> ~160-174 wpm natural, easygoing speech!
const LOCAL_MAC_BASE_VOICE: Record<string, { voice: string; slowWpm: number }> = {
  easter_bunny: { voice: 'Shelley (English (US))', slowWpm: 128 },
  mythical_unicorn: { voice: 'Flo (English (UK))', slowWpm: 128 },
  dragon_lava: { voice: 'Eddy (English (US))', slowWpm: 128 },
  diamond_fox: { voice: 'Sandy (English (UK))', slowWpm: 130 },
  galaxy_cat: { voice: 'Shelley (English (UK))', slowWpm: 130 },
  cloud_pup: { voice: 'Flo (English (US))', slowWpm: 124 },
  elf_fawn: { voice: 'Sandy (English (US))', slowWpm: 130 },
  yeti_snow: { voice: 'Reed (English (US))', slowWpm: 136 },
  moss_bear: { voice: 'Rocko (English (US))', slowWpm: 136 },
  ocean_otter: { voice: 'Eddy (English (UK))', slowWpm: 128 },
  honey_panda: { voice: 'Shelley (English (US))', slowWpm: 128 },
  ancient_griffin: { voice: 'Reed (English (UK))', slowWpm: 134 },
};

const localWavCache = new Map<string, string>();
const MAX_LOCAL_WAV_CACHE = 40;

async function synthesizeLocalPreSlowedWav(speciesSlug: string, text: string): Promise<string | null> {
  // Never shell out to macOS `say` inside automated test runners or non-macOS containers
  if (process.platform !== 'darwin' || process.env.VITEST || process.env.NODE_ENV === 'test') {
    return null;
  }
  const clean = sanitizeTextForSpeech(text).slice(0, 480);
  if (!clean) return null;

  const cfg = LOCAL_MAC_BASE_VOICE[speciesSlug] ?? LOCAL_MAC_BASE_VOICE.easter_bunny;
  const cacheKey = `${cfg.voice}:${cfg.slowWpm}:${clean}`;
  const cached = localWavCache.get(cacheKey);
  if (cached) return cached;

  const tmpPath = path.join(os.tmpdir(), `piku_tts_${crypto.randomUUID()}.wav`);
  try {
    await execFileAsync(
      '/usr/bin/say',
      ['-v', cfg.voice, '-r', String(cfg.slowWpm), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', tmpPath, clean],
      { timeout: 14_000 },
    );
    const wavBytes = await fs.readFile(tmpPath);
    const b64 = wavBytes.toString('base64');
    if (localWavCache.size >= MAX_LOCAL_WAV_CACHE) {
      const oldestKey = localWavCache.keys().next().value;
      if (oldestKey) localWavCache.delete(oldestKey);
    }
    localWavCache.set(cacheKey, b64);
    return b64;
  } catch {
    return null;
  } finally {
    await fs.unlink(tmpPath).catch(() => {});
  }
}

export async function getDeepgramVoiceStatus(
  db: DbClient,
  companionId: string,
  speciesSlug: string,
): Promise<{
  status: DeepgramVoiceStatus;
  recentCalls: Array<Record<string, unknown>>;
}> {
  const config = loadDeepgramConfigFromEnv();
  const activeVoice = resolveSpeciesVoiceProfile(speciesSlug);
  const callsRes = await db.query<Record<string, unknown>>(
    `SELECT * FROM connector_call_records
     WHERE companion_id = $1 AND provider = 'deepgram'
     ORDER BY created_at DESC LIMIT 12`,
    [companionId],
  );

  return {
    status: {
      configured: Boolean(config.connectionId),
      provider: 'deepgram',
      connectionId: config.connectionId || 'unconfigured',
      sttModel: config.sttModel,
      gatewayUrlPreview: buildDeepgramGatewayUrl(config, `v1/speak?model=${activeVoice.deepgramModel}`),
      activeVoice,
      allVoices: Object.values(SPECIES_VOICE_PROFILES),
    },
    recentCalls: callsRes.rows,
  };
}

export async function speakAsCompanion(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    speciesSlug: string;
    text: string;
    emotion?: string;
  },
) {
  const config = loadDeepgramConfigFromEnv();
  const res = await synthesizeCompanionSpeech({
    companionId: params.companionId,
    spriteId: params.spriteId,
    speciesSlug: params.speciesSlug,
    text: params.text,
    emotion: params.emotion,
    config,
  });
  await recordConnectorCalls(db, [res.record]);

  if (res.ok && res.audioBase64) {
    return { ...res, preSlowedForChipmunk: false };
  }

  // Local dev studio Chipmunk fallback: synthesize clear pre-slowed spoken English WAV
  // so Web Audio varispeed shifts BOTH pitch & formants into authentic Alvin & the Chipmunks voices!
  const localWavB64 = await synthesizeLocalPreSlowedWav(res.voiceProfile.speciesSlug, params.text);
  if (localWavB64) {
    return {
      ...res,
      ok: true,
      source: 'local_chipmunk_tts' as const,
      audioBase64: localWavB64,
      mimeType: 'audio/wav',
      preSlowedForChipmunk: true,
    };
  }

  return { ...res, preSlowedForChipmunk: false };
}

export async function transcribeVoiceNote(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    audioBase64: string;
    mimeType: string;
  },
) {
  const config = loadDeepgramConfigFromEnv();
  const cleaned = params.audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
  const audioBuffer = Buffer.from(cleaned, 'base64');
  if (audioBuffer.length === 0 || audioBuffer.length > 12 * 1024 * 1024) {
    throw new Error('AUDIO_SIZE_INVALID');
  }
  const res = await transcribePlayerVoiceNote({
    companionId: params.companionId,
    spriteId: params.spriteId,
    audioBuffer,
    mimeType: params.mimeType,
    config,
  });
  await recordConnectorCalls(db, [res.record]);
  return res;
}
