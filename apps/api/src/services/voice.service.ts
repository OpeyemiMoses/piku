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
import { recordConnectorCalls } from './memory-brain.service.js';

const execFileAsync = promisify(execFile);

// Calm, unhurried base voices for local macOS pre-slowed varispeed synthesis
// Calm tempo (~112-120 wpm) x varispeed -> natural, relaxed speech!
const LOCAL_MAC_BASE_VOICE: Record<string, { voice: string; slowWpm: number }> = {
  easter_bunny: { voice: 'Shelley (English (US))', slowWpm: 114 },
  mythical_unicorn: { voice: 'Flo (English (UK))', slowWpm: 114 },
  dragon_lava: { voice: 'Eddy (English (US))', slowWpm: 114 },
  diamond_fox: { voice: 'Sandy (English (UK))', slowWpm: 116 },
  galaxy_cat: { voice: 'Shelley (English (UK))', slowWpm: 116 },
  cloud_pup: { voice: 'Flo (English (US))', slowWpm: 112 },
  elf_fawn: { voice: 'Sandy (English (US))', slowWpm: 116 },
  yeti_snow: { voice: 'Reed (English (US))', slowWpm: 120 },
  moss_bear: { voice: 'Rocko (English (US))', slowWpm: 120 },
  ocean_otter: { voice: 'Eddy (English (UK))', slowWpm: 114 },
  honey_panda: { voice: 'Shelley (English (US))', slowWpm: 114 },
  ancient_griffin: { voice: 'Reed (English (UK))', slowWpm: 118 },
};

const localWavCache = new Map<string, string>();
const MAX_LOCAL_WAV_CACHE = 40;

