import React from 'react';
import { FESTIVAL_SEASONS } from '../../lib/models.ts';

export interface GrowthInfo {
  xp: number;
  stage: 'baby' | 'sprout' | 'grown' | 'radiant';
  nextThreshold: number;
  careStreakDays: number;
}

export interface DailyWishItem {
  id: string;
  title: string;
  description: string;
  category: string;
  targetCount: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimedAt: string | null;
}

export interface CraftRecipeItem {
  id: string;
  name: string;
  emoji: string;
  category: 'kitchen' | 'workshop';
  description: string;
  ingredients: Array<{ itemDefinitionId: string; quantity: number }>;
  outputItemDefinitionId: string;
  rewardXp: number;
}

export interface GrowthWishesCardProps {
  companionName: string;
  growth: GrowthInfo;
  wishes: DailyWishItem[];
  homeZone: 'room' | 'yard';
  activeSeason: string;
  busy: boolean;
  onClaimWish: (wishId: string) => void;
  onChangeHomeZone: (zone: 'room' | 'yard') => void;
  onChangeSeason: (seasonId: string) => void;
}

const STAGE_META: Record<GrowthInfo['stage'], { emoji: string; label: string }> = {
  baby: { emoji: '🐣', label: 'Baby' },
  sprout: { emoji: '🌱', label: 'Sprout' },
  grown: { emoji: '🌿', label: 'Grown' },
  radiant: { emoji: '✨', label: 'Radiant' },
};

