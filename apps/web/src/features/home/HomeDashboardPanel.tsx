import React from 'react';
import { HOME_DECOR_THEMES, type SpeciesEntry } from '../stage/models.constants.ts';
import type { SanctuaryChoreography } from '../stage/ThreeStage.tsx';
import {
  GrowthWishesCard,
  type DailyWishItem,
  type GrowthInfo,
} from '../workshop/WorkshopPanel.tsx';
import { PetMechanicsCard, type MechanicsSheetView } from './PetMechanicsCard.tsx';
import {
  FestivalBannerCard,
  type FestivalEventId,
  type LiveFestivalsPayload,
} from '../festivals/index.ts';
import type { ReceivedGiftDelivery } from '../friends/GiftUnwrapModal.tsx';

export type HomeZone = 'room' | 'yard';

export interface ActiveHomeVisitorView {
  visitId: string;
  visitorCompanionId: string;
  visitorName: string;
  visitorSpeciesId: string;
  visitorOwnerName: string;
  visitorUsername?: string | null;
}

export interface HomeDashboardPanelProps {
  companion: any;
  speciesInfo: SpeciesEntry;
  sparkCount: number;
  avgNeed: number;
  suggestedCare: 'feed' | 'play' | 'rest' | 'comfort' | 'explore' | null;
  busy: boolean;
  activeStageDest: string;
  placements: any[];
  ownedSnacks: any[];
  inventoryCatalogue: Record<string, any> | undefined;
  homeDecorThemeId: string;
  unopenedGifts: ReceivedGiftDelivery[];
  festivals: LiveFestivalsPayload | null;
  growth: GrowthInfo;
  wishes: DailyWishItem[];
  homeZone: HomeZone;
  visitingHome: boolean;
  activeHomeVisitors: ActiveHomeVisitorView[];
  mechanicsSheet: MechanicsSheetView | null;
  ownerUsername?: string;
  memories: any[];
  onCareAction: (
    actionType: 'comfort' | 'play' | 'rest',
    choreo: SanctuaryChoreography,
    speech: string,
    notice: string,
  ) => void;
  onFeedSnack: (instanceId?: string, snackName?: string, assetId?: string, itemDefId?: string) => void;
  onTossBall: () => void;
  onSelectHomeDecorTheme: (themeId: string, label: string) => void;
  onUnwrapGift: (gift: ReceivedGiftDelivery) => void;
  onOpenFestivalHub: (eventId?: FestivalEventId) => void;
  onClaimWish: (wishId: string) => void;
  onChangeHomeZone: (zone: HomeZone) => void;
  onKickHomeVisitor: (visitId: string, visitorName: string) => void;
  onCopyHandle: (handle: string) => void;
  onClaimDividend: () => void;
  onQuickSellItem: (itemDefinitionId: string, itemName: string) => void;
}

