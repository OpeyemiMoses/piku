import React from 'react';
import { CoinValue } from '../../shared/components/UiIcons.tsx';
import { ModalSelect, type ModalSelectOption } from '../../shared/components/ModalSelect.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

export interface GrowthInfo {
  xp: number;
  stage: 'baby' | 'sprout' | 'grown' | 'radiant';
  stageFloor?: number;
  nextThreshold: number;
  coinMultiplier?: number;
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
  busy: boolean;
  onClaimWish: (wishId: string) => void;
  onChangeHomeZone: (zone: 'room' | 'yard') => void;
}

const STAGE_ORDER: Array<{
  id: GrowthInfo['stage'];
  emoji: string;
  label: string;
  minXp: number;
  perk: string;
}> = [
  { id: 'baby', emoji: '🐣', label: 'Baby', minXp: 0, perk: 'Starting Sanctuary bond' },
  { id: 'sprout', emoji: '🌱', label: 'Sprout', minXp: 100, perk: '+10% Wish Coins & taller stature' },
  { id: 'grown', emoji: '🌿', label: 'Grown', minXp: 300, perk: '+20% Wish Coins & proud stride' },
  { id: 'radiant', emoji: '✨', label: 'Radiant', minXp: 600, perk: '+30% Wish Coins & golden aura' },
];