async function synthesizeLocalPreSlowedWav(speciesSlug: string, text: string, rateScale = 1.0): Promise<string | null> {
  // Never shell out to macOS `say` inside automated test runners or non-macOS containers
  if (process.platform !== 'darwin' || process.env.VITEST || process.env.NODE_ENV === 'test') {
    return null;
  }
  const clean = sanitizeTextForSpeech(text).slice(0, 480);
  if (!clean) return null;

  const cfg = LOCAL_MAC_BASE_VOICE[speciesSlug] ?? LOCAL_MAC_BASE_VOICE.easter_bunny;
  const wpm = Math.max(92, Math.min(142, Math.round(cfg.slowWpm * rateScale)));
  const cacheKey = `${cfg.voice}:${wpm}:${clean}`;
  const cached = localWavCache.get(cacheKey);
  if (cached) return cached;

  const tmpPath = path.join(os.tmpdir(), `piku_tts_${crypto.randomUUID()}.wav`);
  try {
    await execFileAsync(
      '/usr/bin/say',
      ['-v', cfg.voice, '-r', String(wpm), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', tmpPath, clean],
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
  const localWavB64 = await synthesizeLocalPreSlowedWav(
    res.voiceProfile.speciesSlug,
    params.text,
    res.emotionRateScale,
  );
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
  {
    id: 'home',
    name: 'Home Sanctuary',
    pattern: /\b(home|house|sanctuary|cottage|my room|back home|go back|casa|maison|zuhause)\b/i,
  },
  { id: 'park', name: 'Sunbeam Park', pattern: /\b(park|sunbeam|sun beam|picnic|parque|parc)\b/i },
  { id: 'forest', name: 'Mosslight Forest', pattern: /\b(forest|mosslight|moss light|woods|trees|bosque|for[eê]t)\b/i },
  {
    id: 'marketplace',
    name: 'Bramble Market',
    pattern: /\b(bramble|market|marketplace|post office|mercado|march[eé])\b/i,
  },
  { id: 'arcade', name: 'Starlight Arcade', pattern: /\b(arcade|starlight arcade|star light|radio|games|juego)\b/i },
  { id: 'city', name: 'Lantern Plaza', pattern: /\b(city|plaza|lantern|town|ciudad|ville)\b/i },
  { id: 'beach', name: 'Tideglass Beach', pattern: /\b(beach|ocean|sea|tideglass|tide glass|shore|playa|plage)\b/i },
  { id: 'cafe', name: 'Whisker Cafe', pattern: /\b(cafe|caf[eé]|coffee|whisker|tea)\b/i },
  { id: 'garden', name: 'Starlight Garden', pattern: /\b(garden|flowers|pond|jard[ií]n|jardin)\b/i },
  { id: 'bakery', name: 'Warm Bakery', pattern: /\b(bakery|bread|pastry|cake|panader[ií]a|boulangerie)\b/i },
  {
    id: 'observatory',
    name: 'Stargazer Observatory',
    pattern: /\b(observatory|stargazer|star gazer|stars|telescope|skyport|observatorio)\b/i,
  },
  { id: 'workshop', name: 'Craft Workshop', pattern: /\b(workshop|craft bench|crafting|taller|atelier)\b/i },
];

export function parseVoiceCommandIntent(
  transcript: string,
  companionName: string,
  detectedLanguage = 'en',
): ParsedVoiceCommand {
  const clean = transcript.trim();
  const normalized = clean
    .toLowerCase()
    .replace(/[.,!?;:'"()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lang = detectedLanguage.slice(0, 2).toLowerCase();

  // 1. Read diary aloud
  if (/\b(read|listen|hear)\b.*\b(diary|journal|entry|page)\b|\b(leer|lire).*(diario|journal)\b/i.test(normalized)) {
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
  if (/\b(take|snap|capture)\b.*\b(photo|picture|pic|selfie|snapshot)\b|\b(foto|camera|c[aá]mara)\b/i.test(normalized)) {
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

  // 3. Explicit Return Home commands (checked early so "go back home", "back home", "take me home", "home" ALWAYS work!)
  if (
    /^(home|go home|go back home|back home|return home|take me home|come home|head home|go back|leave|exit|my house|my room|casa|maison)$/i.test(
      normalized,
    ) ||
    /\b(go back home|back home|return home|go home|take me home|head home|back to my house|back to my room|back to home|back to sanctuary|go back to sanctuary)\b/i.test(
      normalized,
    )
  ) {
    return {
      type: 'travel',
      target: 'home',
      label: 'Return to Home Sanctuary',
      spokenAck:
        lang === 'es'
          ? `Volviendo a casita ahora mismo!`
          : lang === 'fr'
            ? `On rentre a la maison tout de suite!`
            : `Heading right back home to our cozy sanctuary!`,
    };
  }

  // 4. Care: Feed / Eat
  if (/\b(feed|eat|snack|berry|berries|hungry|food|breakfast|lunch|dinner|comer|comida|manger|essen)\b/i.test(normalized)) {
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

  // 5. Care: Sleep / Nap / Bed
  if (/\b(sleep|nap|bed|rest|tired|bedtime|dormir|siesta|cama|dodo|schlafen)\b/i.test(normalized)) {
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

  // 6. Care: Play / Ball / Pet / Cuddle / Comfort
  if (/\b(play|ball|toy|cuddle|pet|hug|cheer|comfort|jugar|jouer|spielen)\b/i.test(normalized)) {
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

  // 7. Care: Clean / Wash / Bath
  if (/\b(bath|wash|clean|shower|groom|ba[nñ]o|limpiar|laver)\b/i.test(normalized)) {
    return {
      type: 'care_clean',
      target: 'clean',
      label: `Freshen Up ${companionName}`,
      spokenAck: `Time to freshen up! Sparkly clean fur coming right up!`,
    };
  }

  // 8. Travel to any 3D world or return home
  for (const dest of DEST_VOICE_MATCHERS) {
    if (dest.pattern.test(normalized)) {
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

  // 9. Friends / Check who is online
  if (/\b(friend|friends|visit|online|amigos|amis|freunde)\b/i.test(normalized)) {
    return {
      type: 'check_friends',
      target: 'friends',
      label: 'Open Friends & Online Players',
      spokenAck: `Let us check who is online and see what our friends are up to!`,
    };
  }

  // 10. Navigation tabs (diary, closet/shop/bazaar, explore, settings)
  if (/\b(diary|journal|book|diario)\b/i.test(normalized)) {
    return {
      type: 'open_tab',
      target: 'diary',
      label: 'Open Diary',
      spokenAck: `Opening my fantasy diary book for you!`,
    };
  }
  if (/\b(closet|shop|store|buy|sell|bazaar|clothes|outfit|wardrobe|furniture|inventory|collection|pantry|tienda|boutique)\b/i.test(normalized)) {
    return {
      type: 'open_tab',
      target: 'closet',
      label: 'Open Shop, Bazaar & Collection',
      spokenAck: `Opening our closet, shop, and bazaar right now!`,
    };
  }
  if (/\b(explore|map|world|worlds|explorar)\b/i.test(normalized)) {
    return {
      type: 'open_tab',
      target: 'explore',
      label: 'Open Explore Map',
      spokenAck: `Pulling up the world map! Where should we explore next?`,
    };
  }
  if (/\b(settings|preferences|volume|audio|captions|subtitles|ajustes|param[eè]tres)\b/i.test(normalized)) {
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
