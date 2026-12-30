import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../shared/lib/api-client.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

interface AdminOverview {
  generatedAt: string;
  dbDriver: string;
  kpis: {
    totalUsers: number;
    onlineUsers5m: number;
    activeUsers24h: number;
    totalCompanions: number;
    totalDiaries: number;
    totalMemories: number;
    totalPhotos: number;
    totalOwnerMessages: number;
    activeBazaarListings: number;
    pendingTrades: number;
    openReportsCount: number;
    totalBlocks: number;
    activeHomeVisits: number;
    activeMeetups: number;
    festivalCheckins: number;
    festivalQuestClaims: number;
    coinsInCirculation: number;
    totalModerationActions: number;
    totalAuditLogs: number;
  };
  speciesBreakdown: Array<{ speciesId: string; count: number }>;
  users: Array<{
    id: string;
    email: string;
    displayName: string;
    username: string | null;
    companionId: string | null;
    companionName: string | null;
    speciesId: string | null;
    growthStage: string | null;
    growthXp: number;
    spriteId: string | null;
    starCoins: number;
    isOnline: boolean;
    lastSeenAt: string | null;
    createdAt: string;
  }>;
  simulationJobs: Array<{
    id: string;
    companionId: string;
    companionName: string | null;
    spriteId: string;
    status: string;
    attemptCount: number;
    eventsCreated: number;
    durationMs: number | null;
    errorMessage: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
  activeLeases: Array<{
    companionId: string;
    companionName: string | null;
    jobId: string;
    holderSpriteId: string;
    acquiredAt: string;
    expiresAt: string;
    isExpired: boolean;
  }>;
  connectorStats: Array<{
    provider: string;
    totalCalls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    avgLatencyMs: number;
  }>;
  recentConnectorCalls: Array<{
    id: string;
    provider: string;
    taskType: string;
    model: string;
    status: string;
    latencyMs: number;
    errorMessage: string | null;
    createdAt: string;
  }>;
  reports: Array<{
    id: string;
    reason: string;
    status: string;
    reporterEmail: string | null;
    reporterName: string;
    reportedEmail: string | null;
    reportedName: string;
    reportedCompanionName: string | null;
    createdAt: string;
  }>;
  moderationActions: Array<{
    id: string;
    reportId: string | null;
    actor: string;
    action: string;
    notes: string | null;
    createdAt: string;
  }>;
  featureFlags: Array<{
    key: string;
    enabled: boolean;
    description: string;
    updatedAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorType: string;
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    metadata: Record<string, unknown>;
    createdAt: string;
  }>;
  workosAuditEvents: Array<{
    id: string;
    action: string;
    actorType: string;
    targetType: string;
    targetId: string;
    status: string;
    createdAt: string;
  }>;
}

type AdminTab = 'overview' | 'sprites' | 'users' | 'moderation' | 'flags';

export interface AdminOpsModalProps {
  token: string;
  adminEmail: string;
  onClose: () => void;
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const AdminOpsModal: React.FC<AdminOpsModalProps> = ({ token, adminEmail, onClose }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res: any = await apiFetch('/api/admin/overview', { token });
      if (res?.overview) {
        setOverview(res.overview as AdminOverview);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin telemetry');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleToggleFlag = async (key: string, nextEnabled: boolean) => {
    setActionBusy(true);
    setStatusBanner(null);
    try {
      await apiFetch(`/api/admin/feature-flags/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        token,
        body: { enabled: nextEnabled },
      });
      pikuSfx.tap();
      setStatusBanner(`Updated feature flag "${key}" to ${nextEnabled ? 'ON' : 'OFF'}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update feature flag');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResolveReport = async (reportId: string, status: 'reviewed' | 'actioned' | 'dismissed') => {
    setActionBusy(true);
    setStatusBanner(null);
    try {
      await apiFetch(`/api/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
        method: 'POST',
        token,
        body: { status, notes: `Marked ${status} from Founder Admin Panel` },
      });
      pikuSfx.sparkle();
      setStatusBanner(`Report ${reportId} marked as ${status} and recorded in moderation_actions.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resolve report');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSweepLeases = async () => {
    setActionBusy(true);
    setStatusBanner(null);
    try {
      const res: any = await apiFetch('/api/admin/leases/sweep', {
        method: 'POST',
        token,
      });
      pikuSfx.tap();
      setStatusBanner(`Swept ${Number(res?.swept ?? 0)} expired simulation lease(s).`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not sweep leases');
    } finally {
      setActionBusy(false);
    }
  };

  const modalNode = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10055,
        background: 'rgba(15, 23, 42, 0.62)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 920,
          height: 'min(88vh, 760px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 20,
          borderRadius: 24,
          background: '#ffffff',
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.34)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div>
            <div className="section-kicker" style={{ color: '#0f3a6c' }}>
              Founder Operations Console · {adminEmail}
            </div>
            <h2 className="section-heading" style={{ margin: 0, fontSize: 22 }}>
              PIKU Admin &amp; Ops Panel
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn-mist"
              style={{ padding: '7px 12px', fontSize: 12 }}
              disabled={loading || actionBusy}
              onClick={() => void loadOverview()}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button type="button" className="icon-circle" onClick={onClose} aria-label="Close admin panel">
              ✕
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
          {(
            [
              ['overview', 'Overview'],
              ['sprites', 'Sprites & Connectors'],
              ['users', `Users (${overview?.kpis.totalUsers ?? 0})`],
              ['moderation', `Moderation (${overview?.kpis.openReportsCount ?? 0})`],
              ['flags', 'Flags & Audit'],
            ] as Array<[AdminTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                pikuSfx.tap();
                setActiveTab(id);
              }}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '7px 14px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                background: activeTab === id ? '#111114' : '#f1f5f9',
                color: activeTab === id ? '#ffffff' : '#334155',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div style={{ marginBottom: 10, padding: '9px 12px', borderRadius: 12, background: '#fff1f2', color: '#be123c', fontSize: 12.5, fontWeight: 700 }}>
            {errorMsg}
          </div>
        )}
        {statusBanner && (
          <div style={{ marginBottom: 10, padding: '9px 12px', borderRadius: 12, background: '#ecfdf5', color: '#047857', fontSize: 12.5, fontWeight: 700 }}>
            {statusBanner}
          </div>
        )}

        {/* Body */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
          {!overview ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              {loading ? 'Loading live platform metrics...' : 'No admin data available.'}
            </div>
          ) : activeTab === 'overview' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {[
                  ['Total Users', overview.kpis.totalUsers, `${overview.kpis.onlineUsers5m} online now`],
                  ['Active 24h', overview.kpis.activeUsers24h, `DB: ${overview.dbDriver}`],
                  ['Companions', overview.kpis.totalCompanions, `${overview.speciesBreakdown.length} species`],
                  ['Diary Entries', overview.kpis.totalDiaries, `${overview.kpis.totalPhotos} photos`],
                  ['Memories', overview.kpis.totalMemories, `${overview.kpis.totalOwnerMessages} DMs`],
                  ['Bazaar / Trades', `${overview.kpis.activeBazaarListings} / ${overview.kpis.pendingTrades}`, 'Active / Pending'],
                  ['Star Coins', overview.kpis.coinsInCirculation.toLocaleString(), 'In circulation'],
                  ['Festivals', overview.kpis.festivalCheckins, `${overview.kpis.festivalQuestClaims} quest claims`],
                  ['Open Reports', overview.kpis.openReportsCount, `${overview.kpis.totalBlocks} blocks`],
                  ['Audit Trail', overview.kpis.totalAuditLogs, `${overview.kpis.totalModerationActions} mod actions`],
                ].map(([label, val, sub]) => (
                  <div
                    key={String(label)}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {label}
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', margin: '4px 0 2px' }}>{val}</div>
                    <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{sub}</div>
                  </div>
                ))}
              </div>

              {/* Species Distribution */}
              <div style={{ padding: 14, borderRadius: 16, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>Companion Species Breakdown</div>
                {overview.speciesBreakdown.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No hatched companions yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {overview.speciesBreakdown.map((sp) => (
                      <span
                        key={sp.speciesId}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {sp.speciesId}: <strong>{sp.count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ fontSize: 11.5, color: '#64748b' }}>
                Snapshot generated at {fmtTime(overview.generatedAt)} · Active Visits: {overview.kpis.activeHomeVisits} · Active Meetups: {overview.kpis.activeMeetups}
              </div>
            </div>
          ) : activeTab === 'sprites' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Partner Connector Summary */}
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>Partner Connector Call Stats</div>
                {overview.connectorStats.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No connector calls recorded yet.</div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
                    {overview.connectorStats.map((c) => (
                      <div key={c.provider} style={{ padding: 12, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 12.5, fontWeight: 900, textTransform: 'uppercase' }}>{c.provider}</div>
                        <div style={{ fontSize: 18, fontWeight: 900, margin: '4px 0' }}>{c.totalCalls} calls</div>
                        <div style={{ fontSize: 11, color: '#475569' }}>
                          OK: {c.successCalls} · Fallback: {c.fallbackCalls} · Err: {c.errorCalls}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Avg {c.avgLatencyMs}ms</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Simulation Leases */}
              <div style={{ padding: 14, borderRadius: 16, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>Simulation Leases ({overview.activeLeases.length})</div>
                  <button
                    type="button"
                    className="btn-black"
                    style={{ padding: '6px 12px', fontSize: 11.5 }}
                    disabled={actionBusy}
                    onClick={() => void handleSweepLeases()}
                  >
                    Sweep Expired Leases
                  </button>
                </div>
                {overview.activeLeases.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No active simulation leases.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.activeLeases.map((l) => (
                      <div
                        key={l.companionId}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          fontSize: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span>
                          <strong>{l.companionName || l.companionId}</strong> ({l.holderSpriteId})
                        </span>
                        <span style={{ color: l.isExpired ? '#dc2626' : '#059669', fontWeight: 800 }}>
                          {l.isExpired ? 'EXPIRED' : `Expires ${fmtTime(l.expiresAt)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Simulation Jobs */}
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>Recent Autonomous Simulation Jobs</div>
                {overview.simulationJobs.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No simulation jobs logged yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.simulationJobs.map((j) => (
                      <div
                        key={j.id}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 12,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          fontSize: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <div>
                          <strong>{j.companionName || j.companionId}</strong> · {j.spriteId} · {j.eventsCreated} events
                          {j.errorMessage && <div style={{ color: '#dc2626', fontSize: 11 }}>{j.errorMessage}</div>}
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontSize: 10.5,
                              fontWeight: 800,
                              background: j.status === 'COMPLETED' ? '#dcfce7' : j.status === 'FAILED' ? '#fee2e2' : '#e2e8f0',
                              color: j.status === 'COMPLETED' ? '#166534' : j.status === 'FAILED' ? '#991b1b' : '#334155',
                            }}
                          >
                            {j.status}
                          </span>
                          <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>
                            {j.durationMs !== null ? `${j.durationMs}ms · ` : ''}
                            {fmtTime(j.createdAt)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'users' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {overview.users.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>No real users yet.</div>
              ) : (
                overview.users.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800 }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: u.isOnline ? '#16a34a' : '#cbd5e1',
                            display: 'inline-block',
                          }}
                        />
                        <span>{u.displayName}</span>
                        {u.username && <span style={{ color: '#64748b', fontWeight: 700 }}>@{u.username}</span>}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#475569' }}>{u.email}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {u.companionName
                          ? `${u.companionName} (${u.speciesId} · ${u.growthStage}, ${u.growthXp} XP)`
                          : 'No companion hatched yet'}
                        {u.spriteId ? ` · Sprite: ${u.spriteId}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 11.5 }}>
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>{u.starCoins} coins</div>
                      <div style={{ color: '#64748b' }}>Seen {fmtTime(u.lastSeenAt)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : activeTab === 'moderation' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>Player Safety Reports ({overview.reports.length})</div>
                {overview.reports.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>No community reports submitted yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {overview.reports.map((r) => (
                      <div
                        key={r.id}
                        style={{
                          padding: 12,
                          borderRadius: 14,
                          background: r.status === 'open' ? '#fff7ed' : '#f8fafc',
                          border: r.status === 'open' ? '1px solid #fed7aa' : '1px solid #e2e8f0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                            {r.reporterName} reported {r.reportedCompanionName || r.reportedName}
                          </div>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontSize: 10.5,
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              background: r.status === 'open' ? '#ffedd5' : '#e2e8f0',
                              color: r.status === 'open' ? '#c2410c' : '#334155',
                            }}
                          >
                            {r.status}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: '#1e293b' }}>{r.reason}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{fmtTime(r.createdAt)}</div>
                        {r.status === 'open' && (
                          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                            <button
                              type="button"
                              className="btn-black"
                              style={{ padding: '5px 10px', fontSize: 11.5 }}
                              disabled={actionBusy}
                              onClick={() => void handleResolveReport(r.id, 'actioned')}
                            >
                              Take Action
                            </button>
                            <button
                              type="button"
                              className="btn-mist"
                              style={{ padding: '5px 10px', fontSize: 11.5 }}
                              disabled={actionBusy}
                              onClick={() => void handleResolveReport(r.id, 'reviewed')}
                            >
                              Mark Reviewed
                            </button>
                            <button
                              type="button"
                              className="btn-mist"
                              style={{ padding: '5px 10px', fontSize: 11.5 }}
                              disabled={actionBusy}
                              onClick={() => void handleResolveReport(r.id, 'dismissed')}
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>Moderation Actions Log</div>
                {overview.moderationActions.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No moderation actions recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.moderationActions.map((m) => (
                      <div key={m.id} style={{ padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                        <strong>{m.action}</strong> by {m.actor} · {fmtTime(m.createdAt)}
                        {m.notes && <div style={{ color: '#475569', fontSize: 11.5 }}>{m.notes}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Live Feature Flags */}
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>Runtime Feature Flags (feature_flags)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {overview.featureFlags.map((flag) => (
                    <div
                      key={flag.key}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800 }}>{flag.key}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{flag.description}</div>
                      </div>
                      <button
                        type="button"
                        className={flag.enabled ? 'btn-black' : 'btn-mist'}
                        style={{ padding: '6px 12px', fontSize: 11.5, minWidth: 68 }}
                        disabled={actionBusy}
                        onClick={() => void handleToggleFlag(flag.key, !flag.enabled)}
                      >
                        {flag.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* System Audit Logs */}
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>System Audit Trail (audit_logs)</div>
                {overview.auditLogs.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No audit logs recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.auditLogs.map((a) => (
                      <div key={a.id} style={{ padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span>
                            <strong>{a.action}</strong> ({a.resourceType}: {a.resourceId})
                          </span>
                          <span style={{ color: '#64748b', fontSize: 11 }}>{fmtTime(a.createdAt)}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#475569' }}>
                          Actor: {a.actorType} ({a.actorId})
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* WorkOS Security Events */}
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>WorkOS Delegation &amp; Security Events</div>
                {overview.workosAuditEvents.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>No WorkOS events recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.workosAuditEvents.map((w) => (
                      <div key={w.id} style={{ padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>
                          <strong>{w.action}</strong> ({w.actorType} · {w.targetType})
                        </span>
                        <span style={{ color: '#64748b', fontSize: 11 }}>
                          {w.status} · {fmtTime(w.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