export const GrowthWishesCard: React.FC<GrowthWishesCardProps> = ({
  companionName,
  growth,
  wishes,
  homeZone,
  busy,
  onClaimWish,
  onChangeHomeZone,
}) => {
  const curIdx = Math.max(0, STAGE_ORDER.findIndex((s) => s.id === growth.stage));
  const curStage = STAGE_ORDER[curIdx] ?? STAGE_ORDER[0];
  const nextStage = STAGE_ORDER[curIdx + 1] ?? null;
  const floor = growth.stageFloor ?? curStage.minXp;
  const span = Math.max(1, growth.nextThreshold - floor);
  const progressInStage = Math.max(0, growth.xp - floor);
  const pct = nextStage ? Math.min(100, Math.round((progressInStage / span) * 100)) : 100;
  const xpLeft = nextStage ? Math.max(0, growth.nextThreshold - growth.xp) : 0;
  const streakBonus = Math.min(10, Math.max(0, (growth.careStreakDays - 1) * 2));

  return (
    <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div className="section-kicker">Companion Growth &amp; Sanctuary</div>
          <h2 className="section-heading">
            {curStage.emoji} {curStage.label} {companionName}
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span
            title={streakBonus > 0 ? `+${streakBonus} bonus XP on every activity` : 'Care daily to build streak bonus XP'}
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              background: '#FFF4DC',
              color: '#7D4A0A',
              fontSize: 11.5,
              fontWeight: 800,
            }}
          >
            🔥 {growth.careStreakDays}d streak{streakBonus > 0 ? ` (+${streakBonus} XP)` : ''}
          </span>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              background: '#111114',
              color: '#FFFFFF',
              fontSize: 11.5,
              fontWeight: 800,
            }}
          >
            {growth.xp} XP
          </span>
        </div>
      </div>

      {/* 4-Stage Growth Roadmap Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
        {STAGE_ORDER.map((st, idx) => {
          const unlocked = idx <= curIdx;
          const active = idx === curIdx;
          return (
            <div
              key={st.id}
              title={`${st.label} (${st.minXp} XP): ${st.perk}`}
              style={{
                padding: '6px 6px',
                borderRadius: 12,
                textAlign: 'center',
                background: active ? '#111114' : unlocked ? '#E8F7EE' : 'var(--mist)',
                color: active ? '#FFFFFF' : unlocked ? '#157347' : 'var(--muted)',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              <div>{st.emoji} {st.label}</div>
              <div style={{ fontSize: 9.5, opacity: 0.78 }}>{st.minXp} XP</div>
            </div>
          );
        })}
      </div>

      {/* Stage-Relative Progress Bar + Perk Callout */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div className="meter-row" style={{ margin: 0 }}>
          <span style={{ fontSize: 11.5, fontWeight: 700 }}>
            {nextStage ? `${xpLeft} XP to ${nextStage.emoji} ${nextStage.label}` : '✨ Radiant Max Stage'}
          </span>
          <div className="meter-track">
            <div className="meter-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #42B883, #F2C763)' }} />
          </div>
          <span style={{ fontSize: 11.5, fontWeight: 800 }}>{pct}%</span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
          <strong>Active Perk:</strong> {curStage.perk}
          {nextStage ? ` · Next: ${nextStage.perk}` : ''}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 2 }}>
          {['🍓 Care +15 XP', '🗺️ Explore +15 XP', '💬 Chat +12 XP', '🍳 Craft +30 XP', '✨ Wishes +30 XP'].map((tip) => (
            <span
              key={tip}
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 999,
                background: 'var(--mist)',
                color: 'var(--muted)',
              }}
            >
              {tip}
            </span>
          ))}
        </div>
      </div>

      {/* Indoor Room / Garden Yard Switcher */}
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

      {/* Daily Randomized Non-Punitive Wishes */}
      {wishes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="section-kicker">Today&apos;s Cozy Wishes</div>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Refreshes randomly daily</span>
          </div>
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
                  <div style={{ fontSize: 11, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                    <span>{w.description} ·</span>
                    <CoinValue amount={`+${w.rewardCoins}`} size={12} />
                    <span>· +{w.rewardXp} XP</span>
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

const CRAFTED_ICON: Record<string, string> = {
  food_crafted_apple_tart: '/item-icons/crafted_apple_tart.png',
  food_crafted_forest_cocoa: '/item-icons/crafted_forest_cocoa.png',
  food_crafted_starlight_elixir: '/item-icons/crafted_starlight_elixir.png',
  item_crafted_memory_charm: '/item-icons/crafted_friendship_charm.png',
};

export interface WorkshopSectionProps {
  recipes: CraftRecipeItem[];
  inventoryItems: any[];
  inventoryCatalogue: Record<string, any>;
  displayPedestalItemId: string | null;
  busy: boolean;
  onCraftRecipe: (recipeId: string) => void;
  onEatCraftedFood: (itemDefinitionId: string, itemName: string) => void;
  onSelectPedestalItem: (itemDefinitionId: string | null) => void;
}

export const WorkshopSection: React.FC<WorkshopSectionProps> = ({
  recipes,
  inventoryItems,
  inventoryCatalogue,
  displayPedestalItemId,
  busy,
  onCraftRecipe,
  onEatCraftedFood,
  onSelectPedestalItem,
}) => {
  const qtyByDef = new Map<string, number>();
  for (const it of inventoryItems) {
    if (!it.equipped_slot) {
      qtyByDef.set(it.item_definition_id, (qtyByDef.get(it.item_definition_id) ?? 0) + Number(it.quantity ?? 0));
    }
  }

  const recipeOutputIds = new Set(recipes.map((r) => r.outputItemDefinitionId));
  const craftedCreations = inventoryItems.filter(
    (it) =>
      Number(it.quantity) > 0 &&
      (recipeOutputIds.has(String(it.item_definition_id)) ||
        String(it.item_definition_id).includes('_crafted_') ||
        String(it.acquired_source) === 'cozy_crafting'),
  );

  const showcaseableItems = inventoryItems.filter(
    (it) =>
      Number(it.quantity) > 0 &&
      it.item_definition_id !== 'currency_star_coin' &&
      (String(it.item_definition_id).startsWith('world_') ||
        String(it.item_definition_id).includes('_crafted_') ||
        String(it.acquired_source) === 'cozy_crafting' ||
        inventoryCatalogue[it.item_definition_id]?.category === 'collectible'),
  );

  return (
    <>
      {/* Dedicated Showcase Shelf for Everything Crafted in the Workshop! */}
      <div className="clean-card">
        <div className="section-kicker">Handmade Pantry &amp; Keepsakes</div>
        <h2 className="section-heading" style={{ marginBottom: 6 }}>
          ✨ My Crafted Creations ({craftedCreations.length})
        </h2>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)' }}>
          Every treat and keepsake you create in the Workshop is stored right here, ready to serve, display on your pedestal, or trade with friends.
        </p>
        {craftedCreations.length === 0 ? (
          <div
            style={{
              padding: '14px 12px',
              borderRadius: 14,
              background: 'var(--mist)',
              fontSize: 12.5,
              color: 'var(--muted)',
              textAlign: 'center',
            }}
          >
            No crafted items yet! Craft any recipe below and your creations will appear right here on your Workshop Shelf.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {craftedCreations.map((it) => {
              const defId = String(it.item_definition_id);
              const def = inventoryCatalogue[defId];
              const name = def?.name ?? defId;
              const isEdible = defId.startsWith('food_') || Boolean(def?.consumable);
              const iconUrl = CRAFTED_ICON[defId];
              const isOnPedestal = displayPedestalItemId === defId;
              return (
                <div
                  key={it.instance_id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: '#FFFDF7',
                    border: '1.5px solid var(--line)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180, flex: 1 }}>
                    {iconUrl && (
                      <img
                        src={iconUrl}
                        alt={name}
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          objectFit: 'contain',
                          background: 'var(--mist)',
                          padding: 3,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {name}{' '}
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'var(--mist)',
                            marginLeft: 4,
                          }}
                        >
                          ×{it.quantity}
                        </span>
                      </div>
                      {def?.description && (
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{def.description}</div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {isEdible && (
                      <button
                        type="button"
                        disabled={busy}
                        className="btn-black"
                        style={{ padding: '7px 11px', fontSize: 11.5 }}
                        onClick={() => onEatCraftedFood(defId, name)}
                      >
                        🍽️ Serve &amp; Eat
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      className={isOnPedestal ? 'btn-black' : 'btn-mist'}
                      style={{ padding: '7px 11px', fontSize: 11.5 }}
                      onClick={() => onSelectPedestalItem(isOnPedestal ? null : defId)}
                    >
                      {isOnPedestal ? '🏛️ On Pedestal ✓' : '🏛️ Display'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
          Pick a discovered treasure or crafted keepsake to display rotating on your carved oak and velvet Sanctuary pedestal.
        </p>
        {(() => {
          const pedestalOptions: ModalSelectOption[] = [
            {
              value: '',
              label: 'Empty Cushion',
              subtitle: 'Clear the velvet pedestal cushion',
              icon: '🛋️',
            },
            ...showcaseableItems.map((it) => {
              const def = inventoryCatalogue[it.item_definition_id];
              const name = def?.name ?? it.item_definition_id;
              return {
                value: it.item_definition_id,
                label: name,
                subtitle: def?.description ?? '3D collectible keepsake',
                badge: it.quantity > 1 ? `×${it.quantity}` : undefined,
                imageUrl: getItemThumbnailUrl(it.item_definition_id) ?? undefined,
                icon: '✦',
              };
            }),
          ];
          return (
            <ModalSelect
              value={displayPedestalItemId ?? ''}
              options={pedestalOptions}
              disabled={busy}
              kicker="Sanctuary Trophy Showcase"
              title="Choose Pedestal Treasure"
              placeholder="Select a treasure to display..."
              onChange={(val) => onSelectPedestalItem(val ? val : null)}
            />
          );
        })()}
        {showcaseableItems.length === 0 && (
          <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted)' }}>
            Explore any world and collect 3D treasures to showcase them here!
          </p>
        )}
      </div>
    </>
  );
};
