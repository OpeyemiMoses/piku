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
    language?: string;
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
    language: params.language,
    config,
  });
  await recordConnectorCalls(db, [res.record]);
  return res;
}

export interface ParsedVoiceCommand {
  type:
    | 'care_feed'
    | 'care_sleep'
    | 'care_play'
    | 'care_clean'
    | 'travel'
    | 'open_tab'
    | 'read_diary'
    | 'take_photo'
    | 'check_friends'
    | 'chat';
  target?: string;
  label: string;
  spokenAck: string;
}

const DEST_VOICE_MATCHERS: Array<{ id: string; name: string; pattern: RegExp }> = [
  { id: 'home', name: 'Home Sanctuary', pattern: /\b(home|house|sanctuary|cottage|room|back home|casa|maison)\b/i },
  { id: 'park', name: 'Sunbeam Park', pattern: /\b(park|sunbeam|picnic|parque|parc)\b/i },
  { id: 'forest', name: 'Mosslight Forest', pattern: /\b(forest|mosslight|woods|trees|bosque|for[eê]t)\b/i },
  { id: 'marketplace', name: 'Bramble Market', pattern: /\b(market|bramble|bazaar|post office|mercado|march[eé])\b/i },
  { id: 'arcade', name: 'Starlight Arcade', pattern: /\b(arcade|starlight|radio|games|juego)\b/i },
  { id: 'city', name: 'Lantern Plaza', pattern: /\b(city|plaza|lantern|town|ciudad|ville)\b/i },
  { id: 'beach', name: 'Tideglass Beach', pattern: /\b(beach|ocean|sea|tideglass|shore|playa|plage)\b/i },
  { id: 'cafe', name: 'Whisker Cafe', pattern: /\b(cafe|caf[eé]|coffee|whisker|tea)\b/i },
  { id: 'garden', name: 'Starlight Garden', pattern: /\b(garden|flowers|pond|jard[ií]n|jardin)\b/i },
  { id: 'bakery', name: 'Warm Bakery', pattern: /\b(bakery|bread|pastry|cake|panader[ií]a|boulangerie)\b/i },
  { id: 'observatory', name: 'Stargazer Observatory', pattern: /\b(observatory|stars|telescope|skyport|observatorio)\b/i },
  { id: 'workshop', name: 'Craft Workshop', pattern: /\b(workshop|craft|bench|taller|atelier)\b/i },
];

