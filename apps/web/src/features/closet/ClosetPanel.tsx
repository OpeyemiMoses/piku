import React from 'react';
import {
  CollectionEncyclopedia,
  FURNITURE_SLOTS,
  MASTER_COLLECTION,
} from '../../components/CollectionEncyclopedia.tsx';
import {
  HOME_DECOR_THEMES,
  type OutfitStateId,
  type OutfitStateOption,
  type SpeciesEntry,
} from '../../lib/models.ts';

export type ClosetSubTab = 'wardrobe' | 'collection' | 'furniture';

export interface ClosetPanelProps {
  companionName: string;
  speciesInfo: SpeciesEntry;
  homeRoomName: string;
  closetSubTab: ClosetSubTab;
  onChangeSubTab: (tab: ClosetSubTab) => void;
  outfitState: OutfitStateId;
  currentOutfitOption: OutfitStateOption;
  outfitIcons: Record<OutfitStateId, string>;
  homeDecorThemeId: string;
  starCoins: number;
  shopItems: any[];
  inventory: { items: any[]; catalogue: Record<string, any> };
  placements: any[];
  busy: boolean;
  onSelectOutfit: (id: OutfitStateId) => void;
  onWearConfirm: () => void;
  onSelectHomeDecorTheme: (themeId: string, label: string) => void;
  onEatInventoryFood: (itemDefinitionId: string, itemName: string) => void;
  onSwapFurnitureSlot: (slotId: string, itemId: string, label: string) => void;
  onBuyShopItem: (itemDefinitionId: string) => void;
  onToggleEquipItem: (itemInstanceId: string, equip: boolean) => void;
  onPlaceFurniture: (itemInstanceId: string, itemName: string) => void;
  onRemovePlacement: (placementId: string) => void;
}

