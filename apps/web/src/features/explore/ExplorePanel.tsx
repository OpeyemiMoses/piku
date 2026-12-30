import React from 'react';
import {
  DEST_THEME,
  type WorldNpcSpec,
  type WorldPickupSpec,
} from '../stage/models.constants.ts';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { CoinValue } from '../../shared/components/UiIcons.tsx';
import { getKitThumbnailUrl } from '../../shared/lib/item-icons.ts';

export interface ExplorePanelProps {
  companionName: string;
  hasActiveAdventure: boolean;
  activeStageDest: string;
  activeSession: { pickups: WorldPickupSpec[] } | null | undefined;
  destInfo: { label: string; emoji: string };
  foundPickups: WorldPickupSpec[];
  worldMetFriends: WorldNpcSpec[];
  destinations: any[];
  presence: any[];
  advDest: string;
  advKit: string;
  advObjective: string;
  kits: any[];
  isExploring: boolean;
  starCoins: number;
  savedWorldTreasures: any[];
  inventoryCatalogue: Record<string, any>;
  adventures: any[];
  busy: boolean;
  resolveTrophy3dSlug: (defId: string) => string | null;
  onSelectDestination: (destinationId: string, label: string) => void;
  onChangeKit: (kitId: string) => void;
  onChangeObjective: (objective: string) => void;
  onSendOut: () => void;
  onReturnHome: () => void;
}

export const ExplorePanel: React.FC<ExplorePanelProps> = ({
  companionName,
  hasActiveAdventure,
  activeStageDest,
  activeSession,
  destInfo,
  foundPickups,
  worldMetFriends,
  destinations,
  presence,
  advDest,
  advKit,
  advObjective,
  kits,
  isExploring,
  starCoins,
  savedWorldTreasures,
  inventoryCatalogue,
  adventures,
  busy,
  resolveTrophy3dSlug,
  onSelectDestination,
  onChangeKit,
  onChangeObjective,
  onSendOut,
  onReturnHome,
}) => {
  return (
    <>
      {activeStageDest !== 'home' && activeSession && (
        <div className="clean-card">
          <div className="section-kicker">Live Open-World Exploration</div>
          <h2 className="section-heading" style={{ marginBottom: 4 }}>
            {destInfo.emoji} {destInfo.label}
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
            Use the round joystick (or WASD) to roam smoothly in 360°, tap Interact to play arcade games, shop stalls, sit or inspect landmarks, and collect real 3D treasures!
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {activeSession.pickups.map((p) => {
              const got = foundPickups.some((f) => f.id === p.id);
              return (
                <span
                  key={p.id}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 999,
                    background: got ? '#111114' : 'var(--mist)',
                    color: got ? '#FFFFFF' : 'var(--muted)',
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  {got ? '✓ ' : ''}
                  {p.emoji} {p.name}
                </span>
              );
            })}
          </div>
          {worldMetFriends.length > 0 && (
            <div style={{ marginTop: 10, fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>
              🐾 Friends met here: {worldMetFriends.map((f) => f.name).join(', ')}
            </div>
          )}
        </div>
      )}

      <div className="clean-card">
        <div className="section-kicker">Fantasy World Outings</div>
        <h2 className="section-heading" style={{ marginBottom: 12 }}>
          Choose a Destination
        </h2>

        <div className="dest-stack">
          {destinations
            .filter((d) => d.id !== 'home')
            .map((d) => {
              const theme = DEST_THEME[d.id] ?? DEST_THEME.park;
              const isActive = activeStageDest === d.id;
              const hereNow = presence.filter((p) => p.destinationId === d.id);
              return (
                <div
                  key={d.id}
                  className={`dest-stack-card ${advDest === d.id ? 'selected' : ''}`}
                  style={{ background: theme.cardBg, color: theme.cardText }}
                  onClick={() => onSelectDestination(d.id, theme.label)}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 15, fontWeight: 900 }}>
                        {theme.emoji} {d.name}
                      </span>
                      {hereNow.length > 0 && (
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(255,255,255,0.22)',
                          }}
                        >
                          🐾 {Array.from(new Set(hereNow.map((p) => p.companionName))).join(', ')} here now
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>{d.description}</div>
                  </div>
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.22)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      flexShrink: 0,
                    }}
                  >
                    {isActive ? '✓' : '→'}
                  </span>
                </div>
              );
            })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          <ModalSelect
            kicker="Adventure Kit"
            title="Choose Outing Kit"
            value={advKit}
            onChange={onChangeKit}
            options={[
              {
                value: '',
                label: 'Travel Light (No Kit)',
                subtitle: 'Head out with empty paws',
                imageUrl: '/kit-icons/explorer_pack.png',
              },
              ...kits.map((k) => ({
                value: k.id,
                label: k.name,
                imageUrl: getKitThumbnailUrl(k.id),
                subtitle: k.description || 'Field kit equipped for this biome',
              })),
            ]}
          />
          <input
            className="piku-input"
            value={advObjective}
            onChange={(e) => onChangeObjective(e.target.value)}
            placeholder="Optional wish or goal..."
          />
          <button
            type="button"
            className="btn-black"
            disabled={busy || hasActiveAdventure}
            onClick={onSendOut}
          >
            {hasActiveAdventure ? 'Outing Currently In Progress' : `Send ${companionName} Out →`}
          </button>
          {isExploring && (
            <button type="button" className="btn-mist" disabled={busy} onClick={onReturnHome}>
              🏡 Stop Exploring &amp; Return Home
            </button>
          )}
        </div>
      </div>

      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <div>
            <div className="section-kicker">Saved Forever</div>
            <h2 className="section-heading">Treasure Bag ({savedWorldTreasures.length})</h2>
          </div>
          <span className="star-coins-pill">
            <CoinValue amount={starCoins} size={15} />
          </span>
        </div>
        {savedWorldTreasures.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            Walk up to glittering 3D items in any world to save them permanently to {companionName}&apos;s bag and earn Star Coins!
          </p>
        ) : (
          <div className="treasure-bag-grid">
            {savedWorldTreasures.map((it: any) => {
              const defId = String(it.item_definition_id || '');
              const rawId = resolveTrophy3dSlug(defId) ?? 'diamond';
              const def = inventoryCatalogue?.[defId];
              return (
                <div key={it.instance_id} className="treasure-bag-tile" title={def?.description ?? rawId}>
                  <img src={`/item-icons/${rawId}.png`} alt={def?.name ?? rawId} className="treasure-bag-img" />
                  <span className="treasure-bag-qty">×{it.quantity}</span>
                  <span className="treasure-bag-name">{def?.name ?? rawId}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="clean-card">
        <div className="section-kicker">Travel Log</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          Past &amp; Active Outings ({adventures.length})
        </h2>
        {adventures.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No outings yet: pick a destination above!</p>
        )}
        {adventures.map((a) => (
          <div key={a.id} className="list-row" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 14 }}>
                {DEST_THEME[a.destination_id]?.emoji} {DEST_THEME[a.destination_id]?.label ?? a.destination_id}
              </strong>
              <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: 'var(--mist)' }}>
                {a.status}
              </span>
            </div>
            {a.objective && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>{a.objective}</div>}
            {Array.isArray(a.discoveries) && a.discoveries.length > 0 && (
              <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>
                ✦ Brought back: {a.discoveries.join(', ')}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
};
