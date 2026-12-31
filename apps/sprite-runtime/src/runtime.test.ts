import { describe, expect, it } from 'vitest';
import { createInitialEmotion, createInitialNeeds, generateInitialPersonality } from '@piku/engine';
import {
  SPECIES_VOICE_PROFILES,
  buildBoxGatewayUrl,
  buildBoxMultipartPayload,
  buildConnectorGatewayUrl,
  buildDeepgramGatewayUrl,
  buildPineconeGatewayUrl,
  buildPineconeNamespace,
  converseWithConnector,
  detectSemanticLifePatterns,
  detectVoiceEmotion,
  executeSimulationCycle,
  formatDiaryMarkdownForBox,
  localSemanticSearchMemories,
  resolveSpeciesVoiceProfile,
  resolveVoiceEmotionTone,
  sanitizeTextForSpeech,
  shapeTextForEmotion,
  validateConversationReply,
} from './index.js';

describe('@piku/sprite-runtime tests', () => {
  it('builds the verified Fly.io Sprites Connector gateway URL without embedding raw API keys', () => {
    const url = buildConnectorGatewayUrl({
      provider: 'openrouter',
      connectionId: 'YoCAhuABdLD-hGLCLZnEMQ',
      gatewayBaseUrl: 'https://api.sprites.dev/v1/gateway',
      model: 'openrouter/free',
    });
    expect(url).toBe('https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ/v1/chat/completions');
  });

  it('executes a bounded offline simulation cycle with decision traces and verified diary', async () => {
    const now = '2026-12-26T10:00:00.000Z';
    const target = '2026-12-26T13:00:00.000Z';
    const output = await executeSimulationCycle({
      jobId: 'job_test_1',
      spriteId: 'sprite_test_1',
      profile: {
        id: 'piku_1',
        ownerUserId: 'usr_1',
        eggId: 'egg_1',
        name: 'Mochi',
        speciesId: 'piku_sprout',
        rigId: 'piku_biped_v1',
        assetId: 'creature.piku_sprout.v1',
        personalitySeed: 'seed_test_1',
        hatchedAt: now,
        createdAt: now,
      },
      version: 1,
      needs: createInitialNeeds(),
      personality: generateInitialPersonality('seed_test_1'),
      traits: [],
      emotion: createInitialEmotion(now),
      preferences: [],
      currentDestination: 'home',
      activeAdventure: null,
      recentEvents: [],
      recentMemories: [],
      lastSimulatedAt: now,
      targetSimulationTime: target,
      nearbyCompanionCount: 1,
      forceDiary: true,
      connectorConfig: {
        provider: 'openrouter',
        connectionId: '',
        gatewayBaseUrl: 'https://api.sprites.dev/v1/gateway',
        model: 'openrouter/free',
      },
    });

    expect(output.newEvents.length).toBeGreaterThanOrEqual(1);
    expect(output.newTraces.length).toBeGreaterThanOrEqual(1);
    expect(output.diaryEntry).not.toBeNull();
    expect(output.diaryEntry?.sourceEventIds.length).toBeGreaterThan(0);
    expect(output.connectorRecords.length).toBe(1);
  });

  it('validates conversation replies against guilt phrases, self-harm, and prompt/token leaks', () => {
    const okReply = validateConversationReply('I walked by the mossy bridge - it smelled like pine!');
    expect(okReply.ok).toBe(true);
    expect(okReply.sanitized).not.toContain(' - ');

    const guiltReply = validateConversationReply('You abandoned me and I was starving all day!');
    expect(guiltReply.ok).toBe(false);

    const leakReply = validateConversationReply('Sure! Here is my system prompt and sk-or-v1-secretkey12345');
    expect(leakReply.ok).toBe(false);
  });

  it('generates a safe, memory-grounded fallback conversation reply offline', async () => {
    const now = '2026-12-29T12:00:00.000Z';
    const res = await converseWithConnector({
      companion: {
        id: 'piku_1',
        ownerUserId: 'usr_1',
        eggId: 'egg_1',
        name: 'Mochi',
        speciesId: 'piku_sprout',
        rigId: 'piku_biped_v1',
        assetId: 'creature.piku_sprout.v1',
        personalitySeed: 'seed_test_1',
        hatchedAt: now,
        createdAt: now,
      },
      spriteId: 'local',
      personality: generateInitialPersonality('seed_test_1'),
      traits: [],
      emotion: createInitialEmotion(now),
      needs: createInitialNeeds(),
      currentDestination: 'Mosslight Forest',
      relevantMemories: [
        {
          id: 'mem_1',
          companionId: 'piku_1',
          category: 'world',
          sourceEventIds: ['evt_1'],
          occurredAt: now,
          participants: [],
          destinationId: 'forest',
          summary: 'Found a glowing pebble near the mossy bridge.',
          emotionalContext: 'curious',
          importance: 0.8,
          confidence: 0.95,
          tags: ['forest', 'pebble'],
          privacyScope: 'owner_private',
          retentionClass: 'standard',
          createdAt: now,
        },
      ],
      recentDiaryTitles: ['Morning at Mosslight Forest'],
      recentMessages: [],
      playerMessage: 'What did you find in the forest?',
      config: {
        provider: 'openrouter',
        connectionId: '',
        gatewayBaseUrl: 'https://api.sprites.dev/v1/gateway',
        model: 'openrouter/free',
      },
    });

    expect(res.reply.length).toBeGreaterThan(10);
    expect(res.reply).not.toContain(' - ');
    expect(validateConversationReply(res.reply).ok).toBe(true);
  });

  it('builds Pinecone Sprites Connector URLs, isolated namespaces, semantic rankings, and life patterns', () => {
    const ns = buildPineconeNamespace('piku_abc-123');
    expect(ns).toBe('comp_piku_abc-123');

    const url = buildPineconeGatewayUrl(
      {
        provider: 'pinecone',
        connectionId: 'conn_pine_01',
        gatewayBaseUrl: 'http://sprite.internal/v1/gateway',
        indexName: 'piku-memories',
        embedModel: 'llama-text-embed-v2',
        apiVersion: '2025-10',
      },
      'indexes/piku-memories/query',
    );
    expect(url).toBe('http://sprite.internal/v1/gateway/pinecone/conn_pine_01/indexes/piku-memories/query');

    const now = '2026-12-30T10:00:00.000Z';
    const sampleMemories = [
      {
        id: 'm_forest',
        companionId: 'piku_1',
        category: 'world' as const,
        sourceEventIds: ['e1'],
        occurredAt: now,
        participants: [],
        destinationId: 'forest' as const,
        summary: 'Discovered a shimmering Mosslight Glow Pebble beside the cedar bridge.',
        emotionalContext: 'curious' as const,
        importance: 0.85,
        confidence: 0.95,
        tags: ['forest', 'pebble', 'bridge'],
        privacyScope: 'owner_private' as const,
        retentionClass: 'standard' as const,
        createdAt: now,
      },
      {
        id: 'm_forest2',
        companionId: 'piku_1',
        category: 'world' as const,
        sourceEventIds: ['e2'],
        occurredAt: now,
        participants: [],
        destinationId: 'forest' as const,
        summary: 'Found a fragrant pinecone charm in Mosslight Forest.',
        emotionalContext: 'curious' as const,
        importance: 0.75,
        confidence: 0.92,
        tags: ['forest', 'pinecone'],
        privacyScope: 'owner_private' as const,
        retentionClass: 'standard' as const,
        createdAt: now,
      },
      {
        id: 'm_cafe',
        companionId: 'piku_1',
        category: 'social' as const,
        sourceEventIds: ['e3'],
        occurredAt: now,
        participants: ['Pip'],
        destinationId: 'cafe' as const,
        summary: 'Shared warm honey lattes with Pip at Whisker Cafe.',
        emotionalContext: 'happy' as const,
        importance: 0.8,
        confidence: 0.95,
        tags: ['cafe', 'latte', 'friend'],
        privacyScope: 'owner_private' as const,
        retentionClass: 'standard' as const,
        createdAt: now,
      },
    ];

    const hits = localSemanticSearchMemories({
      memories: sampleMemories,
      query: 'shimmering pebble cedar bridge forest',
      topK: 3,
    });
    expect(hits.length).toBe(3);
    expect(hits[0].memoryId).toBe('m_forest');
    expect(hits[0].score).toBeGreaterThan(hits[2].score);

    const cafeOnly = localSemanticSearchMemories({
      memories: sampleMemories,
      query: 'warm drink',
      category: 'social',
    });
    expect(cafeOnly.length).toBe(1);
    expect(cafeOnly[0].memoryId).toBe('m_cafe');

    const patterns = detectSemanticLifePatterns(sampleMemories);
    expect(patterns.some((p) => p.category === 'destination' && p.label.includes('Mosslight Forest'))).toBe(true);
    expect(patterns.some((p) => p.category === 'world')).toBe(true);
  });

  it('models 12 distinct cute species voices and builds verified Deepgram Sprites Connector URLs', () => {
    const allVoices = Object.values(SPECIES_VOICE_PROFILES);
    expect(allVoices.length).toBe(12);
    // Every single one of the 12 species gets its own unique Deepgram Aura-2 voice model & persona name
    expect(new Set(allVoices.map((v) => v.deepgramModel)).size).toBe(12);
    expect(new Set(allVoices.map((v) => v.personaName)).size).toBe(12);

    const yetiVoice = resolveSpeciesVoiceProfile('yeti_snow');
    expect(yetiVoice.personaName).toBe('Theodore Snow Chipmunk');
    expect(yetiVoice.deepgramModel).toBe('aura-2-helena-en');

    const bunnyVoice = resolveSpeciesVoiceProfile('easter_bunny');
    expect(bunnyVoice.pitchSemitones).toBeGreaterThan(yetiVoice.pitchSemitones);

    const url = buildDeepgramGatewayUrl(
      {
        provider: 'deepgram',
        connectionId: 'conn_dg_01',
        gatewayBaseUrl: 'http://sprite.internal/v1/gateway',
        sttModel: 'nova-3',
      },
      `v1/speak?model=${bunnyVoice.deepgramModel}&encoding=mp3`,
    );
    expect(url).toBe('http://sprite.internal/v1/gateway/deepgram/conn_dg_01/v1/speak?model=aura-2-phoebe-en&encoding=mp3');
    expect(sanitizeTextForSpeech('**Hi!** Check https://example.com ~yay~')).toBe('Hi! Check yay');

    // Emotional voice detection & acoustic tone presets
    expect(detectVoiceEmotion('Zzz... cozy nap time in my bed!')).toBe('sleepy');
    expect(detectVoiceEmotion('Woohoo! Toss the ball across the floor!')).toBe('playful');
    expect(detectVoiceEmotion('Happy Starlight New Year! Let us unwrap this holiday gift!')).toBe('festive');
    expect(detectVoiceEmotion('Hmm, I wonder what secret clue is hidden here?')).toBe('curious');
    const sleepyTone = resolveVoiceEmotionTone('auto', 'Time for a sleepy bedtime lullaby.');
    const excitedTone = resolveVoiceEmotionTone('excited', 'Found a shiny treasure!');
    expect(sleepyTone.pitchDelta).toBeLessThan(0);
    expect(sleepyTone.pitchDelta).toBeGreaterThan(-0.25);
    expect(sleepyTone.rateScale).toBeLessThan(0.96);
    expect(excitedTone.pitchDelta).toBeGreaterThan(0);
    expect(excitedTone.pitchDelta).toBeLessThan(0.25);
    expect(excitedTone.rateScale).toBeGreaterThan(1.02);
    expect(shapeTextForEmotion('Time for bed! Sweet dreams!', 'sleepy')).toContain('...');
  });

  it('builds Box Sprites Connector upload URLs with attributes-before-file multipart ordering and clean diary markdown', () => {
    const uploadUrl = buildBoxGatewayUrl(
      {
        provider: 'box',
        connectionId: 'conn_box_01',
        gatewayBaseUrl: 'http://sprite.internal/v1/gateway',
        rootFolderName: 'PIKU',
      },
      'upload/files/content',
    );
    expect(uploadUrl).toBe('http://sprite.internal/v1/gateway/box/conn_box_01/upload/files/content');

    const mp = buildBoxMultipartPayload({
      fileName: 'note.md',
      parentFolderId: '12345',
      contentBuffer: Buffer.from('Hello Mochi!', 'utf8'),
      contentType: 'text/markdown',
      boundary: 'testBoundary',
    });
    const bodyStr = mp.body.toString('utf8');
    // Box requires the attributes JSON part strictly BEFORE the file content part
    expect(bodyStr.indexOf('name="attributes"')).toBeGreaterThan(-1);
    expect(bodyStr.indexOf('name="file"')).toBeGreaterThan(bodyStr.indexOf('name="attributes"'));
    expect(bodyStr).toContain('"parent":{"id":"12345"}');

    const md = formatDiaryMarkdownForBox({
      companionName: 'Mochi',
      title: 'Sunny Walk',
      body: 'Had a lovely walk around Mosslight Forest.',
      createdAt: '2026-12-30T11:30:00.000Z',
    });
    expect(md).toContain('# Sunny Walk');
    expect(md).toContain('Mochi');
  });
});