export const ClosetPanel: React.FC<ClosetPanelProps> = ({
  companionName,
  speciesInfo,
  homeRoomName,
  closetSubTab,
  onChangeSubTab,
  outfitState,
  currentOutfitOption,
  outfitIcons,
  homeDecorThemeId,
  starCoins,
  shopItems,
  inventory,
  placements,
  busy,
  onSelectOutfit,
  onWearConfirm,
  onSelectHomeDecorTheme,
  onEatInventoryFood,
  onSwapFurnitureSlot,
  onBuyShopItem,
  onToggleEquipItem,
  onPlaceFurniture,
  onRemovePlacement,
}) => {
  const ownedFoods = inventory.items.filter(
    (it: any) => String(it.item_definition_id || '').startsWith('food_') && Number(it.quantity) > 0,
  );

  return (
    <>
      <div className="clean-card" style={{ padding: '10px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['wardrobe', '🚪 Wardrobe & Shop'],
            ['collection', '🎒 All Inventory (3D)'],
            ['furniture', '🛋️ Room Furniture'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={closetSubTab === key ? 'btn-black' : 'btn-mist'}
            style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
            onClick={() => onChangeSubTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {closetSubTab === 'collection' && (
        <div className="clean-card">
          <CollectionEncyclopedia
            inventoryItems={inventory.items}
            roomPlacements={placements}
            busy={busy}
            onEatFood={(id, name) => onEatInventoryFood(id, name)}
            onSwapFurniture={(slotId, itemId, label) => onSwapFurnitureSlot(slotId, itemId, label)}
          />
        </div>
      )}

      {closetSubTab === 'furniture' && (
        <div className="clean-card">
          <div className="section-kicker">Base vs. Shop Furniture</div>
          <h2 className="section-heading" style={{ marginBottom: 6 }}>
            Swap Furniture in {homeRoomName}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 12px' }}>
            Switch any room slot between your original base furniture and any furniture you own from the Star Coin Shop!
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {FURNITURE_SLOTS.map((slot) => {
              const ownedForSlot = MASTER_COLLECTION.filter(
                (it) =>
                  it.roomSlotId === slot.slotId &&
                  inventory.items.some((inv: any) => inv.item_definition_id === it.id && Number(inv.quantity) > 0),
              );
              const activeOverride = placements.find((p: any) => p.room_id === slot.slotId)?.item_definition_id ?? 'base';
              return (
                <div key={slot.slotId} style={{ padding: '10px 12px', borderRadius: 16, background: 'var(--mist)' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 900, marginBottom: 6 }}>
                    {slot.emoji} {slot.label}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={busy}
                      className={activeOverride === 'base' ? 'btn-black' : 'btn-mist'}
                      style={{ padding: '6px 10px', fontSize: 11.5, background: activeOverride === 'base' ? undefined : '#fff' }}
                      onClick={() => onSwapFurnitureSlot(slot.slotId, 'base', slot.baseLabel)}
                    >
                      {slot.baseLabel} {activeOverride === 'base' ? '✓' : ''}
                    </button>
                    {ownedForSlot.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busy}
                        className={activeOverride === opt.id ? 'btn-black' : 'btn-mist'}
                        style={{ padding: '6px 10px', fontSize: 11.5, background: activeOverride === opt.id ? undefined : '#fff' }}
                        onClick={() => onSwapFurnitureSlot(slot.slotId, opt.id, opt.name)}
                      >
                        {opt.emoji} {opt.name} {activeOverride === opt.id ? '✓' : ''}
                      </button>
                    ))}
                    {ownedForSlot.length === 0 && (
                      <span style={{ fontSize: 11.5, color: 'var(--muted)', alignSelf: 'center' }}>
                        Buy alternate styles in Star Coin Shop
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {closetSubTab === 'wardrobe' && (
        <>
          {ownedFoods.length > 0 && (
            <div className="clean-card">
              <div className="section-kicker">Your Pantry · Ready to Eat</div>
              <h2 className="section-heading" style={{ marginBottom: 10 }}>
                🍽️ Serve Bought Meals &amp; Treats
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ownedFoods.map((it: any) => {
                  const def = inventory.catalogue?.[it.item_definition_id];
                  const colItem = MASTER_COLLECTION.find((m) => m.id === it.item_definition_id);
                  return (
                    <button
                      key={it.instance_id}
                      type="button"
                      disabled={busy}
                      className="btn-mist"
                      style={{ padding: '8px 12px', fontSize: 12.5, gap: 6 }}
                      onClick={() => onEatInventoryFood(it.item_definition_id, def?.name ?? it.item_definition_id)}
                    >
                      <span>{colItem?.emoji ?? '🍽️'}</span>
                      <span>{def?.name ?? it.item_definition_id}</span>
                      <span style={{ fontWeight: 900, opacity: 0.7 }}>×{it.quantity}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="clean-card">
            <h2 className="section-heading" style={{ marginBottom: 14 }}>
              {speciesInfo.outfitThemeName ?? 'Wardrobe'}
            </h2>

            <div className="outfit-grid">
              {speciesInfo.outfitStates.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`outfit-tile ${outfitState === opt.id ? 'active' : ''}`}
                  onClick={() => onSelectOutfit(opt.id)}
                >
                  <span style={{ fontSize: 20 }}>{outfitIcons[opt.id]}</span>
                  <span className="outfit-tile-label">{opt.shortLabel}</span>
                </button>
              ))}
            </div>

            <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 18, background: 'var(--mist)' }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>{currentOutfitOption.label}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                {currentOutfitOption.description}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn-black" onClick={onWearConfirm}>
                Wear {currentOutfitOption.label}
              </button>
              {outfitState !== 'bare' && (
                <button type="button" className="btn-mist" onClick={() => onSelectOutfit('bare')}>
                  Take it off (Natural Fur)
                </button>
              )}
            </div>
          </div>

          <div className="clean-card">
            <div className="section-kicker">Room Customisation</div>
            <h2 className="section-heading" style={{ marginBottom: 10 }}>
              Wallpaper &amp; Floor Style
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
              {HOME_DECOR_THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  className={`outfit-tile ${homeDecorThemeId === th.id ? 'active' : ''}`}
                  style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '9px 10px', gap: 8 }}
                  onClick={() => onSelectHomeDecorTheme(th.id, th.label)}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: th.swatch,
                      border: '1.5px solid rgba(0,0,0,0.12)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: 11.5, fontWeight: 800, textAlign: 'left' }}>{th.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="clean-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div>
                <div className="section-kicker">Spend Earned Coins</div>
                <h2 className="section-heading">Star Coin Shop</h2>
              </div>
              <span className="star-coins-pill">🪙 {starCoins}</span>
            </div>
            <div className="shop-grid">
              {shopItems.map((entry: any) => {
                const def = entry.definition;
                const canAfford = starCoins >= Number(entry.priceCoins);
                return (
                  <div key={entry.itemDefinitionId} className="shop-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 22 }}>{entry.emoji}</span>
                      <span className="shop-tag">{entry.tag}</span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{def?.name ?? entry.itemDefinitionId}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.35, flex: 1 }}>
                      {def?.description}
                    </div>
                    <button
                      type="button"
                      className={canAfford ? 'btn-black' : 'btn-mist'}
                      style={{ padding: '7px 10px', fontSize: 12, marginTop: 8, width: '100%' }}
                      disabled={busy || !canAfford}
                      onClick={() => onBuyShopItem(entry.itemDefinitionId)}
                    >
                      {canAfford ? `Buy · 🪙 ${entry.priceCoins}` : `Need 🪙 ${entry.priceCoins}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="clean-card">
            <div className="section-kicker">Belongings &amp; Home Sanctuary Decor</div>
            <h2 className="section-heading" style={{ marginBottom: 8 }}>
              Keepsakes ({inventory.items.length})
            </h2>
            {inventory.items.map((item) => {
              const def = inventory.catalogue[item.item_definition_id];
              const isEquip = Boolean(def?.slot);
              const isFurniture = def?.category === 'furniture' || def?.category === 'decoration';
              return (
                <div key={item.instance_id} className="list-row">
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                      {def?.name ?? item.item_definition_id} ×{item.quantity}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{def?.description}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {isEquip && (
                      <button
                        type="button"
                        className={item.equipped_slot ? 'btn-mist' : 'btn-black'}
                        style={{ padding: '8px 14px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => onToggleEquipItem(item.instance_id, !item.equipped_slot)}
                      >
                        {item.equipped_slot ? 'Take off' : 'Wear'}
                      </button>
                    )}
                    {isFurniture && (
                      <button
                        type="button"
                        className="btn-mist"
                        style={{ padding: '8px 14px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => onPlaceFurniture(item.instance_id, def?.name ?? item.item_definition_id)}
                      >
                        Place
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {placements.length > 0 && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <div className="section-kicker" style={{ marginBottom: 6 }}>
                  Placed in Sanctuary ({placements.length})
                </div>
                {placements.map((p) => (
                  <div key={p.id} className="list-row">
                    <span style={{ fontSize: 13, fontWeight: 700 }}>
                      {inventory.catalogue[p.item_definition_id]?.name ?? p.item_definition_id}
                    </span>
                    <button
                      type="button"
                      className="btn-mist danger"
                      style={{ padding: '6px 12px', fontSize: 11.5 }}
                      disabled={busy}
                      onClick={() => onRemovePlacement(p.id)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
};