export function parseVoiceCommandIntent(
  transcript: string,
  companionName: string,
  detectedLanguage = 'en',
): ParsedVoiceCommand {
  const clean = transcript.trim();
  const lower = clean.toLowerCase();
  const lang = detectedLanguage.slice(0, 2).toLowerCase();

  // 1. Read diary aloud
  if (/\b(read|listen|hear)\b.*\b(diary|journal|entry|page)\b|\b(leer|lire).*(diario|journal)\b/i.test(lower)) {
    return {
      type: 'read_diary',
      target: 'diary',
      label: 'Read Latest Diary Aloud',
      spokenAck:
        lang === 'es'
          ? `Abriendo mi diario para leertelo ahora mismo!`
          : lang === 'fr'
            ? `J'ouvre mon journal pour te le lire tout de suite!`
            : `Opening my diary right now so I can read my latest page to you!`,
    };
  }

  // 2. Take a photo
  if (/\b(take|snap|capture)\b.*\b(photo|picture|pic|selfie|snapshot)\b|\b(foto|camera|c[aá]mara)\b/i.test(lower)) {
    return {
      type: 'take_photo',
      target: 'camera',
      label: 'Snap a Photo',
      spokenAck:
        lang === 'es'
          ? `Sonriendo para la camara! Vamos a tomar una foto!`
          : lang === 'fr'
            ? `Ouistiti! Je pose pour la photo!`
            : `Say cheese! Getting ready to snap a cozy picture!`,
    };
  }

  // 3. Care: Feed / Eat
  if (/\b(feed|eat|snack|berry|berries|hungry|food|breakfast|lunch|dinner|comer|comida|manger|essen)\b/i.test(lower)) {
    return {
      type: 'care_feed',
      target: 'feed',
      label: `Feed ${companionName}`,
      spokenAck:
        lang === 'es'
          ? `Mmm si! Voy directo a buscar algo rico para comer!`
          : lang === 'fr'
            ? `Miam! Je cours manger un bon snack tout de suite!`
            : `Yay, snack time! Heading right over to grab a bite!`,
    };
  }

  // 4. Care: Sleep / Nap / Bed
  if (/\b(sleep|nap|bed|rest|tired|bedtime|dormir|siesta|cama|dodo|schlafen)\b/i.test(lower)) {
    return {
      type: 'care_sleep',
      target: 'rest',
      label: `Tuck ${companionName} Into Bed`,
      spokenAck:
        lang === 'es'
          ? `Que rico, me voy a acurrucar en mi camita para una siesta!`
          : lang === 'fr'
            ? `Bonne idee, je vais faire une petite sieste bien au chaud!`
            : `Ooh, a cozy nap sounds perfect. Curling up in bed now!`,
    };
  }

  // 5. Care: Play / Ball / Pet / Cuddle / Comfort
  if (/\b(play|ball|toy|cuddle|pet|hug|cheer|comfort|jugar|jouer|spielen)\b/i.test(lower)) {
    return {
      type: 'care_play',
      target: 'play',
      label: `Play with ${companionName}`,
      spokenAck:
        lang === 'es'
          ? `Siii, a jugar! Me encanta pasar este rato contigo!`
          : lang === 'fr'
            ? `Oui, allons jouer ensemble!`
            : `Woohoo, playtime! Let us bounce around and have some fun!`,
    };
  }

  // 6. Care: Clean / Wash / Bath
  if (/\b(bath|wash|clean|shower|groom|ba[nñ]o|limpiar|laver)\b/i.test(lower)) {
    return {
      type: 'care_clean',
      target: 'clean',
      label: `Freshen Up ${companionName}`,
      spokenAck: `Time to freshen up! Sparkly clean fur coming right up!`,
    };
  }

  // 7. Travel to any 3D world or return home
  const wantsTravel = /\b(go|travel|explore|visit|walk|head|fly|return|back|ir|explorar|aller|visiter)\b/i.test(lower);
  for (const dest of DEST_VOICE_MATCHERS) {
    if (dest.pattern.test(lower) && (wantsTravel || dest.id !== 'home' || /\b(return home|go home|back home)\b/i.test(lower))) {
      return {
        type: 'travel',
        target: dest.id,
        label: `Travel to ${dest.name}`,
        spokenAck:
          dest.id === 'home'
            ? `Heading right back home to our cozy sanctuary!`
            : `Adventure time! Packing my satchel and heading over to ${dest.name}!`,
      };
    }
  }

  // 8. Friends / Check who is online
  if (/\b(friend|friends|visit|online|amigos|amis|freunde)\b/i.test(lower)) {
    return {
      type: 'check_friends',
      target: 'friends',
      label: 'Open Friends & Online Players',
      spokenAck: `Let us check who is online and see what our friends are up to!`,
    };
  }

  // 9. Navigation tabs (diary, closet/shop, explore, settings)
  if (/\b(diary|journal|book|diario)\b/i.test(lower)) {
    return {
      type: 'open_tab',
      target: 'diary',
      label: 'Open Diary',
      spokenAck: `Opening my fantasy diary book for you!`,
    };
  }
  if (/\b(closet|shop|store|buy|clothes|outfit|furniture|inventory|collection|tienda|boutique)\b/i.test(lower)) {
    return {
      type: 'open_tab',
      target: 'closet',
      label: 'Open Shop & Collection',
      spokenAck: `Opening our closet, shop, and collection right now!`,
    };
  }
  if (/\b(explore|map|world|worlds|explorar)\b/i.test(lower)) {
    return {
      type: 'open_tab',
      target: 'explore',
      label: 'Open Explore Map',
      spokenAck: `Pulling up the world map! Where should we explore next?`,
    };
  }
  if (/\b(settings|preferences|volume|audio|captions|subtitles|ajustes|param[eè]tres)\b/i.test(lower)) {
    return {
      type: 'open_tab',
      target: 'settings',
      label: 'Open Settings',
      spokenAck: `Opening your settings page right away!`,
    };
  }

  return {
    type: 'chat',
    label: `Chat with ${companionName}`,
    spokenAck: '',
  };
}