export const GrowthWishesCard: React.FC<GrowthWishesCardProps> = ({
  companionName,
  growth,
  wishes,
  homeZone,
  activeSeason,
  busy,
  onClaimWish,
  onChangeHomeZone,
  onChangeSeason,
}) => {
  const stageMeta = STAGE_META[growth.stage] ?? STAGE_META.baby;
  const pct = growth.stage === 'radiant' ? 100 : Math.min(100, Math.round((growth.xp / Math.max(1, growth.nextThreshold)) * 100));

  return (
    <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div className="section-kicker">Growth &amp; Sanctuary</div>
          <h2 className="section-heading">
            {stageMeta.emoji} {stageMeta.label} {companionName}
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              background: '#FFF4DC',
              color: '#7D4A0A',
              fontSize: 11.5,
              fontWeight: 800,
            }}
          >
            🔥 {growth.careStreakDays}d streak
          </span>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              background: 'var(--mist)',
              fontSize: 11.5,
              fontWeight: 800,
            }}
          >
            {growth.xp} XP
          </span>
        </div>
      </div>

      <div className="meter-row" style={{ margin: 0 }}>
        <span style={{ fontSize: 11.5 }}>{growth.stage === 'radiant' ? 'Max Stage' : `Next Stage (${growth.nextThreshold} XP)`}</span>
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #42B883, #F2C763)' }} />
        </div>
        <span style={{ fontSize: 11.5 }}>{pct}%</span>
      </div>

      {/* Multi-Room / Yard Switcher */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={busy}
          className={homeZone === 'room' ? 'btn-black' : 'btn-mist'}
          style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
          onClick={() => onChangeHomeZone('room')}
        >
          🏡 Indoor Room
        </button>
        <button
          type="button"
          disabled={busy}
          className={homeZone === 'yard' ? 'btn-black' : 'btn-mist'}
          style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
          onClick={() => onChangeHomeZone('yard')}
        >
          🌿 Garden Yard
        </button>
      </div>

      {/* Seasonal Festival Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>
          Festival:
        </span>
        {FESTIVAL_SEASONS.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={busy}
            title={s.description}
            className={activeSeason === s.id ? 'btn-black' : 'btn-mist'}
            style={{ padding: '4px 9px', fontSize: 11 }}
            onClick={() => onChangeSeason(s.id)}
          >
            {s.emoji} {s.id === 'auto' ? 'Auto' : s.label.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Daily Non-Punitive Wishes */}
      {wishes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
          <div className="section-kicker">Today&apos;s Cozy Wishes</div>
          {wishes.map((w) => {
            const done = w.progress >= w.targetCount;
            const claimed = Boolean(w.claimedAt);
            return (
              <div
                key={w.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 11px',
                  borderRadius: 14,
                  background: claimed ? '#EEF9F1' : 'var(--mist)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                    {claimed ? '✓ ' : done ? '✦ ' : '○ '}
                    {w.title} ({Math.min(w.progress, w.targetCount)}/{w.targetCount})
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {w.description} · +🪙{w.rewardCoins} · +{w.rewardXp} XP
                  </div>
                </div>
                {claimed ? (
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#1A9859', flexShrink: 0 }}>Claimed</span>
                ) : done ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="btn-black"
                    style={{ padding: '6px 12px', fontSize: 11.5, flexShrink: 0 }}
                    onClick={() => onClaimWish(w.id)}
                  >
                    Claim
                  </button>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', flexShrink: 0 }}>In progress</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface WorkshopSectionProps {
  recipes: CraftRecipeItem[];
  inventoryItems: any[];
  inventoryCatalogue: Record<string, any>;
  displayPedestalItemId: string | null;
  busy: boolean;
  onCraftRecipe: (recipeId: string) => void;
  onSelectPedestalItem: (itemDefinitionId: string | null) => void;
}

export const WorkshopSection: React.FC<WorkshopSectionProps> = ({
  recipes,
  inventoryItems,
  inventoryCatalogue,
  displayPedestalItemId,
  busy,
  onCraftRecipe,
  onSelectPedestalItem,
}) => {
  const qtyByDef = new Map<string, number>();
  for (const it of inventoryItems) {
    if (!it.equipped_slot) {
      qtyByDef.set(it.item_definition_id, (qtyByDef.get(it.item_definition_id) ?? 0) + Number(it.quantity ?? 0));
    }
  }

  const showcaseableItems = inventoryItems.filter(
    (it) =>
      Number(it.quantity) > 0 &&
      it.item_definition_id !== 'currency_star_coin' &&
      (String(it.item_definition_id).startsWith('world_') ||
        inventoryCatalogue[it.item_definition_id]?.category === 'collectible'),
  );

  return (
    <>
      <div className="clean-card">
        <div className="section-kicker">Cozy Kitchen &amp; Craft Bench</div>
        <h2 className="section-heading" style={{ marginBottom: 6 }}>
          🍳 Craft Treats &amp; Keepsakes
        </h2>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)' }}>
          Combine items discovered in open worlds into homemade gourmet meals and rare gifts (+Growth XP!).
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {recipes.map((r) => {
            const canCraft = r.ingredients.every((ing) => (qtyByDef.get(ing.itemDefinitionId) ?? 0) >= ing.quantity);
            return (
              <div
                key={r.id}
                style={{
                  padding: '11px 12px',
                  borderRadius: 16,
                  background: 'var(--mist)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                    {r.emoji} {r.name}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{r.description}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {r.ingredients.map((ing) => {
                      const have = qtyByDef.get(ing.itemDefinitionId) ?? 0;
                      const label = inventoryCatalogue[ing.itemDefinitionId]?.name ?? ing.itemDefinitionId;
                      return (
                        <span
                          key={ing.itemDefinitionId}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: have >= ing.quantity ? '#DCF6E4' : '#FFFFFF',
                            color: have >= ing.quantity ? '#157347' : 'var(--muted)',
                          }}
                        >
                          {label}: {have}/{ing.quantity}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || !canCraft}
                  className={canCraft ? 'btn-black' : 'btn-mist'}
                  style={{ padding: '8px 14px', fontSize: 12 }}
                  onClick={() => onCraftRecipe(r.id)}
                >
                  {canCraft ? `Craft (+${r.rewardXp} XP)` : 'Need Items'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="clean-card">
        <div className="section-kicker">Sanctuary Trophy Showcase</div>
        <h2 className="section-heading" style={{ marginBottom: 6 }}>
          🏛️ Display Pedestal
        </h2>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)' }}>
          Pick a discovered treasure to display rotating on your carved oak and velvet Sanctuary pedestal.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            disabled={busy}
            className={!displayPedestalItemId ? 'btn-black' : 'btn-mist'}
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={() => onSelectPedestalItem(null)}
          >
            Empty Cushion {!displayPedestalItemId ? '✓' : ''}
          </button>
          {showcaseableItems.map((it) => {
            const name = inventoryCatalogue[it.item_definition_id]?.name ?? it.item_definition_id;
            const active = displayPedestalItemId === it.item_definition_id;
            return (
              <button
                key={it.instance_id}
                type="button"
                disabled={busy}
                className={active ? 'btn-black' : 'btn-mist'}
                style={{ padding: '7px 11px', fontSize: 12 }}
                onClick={() => onSelectPedestalItem(it.item_definition_id)}
              >
                ✦ {name} {active ? '✓' : ''}
              </button>
            );
          })}
          {showcaseableItems.length === 0 && (
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              Explore any world and collect 3D treasures to showcase them here!
            </span>
          )}
        </div>
      </div>
    </>
  );
};
