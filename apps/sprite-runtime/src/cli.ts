#!/usr/bin/env node
import { loadConnectorConfigFromEnv, buildConnectorGatewayUrl } from './adapters/openrouter.adapter.js';
import { executeSimulationCycle, type CycleInput } from './cycle.js';

async function runCycleCommand() {
  const apiBase = (process.env.PIKU_API_BASE || 'http://localhost:4000').replace(/\/+$/, '');
  const spriteToken = process.env.PIKU_SPRITE_TOKEN;
  const jobId = process.env.PIKU_JOB_ID;
  const spriteId = process.env.PIKU_SPRITE_ID || 'local-sprite';

  if (!spriteToken || !jobId) {
    console.error(JSON.stringify({ ok: false, error: 'PIKU_SPRITE_TOKEN and PIKU_JOB_ID are required.' }));
    process.exit(1);
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${spriteToken}`,
  };

  // 1. Claim job and acquire lease
  const claimRes = await fetch(`${apiBase}/internal/sprite/jobs/${jobId}/claim`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ spriteId }),
  });
  if (!claimRes.ok) {
    const err = await claimRes.text();
    console.error(JSON.stringify({ ok: false, stage: 'claim', status: claimRes.status, err }));
    process.exit(1);
  }

  const claimData = (await claimRes.json()) as {
    context: Omit<CycleInput, 'connectorConfig'>;
  };

  // 2. Run bounded companion simulation + connector-backed diary
  const connectorConfig = loadConnectorConfigFromEnv();
  const output = await executeSimulationCycle({
    ...claimData.context,
    connectorConfig,
  });

  // 3. Commit authoritative state, events, memories, traces, diary, and release lease
  const commitRes = await fetch(`${apiBase}/internal/sprite/jobs/${jobId}/commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ spriteId, output }),
  });
  if (!commitRes.ok) {
    const err = await commitRes.text();
    console.error(JSON.stringify({ ok: false, stage: 'commit', status: commitRes.status, err }));
    process.exit(1);
  }

  const commitData = await commitRes.json();
  console.log(
    JSON.stringify({
      ok: true,
      jobId,
      spriteId,
      eventsCreated: output.newEvents.length,
      memoriesCreated: output.newMemories.length,
      diaryCreated: Boolean(output.diaryEntry),
      connectorCalls: output.connectorRecords.map((r) => ({
        provider: r.provider,
        status: r.status,
        latencyMs: r.latencyMs,
      })),
      commitData,
    }),
  );
}

function healthCommand() {
  const cfg = loadConnectorConfigFromEnv();
  console.log(
    JSON.stringify({
      ok: true,
      runtime: 'piku-sprite-runtime',
      nodeVersion: process.version,
      connector: {
        provider: cfg.provider,
        configured: Boolean(cfg.connectionId),
        gatewayUrl: buildConnectorGatewayUrl(cfg),
        model: cfg.model,
      },
      timestamp: new Date().toISOString(),
    }),
  );
}

const command = process.argv[2] || 'health';
if (command === 'run-cycle') {
  runCycleCommand().catch((err) => {
    console.error(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
    process.exit(1);
  });
} else {
  healthCommand();
}