export const HomeDashboardPanel: React.FC<HomeDashboardPanelProps> = ({
  companion,
  speciesInfo,
  sparkCount,
  avgNeed,
  suggestedCare,
  busy,
  activeStageDest,
  placements,
  ownedSnacks,
  inventoryCatalogue,
  homeDecorThemeId,
  unopenedGifts,
  festivals,
  growth,
  wishes,
  homeZone,
  visitingHome,
  activeHomeVisitors,
  mechanicsSheet,
  ownerUsername,
  memories,
  onCareAction,
  onFeedSnack,
  onTossBall,
  onSelectHomeDecorTheme,
  onUnwrapGift,
  onOpenFestivalHub,
  onClaimWish,
  onChangeHomeZone,
  onKickHomeVisitor,
  onCopyHandle,
  onClaimDividend,
  onQuickSellItem,
}) => {
  return (
    <>
      {/* Live Holiday Festival Events Banner (Cozy Christmas Finale 4d left + Starlight New Year 2027) */}
      <FestivalBannerCard festivals={festivals} onOpenHub={onOpenFestivalHub} />

      {/* Pip-style Happiness & Bond 6-Spark Card */}
      <div className="clean-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="section-kicker">
              Feeling {companion.emotion.primary}
              {companion.emotion.secondary ? ` & ${companion.emotion.secondary}` : ''}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
              <span style={{ fontSize: 32, fontWeight: 900, letterSpacing: '-0.03em' }}>{sparkCount}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>
                of 6 sparks · {avgNeed}% wellbeing
              </span>
            </div>
          </div>
          <button
            className="icon-circle dark"
            disabled={busy}
            title="Give Comfort"
            onClick={() =>
              onCareAction(
                'comfort',
                'comfort',
                'Thank you for comforting me!',
                `${companion.profile.name} leaned in warmly!`,
              )
            }
          >
            +
          </button>
        </div>

        <div className="spark-bars">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="spark-bar"
              style={{
                background:
                  n <= sparkCount ? (n === sparkCount ? '#111114' : speciesInfo.accentBg) : 'var(--mist)',
                color: n === sparkCount ? '#ffffff' : 'var(--muted)',
              }}
            >
              {n}
            </div>
          ))}
        </div>

        {/* 3 Pastel Care Cards (Pip Style - with Mood-Aware Companion Agency!) */}
        <div className="care-tiles" style={{ marginTop: 16 }}>
          <button
            className={`care-tile ${suggestedCare === 'feed' ? 'care-suggested' : ''}`}
            style={{ background: '#FFF1E6' }}
            disabled={busy}
            onClick={() => onFeedSnack()}
          >
            <div className="care-tile-title">Berries</div>
            <div className="care-tile-sub">
              {suggestedCare === 'feed' ? '✨ Wants food!' : 'Free light nibble'}
            </div>
            <div className="care-tile-icon">🍓</div>
          </button>

          <button
            className={`care-tile ${suggestedCare === 'play' ? 'care-suggested' : ''}`}
            style={{ background: '#EFEAFF' }}
            disabled={busy}
            onClick={() =>
              onCareAction(
                'play',
                'play',
                speciesInfo.defaultLines.play,
                `Played together with ${companion.profile.name}!`,
              )
            }
          >
            <div className="care-tile-title">Play</div>
            <div className="care-tile-sub">
              {suggestedCare === 'play' ? '✨ Wants this!' : 'Happy jump'}
            </div>
            <div className="care-tile-icon">🎾</div>
          </button>

          <button
            className={`care-tile ${suggestedCare === 'rest' ? 'care-suggested' : ''}`}
            style={{ background: '#E3F7EC' }}
            disabled={busy}
            onClick={() =>
              onCareAction(
                'rest',
                'nap',
                speciesInfo.defaultLines.rest,
                `${companion.profile.name} walked to bed and closed its eyes for a nap.`,
              )
            }
          >
            <div className="care-tile-title">Rest</div>
            <div className="care-tile-sub">
              {suggestedCare === 'rest' ? '✨ Wants this!' : 'Sleep in bed'}
            </div>
            <div className="care-tile-icon">🌙</div>
          </button>
        </div>

        {/* Owned Pantry Treats & Owned Toys (strictly earned, crafted, or starter food, zero free unowned items!) */}
        {activeStageDest === 'home' && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {placements.some((p: any) => p.item_definition_id === 'toy_bouncy_ball') && (
                <button
                  className="btn-mist"
                  style={{ padding: '7px 11px', fontSize: 12 }}
                  disabled={busy}
                  onClick={onTossBall}
                >
                  🏐 Toss Ball
                </button>
              )}
              {ownedSnacks.map((sn: any) => {
                const def = inventoryCatalogue?.[sn.item_definition_id];
                const icon =
                  sn.item_definition_id === 'food_starlight_cupcake'
                    ? '🧁'
                    : sn.item_definition_id === 'food_frosted_donut'
                      ? '🍩'
                      : sn.item_definition_id === 'food_berry_smoothie' ||
                          sn.item_definition_id === 'food_crafted_starlight_elixir'
                        ? '✨'
                        : sn.item_definition_id === 'food_pancake_stack'
                          ? '🥞'
                          : sn.item_definition_id === 'food_ramen_bowl'
                            ? '🍜'
                            : sn.item_definition_id === 'food_berry_pie' ||
                                sn.item_definition_id === 'food_crafted_apple_tart'
                              ? '🥧'
                              : sn.item_definition_id === 'food_crafted_forest_cocoa'
                                ? '☕'
                                : '🍎';
                return (
                  <button
                    key={sn.instance_id}
                    className="btn-mist"
                    style={{ padding: '7px 11px', fontSize: 12 }}
                    disabled={busy}
                    onClick={() => onFeedSnack(sn.instance_id, def?.name, def?.assetId, sn.item_definition_id)}
                  >
                    {icon} {def?.name ?? 'Treat'} (×{sn.quantity})
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                🎨 Room Style:
              </span>
              {HOME_DECOR_THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  title={`Room Style: ${th.label}`}
                  onClick={() => onSelectHomeDecorTheme(th.id, th.label)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: th.swatch,
                    border: homeDecorThemeId === th.id ? '2.5px solid #111114' : '1.5px solid rgba(0,0,0,0.16)',
                    cursor: 'pointer',
                    transform: homeDecorThemeId === th.id ? 'scale(1.14)' : 'scale(1)',
                    transition: 'transform 0.14s ease',
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Incoming Unwrapped Friend Gifts Banner (shows on login!) */}
      {unopenedGifts.length > 0 && (
        <div
          className="clean-card"
          style={{
            background: 'linear-gradient(135deg, #FFF3F8, #FFF8E6)',
            border: '1.5px solid #F3BDD4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="section-kicker" style={{ color: '#9D174D' }}>
              🎁 You Received {unopenedGifts.length} Friend Gift{unopenedGifts.length === 1 ? '' : 's'}!
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#171A26' }}>
              {unopenedGifts[0].senderName} gifted you <b>{unopenedGifts[0].giftLabel}</b>
            </div>
          </div>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            onClick={() => onUnwrapGift(unopenedGifts[0])}
          >
            🎁 Unwrap &amp; Explore in 3D
          </button>
        </div>
      )}

      {/* Growth Stage, Garden Yard & Daily Random Wishes */}
      <GrowthWishesCard
        companionName={companion.profile.name}
        growth={growth}
        wishes={wishes}
        homeZone={homeZone}
        busy={busy}
        onClaimWish={onClaimWish}
        onChangeHomeZone={onChangeHomeZone}
      />

      {/* Live Home Visitors Banner (Host sees guests right in their home & can kick them out!) */}
      {!visitingHome && activeHomeVisitors.length > 0 && (
        <div
          className="clean-card"
          style={{
            background: 'linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)',
            border: '1.5px solid rgba(217, 119, 6, 0.35)',
          }}
        >
          <div className="section-kicker" style={{ color: '#b45309' }}>
            Live Guests in Your Sanctuary
          </div>
          <h2 className="section-heading" style={{ marginBottom: 8 }}>
            🏡 Visitors in Your Home ({activeHomeVisitors.length})
          </h2>
          {activeHomeVisitors.map((v) => (
            <div key={v.visitId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                  🐾 {v.visitorName}{' '}
                  {v.visitorUsername && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280' }}>@{v.visitorUsername}</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Owner: {v.visitorOwnerName} is visiting your room right now
                </div>
              </div>
              <button
                type="button"
                className="btn-mist danger"
                style={{ padding: '7px 12px', fontSize: 12, fontWeight: 800 }}
                disabled={busy}
                onClick={() => onKickHomeVisitor(v.visitId, v.visitorName)}
              >
                🚪 Kick Out
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Phase 1: Species Perks, Life-Stage Needs, Active Room Buffs & Coin Manager */}
      {mechanicsSheet && (
        <PetMechanicsCard
          mechanics={mechanicsSheet}
          ownerUsername={ownerUsername}
          busy={busy}
          onCopyHandle={onCopyHandle}
          onClaimDividend={onClaimDividend}
          onQuickSellItem={onQuickSellItem}
        />
      )}

      {/* Personality & Recent Memories */}
      <div className="clean-card">
        <div className="section-kicker">Who {companion.profile.name} Is Becoming</div>
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(companion.personalitySummary as string[]).map((line, idx) => (
            <div key={idx} style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.45 }}>
              {line}
            </div>
          ))}
        </div>
        {companion.traits?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {companion.traits.map((t: any) => (
              <span
                key={t.traitId}
                style={{
                  padding: '5px 11px',
                  borderRadius: 999,
                  background: speciesInfo.accentBg,
                  color: speciesInfo.accentText,
                  fontSize: 11.5,
                  fontWeight: 800,
                }}
              >
                ✦ {t.traitId.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        )}

        {memories.length > 0 && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
            <div className="section-kicker" style={{ marginBottom: 6 }}>
              Cherished Memories
            </div>
            {memories.slice(0, 3).map((m) => (
              <div key={m.id} className="list-row" style={{ display: 'block' }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{m.summary}</div>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  {m.category} · felt {m.emotional_context}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
