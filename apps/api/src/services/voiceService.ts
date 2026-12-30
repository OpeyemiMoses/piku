import type { DbClient } from '@piku/db';
import type { DeepgramVoiceStatus } from '@piku/shared';
import {
  SPECIES_VOICE_PROFILES,
  buildDeepgramGatewayUrl,
  loadDeepgramConfigFromEnv,
  resolveSpeciesVoiceProfile,
  synthesizeCompanionSpeech,
  transcribePlayerVoiceNote,
} from '@piku/sprite-runtime';
import { recordConnectorCalls } from './memoryBrainService.js';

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
  return res;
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
