import React from 'react';

export interface SpriteLabPanelProps {
  simMinutes: number;
  onChangeSimMinutes: (minutes: number) => void;
  jobs: any[];
  connectorCalls: any[];
  assetContract: Record<string, unknown>;
}

export const SpriteLabPanel: React.FC<SpriteLabPanelProps> = ({
  simMinutes,
  onChangeSimMinutes,
  jobs,
  connectorCalls,
  assetContract,
}) => {
  return (
    <>
      <div className="clean-card">
        <div className="section-kicker">Fly.io Hack-mas Telemetry</div>
        <h2 className="section-heading" style={{ marginBottom: 10 }}>
          Live Sprite & OpenRouter Connector
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>Simulation window (min):</span>
          <input
            className="piku-input"
            type="number"
            style={{ width: 96, padding: '8px 12px' }}
            value={simMinutes}
            min={15}
            max={240}
            onChange={(e) => onChangeSimMinutes(Number(e.target.value))}
          />
        </div>

        {jobs.slice(0, 4).map((j) => (
          <div key={j.id} className="list-row" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <code>{j.id}</code>
              <b style={{ color: '#157347' }}>{j.status}</b>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
              Sprite: {j.spriteId} · {j.eventsCreated} events · {j.durationMs ?? 0}ms
            </div>
          </div>
        ))}

        <div className="section-kicker" style={{ marginTop: 14, marginBottom: 6 }}>
          Connector Audit Calls ({connectorCalls.length})
        </div>
        {connectorCalls.slice(0, 4).map((c) => (
          <div key={c.id} className="list-row" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <strong>
                {c.provider} ({c.task_type})
              </strong>
              <b style={{ color: c.status === 'success' ? '#157347' : '#B57A1A' }}>{c.status}</b>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
              Conn: {c.connection_id} · {c.latency_ms}ms · {c.model}
            </div>
          </div>
        ))}
      </div>

      <div className="clean-card">
        <div className="section-kicker" style={{ marginBottom: 8 }}>
          Active 3D Blender Asset Contract
        </div>
        <div className="code-block">{JSON.stringify(assetContract, null, 2)}</div>
      </div>
    </>
  );
};
