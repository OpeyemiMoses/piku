import React, { useState } from 'react';
import { CoinIcon, CoinValue, SofaIcon, SparkleIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

export interface MechanicsSheetView {
  companionId: string;
  name: string;
  petTag: string;
  petHandle: string;
  growthXp: number;
  careStreakDays: number;
  speciesPerk: {
    speciesSlug: string;
    speciesName: string;
    perkTitle: string;
    badgeEmoji: string;
    summary: string;
    favoriteBiome: string;
    mealBonusPct: number;
    restBonusPct: number;
    playBonusPct: number;
    comfortBonusPct: number;
    coinBonusPct: number;
    rareLuckPct: number;
    xpBonusPct: number;
    bondBonusPct: number;
  };
  lifeStage: {
    stage: 'baby' | 'sprout' | 'grown' | 'radiant';
    title: string;
    badgeEmoji: string;
    minXp: number;
    nextXp: number;
    berryHungerGain: number;
    heartyMealScale: number;
    restRecoveryScale: number;
    playStimulationScale: number;
    rareLuckBonusPct: number;
    trophyDividendBonus: number;
    focusNeeds: string[];
    whatItNeedsNow: string;
    unlockedHighlights: string[];
    nextStagePreview: string;
  };
  roomBuffs: {
    mealBonusPct: number;
    restBonusPct: number;
    playBonusPct: number;
    comfortBonusPct: number;
    xpBonusPct: number;
    hasTrophyShelf: boolean;
    trophyDailyDividend: number;
    activeBuffs: Array<{ itemId: string; label: string; emoji: string; effectText: string }>;
  };
  uniqueRareTreasureCount: number;
  trophyDividend: {
    eligible: boolean;
    claimedToday: boolean;
    amount: number;
  };
  economy: {
    starCoins: number;
    earnedToday: number;
    spentToday: number;
    arcadeRemainingToday: number;
    ledger: Array<{
      id: string;
      delta: number;
      balanceAfter: number;
      source: string;
      summary: string;
      createdAt: string;
    }>;
    sellableItems: Array<{
      itemDefinitionId: string;
      name: string;
      category: string;
      rarity: string;
      quantity: number;
      maxSellQty: number;
      unitPrice: number;
    }>;
  };
}

interface PetMechanicsCardProps {
  mechanics: MechanicsSheetView;
  ownerUsername?: string;
  busy: boolean;
  onClaimDividend: () => void;
  onQuickSellItem: (itemDefinitionId: string, name: string, unitPrice: number) => void;
  onCopyHandle: (handle: string) => void;
}

export const PetMechanicsCard: React.FC<PetMechanicsCardProps> = ({
  mechanics,
  ownerUsername,
  busy,
  onClaimDividend,
  onQuickSellItem,
  onCopyHandle,
}) => {
  const [subView, setSubView] = useState<'life' | 'buffs' | 'coins'>('life');
  const { speciesPerk, lifeStage, roomBuffs, trophyDividend, economy } = mechanics;
  const shareableHandle = ownerUsername ? `@${ownerUsername}` : mechanics.petHandle;

  const pctProgress =
    lifeStage.stage === 'radiant'
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(((mechanics.growthXp - lifeStage.minXp) / Math.max(1, lifeStage.nextXp - lifeStage.minXp)) * 100),
          ),
        );

  return (
    <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Top Header: Pet Tag + Species Perk */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div className="section-kicker">Companion Perks &amp; Life Stage</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
            <h2 className="section-heading" style={{ margin: 0 }}>
              {lifeStage.badgeEmoji} {lifeStage.title} · {speciesPerk.badgeEmoji} {speciesPerk.perkTitle}
            </h2>
          </div>
        </div>
        <button
          type="button"
          className="btn-mist"
          style={{ padding: '6px 11px', fontSize: 11.5, fontWeight: 800 }}
          onClick={() => onCopyHandle(shareableHandle)}
          title="Copy your handle for friends"
        >
          ✨ {shareableHandle} · Copy
        </button>
      </div>

      {/* Sub-tab switcher */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['life', 'Life & Perks'],
            ['buffs', `Room Buffs (${roomBuffs.activeBuffs.length})`],
            ['coins', `Coin Manager (${economy.starCoins})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={subView === k ? 'btn-black' : 'btn-mist'}
            style={{
              flex: 1,
              minWidth: 110,
              padding: '7px 10px',
              fontSize: 11.5,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
            }}
            onClick={() => setSubView(k)}
          >
            {k === 'life' && <SparkleIcon size={13} />}
            {k === 'buffs' && <SofaIcon size={13} />}
            {k === 'coins' && <CoinIcon size={13} />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {subView === 'life' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Species Signature Perk */}
          <div style={{ padding: '10px 12px', borderRadius: 14, background: '#F6F3EC', border: '1px solid #E9E2D2' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#6E5A38', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Species Perk · {speciesPerk.speciesName}
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, marginTop: 2 }}>
              {speciesPerk.badgeEmoji} {speciesPerk.perkTitle}
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2, lineHeight: 1.4 }}>{speciesPerk.summary}</div>
          </div>

          {/* Life Stage Needs Guide */}
          <div style={{ padding: '11px 12px', borderRadius: 14, background: 'var(--mist)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 900 }}>
                What {mechanics.name} Needs at {lifeStage.title} Stage
              </div>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>
                {mechanics.growthXp} / {lifeStage.nextXp} XP
              </span>
            </div>
            <div
              style={{
                height: 7,
                borderRadius: 999,
                background: 'rgba(17,17,20,0.09)',
                overflow: 'hidden',
                margin: '7px 0 8px',
              }}
            >
              <div
                style={{
                  width: `${pctProgress}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #5BB87A, #E8B84B)',
                }}
              />
            </div>
            <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--ink)', lineHeight: 1.45 }}>
              {lifeStage.whatItNeedsNow}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
              {lifeStage.focusNeeds.map((fn) => (
                <span
                  key={fn}
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: '#FFFFFF',
                    color: '#1E293B',
                    border: '1px solid rgba(0,0,0,0.08)',
                    textTransform: 'capitalize',
                  }}
                >
                  Priority: {fn}
                </span>
              ))}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: '#FFF4DC',
                  color: '#7D4A0A',
                }}
              >
                Free Berries: +{lifeStage.berryHungerGain} hunger
              </span>
            </div>
            <ul style={{ margin: '0 0 6px', paddingLeft: 16, fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.5 }}>
              {lifeStage.unlockedHighlights.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', marginTop: 4 }}>
              Next Stage: {lifeStage.nextStagePreview}
            </div>
          </div>
        </div>
      )}

      {subView === 'buffs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {trophyDividend.eligible && (
            <div
              style={{
                padding: '11px 13px',
                borderRadius: 14,
                background: 'linear-gradient(135deg, #FFF7DF, #FFEDC2)',
                border: '1px solid #F0CE7A',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 900, color: '#5A3B04' }}>
                  Trophy Shelf Daily Dividend
                </div>
                <div style={{ fontSize: 11.5, color: '#78500A', display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  <span>
                    {mechanics.uniqueRareTreasureCount} rare treasure{mechanics.uniqueRareTreasureCount === 1 ? '' : 's'} displayed (+{trophyDividend.amount}
                  </span>
                  <CoinIcon size={12} />
                  <span>/day)</span>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || trophyDividend.claimedToday}
                className={trophyDividend.claimedToday ? 'btn-mist' : 'btn-black'}
                style={{ padding: '7px 13px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={onClaimDividend}
              >
                {trophyDividend.claimedToday ? (
                  'Claimed Today ✓'
                ) : (
                  <>
                    <span>Claim +</span>
                    <CoinValue amount={trophyDividend.amount} size={13} />
                  </>
                )}
              </button>
            </div>
          )}

          {roomBuffs.activeBuffs.length === 0 ? (
            <div style={{ padding: '12px', borderRadius: 14, background: 'var(--mist)', fontSize: 12.5, color: 'var(--muted)' }}>
              Place furniture and toys from the Star Coin Shop to activate permanent sanctuary bonuses (Dining Table boosts meals, Royal Bed boosts rest, Trophy Shelf pays daily Star Coins, Toys boost playtime!).
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
              {roomBuffs.activeBuffs.map((b) => (
                <div
                  key={b.itemId}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 14,
                    background: 'var(--mist)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                    {b.emoji} {b.label}
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#157347' }}>{b.effectText}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subView === 'coins' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Daily Economy Summary */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div style={{ padding: '9px 10px', borderRadius: 14, background: '#EFFAF3', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#166534' }}>Earned Today</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#15803D', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CoinValue amount={`+${economy.earnedToday}`} size={14} />
              </div>
            </div>
            <div style={{ padding: '9px 10px', borderRadius: 14, background: '#FEF2F2', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#991B1B' }}>Spent Today</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CoinValue amount={`-${economy.spentToday}`} size={14} />
              </div>
            </div>
            <div style={{ padding: '9px 10px', borderRadius: 14, background: 'var(--mist)', textAlign: 'center' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Arcade Cap Left</div>
              <div style={{ fontSize: 15, fontWeight: 900, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CoinValue amount={economy.arcadeRemainingToday} size={14} />
              </div>
            </div>
          </div>

          {/* Quick-Sell Spare Duplicates (only items with > 1 copy) */}
          <div style={{ padding: '10px 12px', borderRadius: 14, background: 'var(--mist)' }}>
            <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 6 }}>
              Quick-Sell Spare Duplicates (Bramble Market)
            </div>
            {economy.sellableItems.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                No spare duplicates to sell yet. Items only appear here once you own more than 1 copy.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 165, overflowY: 'auto' }}>
                {economy.sellableItems.slice(0, 10).map((it) => (
                  <div
                    key={it.itemDefinitionId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 9px',
                      borderRadius: 11,
                      background: '#FFFFFF',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <img
                        src={getItemThumbnailUrl(it.itemDefinitionId)}
                        alt=""
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 7,
                          objectFit: 'contain',
                          background: '#f5f6f8',
                          padding: 2,
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ fontSize: 12, fontWeight: 800 }}>
                        {it.name}{' '}
                        <span style={{ color: 'var(--muted)', fontWeight: 700 }}>
                          (×{it.maxSellQty} spare · {it.rarity})
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      className="btn-black"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                      onClick={() => onQuickSellItem(it.itemDefinitionId, it.name, it.unitPrice)}
                    >
                      <span>Sell 1 ·</span>
                      <CoinValue amount={`+${it.unitPrice}`} size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Coin Ledger */}
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', marginBottom: 6 }}>
              Recent Coin Activity
            </div>
            {economy.ledger.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>No coin transactions recorded yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 145, overflowY: 'auto' }}>
                {economy.ledger.slice(0, 10).map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      padding: '5px 8px',
                      borderRadius: 10,
                      background: 'var(--mist)',
                    }}
                  >
                    <span style={{ color: 'var(--ink)' }}>{entry.summary}</span>
                    <strong style={{ color: entry.delta >= 0 ? '#15803D' : '#B91C1C', whiteSpace: 'nowrap' }}>
                      <CoinValue amount={entry.delta >= 0 ? `+${entry.delta}` : entry.delta} size={12} />
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
