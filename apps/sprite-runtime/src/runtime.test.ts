import { describe, expect, it } from 'vitest';
import { createInitialEmotion, createInitialNeeds, generateInitialPersonality } from '@piku/engine';
import { buildConnectorGatewayUrl, executeSimulationCycle } from './index.js';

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
        connectionId: '', // offline deterministic fallback test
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
});
