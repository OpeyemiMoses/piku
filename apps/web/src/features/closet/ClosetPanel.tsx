import React, { useState } from 'react';
import {
  CollectionEncyclopedia,
  FURNITURE_SLOTS,
  MASTER_COLLECTION,
} from './CollectionEncyclopedia.tsx';
import {
  HOME_DECOR_THEMES,
  type OutfitStateId,
  type OutfitStateOption,
  type SpeciesEntry,
} from '../stage/models.constants.ts';
import { WorkshopSection, type CraftRecipeItem } from '../workshop/WorkshopPanel.tsx';
import { PlayerBazaarPanel, type BazaarDataView } from './PlayerBazaarPanel.tsx';
import {
  BagIcon,
  CoinValue,
  HangerIcon,
  SofaIcon,
  StoreIcon,
  WrenchCraftIcon,
} from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

export type ClosetSubTab = 'wardrobe' | 'collection' | 'furniture' | 'workshop' | 'bazaar';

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
  craftRecipes: CraftRecipeItem[];
  displayPedestalItemId: string | null;
  busy: boolean;
  onSelectOutfit: (id: OutfitStateId) => void;
  onWearConfirm: () => void;
  onSelectHomeDecorTheme: (themeId: string, label: string) => void;
  onEatInventoryFood: (itemDefinitionId: string, itemName: string) => void;
  onSwapFurnitureSlot: (slotId: string, itemId: string, label: string) => void;
  onBuyShopItem: (itemDefinitionId: string) => void;
  onCraftRecipe: (recipeId: string) => void;
  onSelectPedestalItem: (itemDefinitionId: string | null) => void;
  bazaar?: BazaarDataView | null;
  onCreateBazaarListing?: (payload: {
    itemDefinitionId: string;
    quantity: number;
    priceCoins: number;
    note?: string;
  }) => Promise<void>;
  onBuyBazaarListing?: (listingId: string) => Promise<void>;
  onCancelBazaarListing?: (listingId: string) => Promise<void>;
}

export const ClosetPanel: React.FC<ClosetPanelProps> = ({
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
  craftRecipes,
  displayPedestalItemId,
  busy,
  onSelectOutfit,
  onWearConfirm,
  onSelectHomeDecorTheme,
  onEatInventoryFood,
  onSwapFurnitureSlot,
  onBuyShopItem,
  onCraftRecipe,
  onSelectPedestalItem,
  bazaar = null,
  onCreateBazaarListing,
  onBuyBazaarListing,
  onCancelBazaarListing,
}) => {
  const [shopFilter, setShopFilter] = useState<'All' | 'Owned' | 'Furniture' | 'Treat' | 'Toy'>('All');
  const ownedFoods = inventory.items.filter(
    (it: any) => String(it.item_definition_id || '').startsWith('food_') && Number(it.quantity) > 0,
  );
  const ownedAllIds = new Set(
    inventory.items
      .filter((it: any) => Number(it.quantity) > 0)
      .map((it: any) => String(it.item_definition_id)),
  );
  const ownedNonConsumableIds = new Set(
    inventory.items
      .filter((it: any) => !String(it.item_definition_id || '').startsWith('food_') && Number(it.quantity) > 0)
      .map((it: any) => String(it.item_definition_id)),
  );
  const ownedShopCount = shopItems.filter((entry: any) => ownedAllIds.has(entry.itemDefinitionId)).length;
  const filteredShopItems = shopItems.filter((entry: any) => {
    if (shopFilter === 'All') return true;
    if (shopFilter === 'Owned') return ownedAllIds.has(entry.itemDefinitionId);
    return entry.tag === shopFilter;
  });

  return (
    <>
      <div className="clean-card" style={{ padding: '10px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['wardrobe', 'Wardrobe & Shop', <HangerIcon key="i" size={14} />],
            ['bazaar', `Player Bazaar${bazaar && bazaar.listings.length > 0 ? ` (${bazaar.listings.length})` : ''}`, <StoreIcon key="i" size={14} />],
            ['workshop', 'Workshop', <WrenchCraftIcon key="i" size={14} />],
            ['collection', 'Inventory (3D)', <BagIcon key="i" size={14} />],
            ['furniture', 'Room Furniture', <SofaIcon key="i" size={14} />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            className={closetSubTab === key ? 'btn-black' : 'btn-mist'}
            style={{
              flex: '1 1 112px',
              minWidth: 0,
              padding: '8px 10px',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
            onClick={() => onChangeSubTab(key)}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {closetSubTab === 'bazaar' && bazaar && onCreateBazaarListing && onBuyBazaarListing && onCancelBazaarListing && (
        <PlayerBazaarPanel
          bazaar={bazaar}
          busy={busy}
          onCreateListing={onCreateBazaarListing}
          onBuyListing={onBuyBazaarListing}
          onCancelListing={onCancelBazaarListing}
        />
      )}

      {closetSubTab === 'workshop' && (
        <WorkshopSection
          recipes={craftRecipes}
          inventoryItems={inventory.items}
          inventoryCatalogue={inventory.catalogue}
          displayPedestalItemId={displayPedestalItemId}
          busy={busy}
          onCraftRecipe={onCraftRecipe}
          onEatCraftedFood={(id, name) => onEatInventoryFood(id, name)}
          onSelectPedestalItem={onSelectPedestalItem}
        />
      )}

      {closetSubTab === 'collection' && (
        <div className="clean-card">
          <CollectionEncyclopedia
            inventoryItems={inventory.items}
            roomPlacements={placements}
            shopItems={shopItems}
            starCoins={starCoins}
            busy={busy}
            onEatFood={(id, name) => onEatInventoryFood(id, name)}
            onSwapFurniture={(slotId, itemId, label) => onSwapFurnitureSlot(slotId, itemId, label)}
            onBuyShopItem={(itemId) => onBuyShopItem(itemId)}
          />
        </div>
      )}

      {closetSubTab === 'furniture' && (
        <div className="clean-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <div>
              <div className="section-kicker">Furnish Your Sanctuary</div>
              <h2 className="section-heading">Furniture &amp; Toys in {homeRoomName}</h2>
            </div>
            <span className="star-coins-pill">
              <CoinValue amount={starCoins} size={15} />
            </span>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 12px' }}>
            Every room starts with your Pet Bed, Berry Bowl, and Wall Clock. Buy furniture and toys with Star Coins to place them permanently in 3D, or swap and store anything you own anytime!
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {FURNITURE_SLOTS.map((slot) => {
              const allSlotItems = MASTER_COLLECTION.filter((it) => it.roomSlotId === slot.slotId);
              const ownedForSlot = allSlotItems.filter((it) =>
                inventory.items.some((inv: any) => inv.item_definition_id === it.id && Number(inv.quantity) > 0),
              );
              const unownedShopOptions = allSlotItems
                .filter((it) => !ownedForSlot.some((o) => o.id === it.id))
                .map((it) => ({
                  item: it,
                  shop: shopItems.find((s: any) => s.itemDefinitionId === it.id),
                }))
                .filter((x) => Boolean(x.shop));

              const placedItemId = placements.find((p: any) => p.room_id === slot.slotId)?.item_definition_id ?? null;
              const isDefaultSlot = Boolean(slot.hasDefault);

              return (
                <div key={slot.slotId} style={{ padding: '10px 12px', borderRadius: 16, background: 'var(--mist)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 900 }}>
                      {slot.emoji} {slot.label}
                    </div>
                    {isDefaultSlot ? (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#DCF6E4',
                          color: '#157347',
                        }}
                      >
                        Default Included ✓
                      </span>
                    ) : placedItemId ? (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#DCF6E4',
                          color: '#157347',
                        }}
                      >
                        In Room ✓
                      </span>
                    ) : ownedForSlot.length > 0 ? (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#FFF4DC',
                          color: '#7D4A0A',
                        }}
                      >
                        Owned (Stored)
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#FFFFFF',
                          color: 'var(--muted)',
                        }}
                      >
                        Not Owned Yet
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {isDefaultSlot && (
                      <button
                        type="button"
                        disabled={busy || !placedItemId}
                        className={!placedItemId ? 'btn-black' : 'btn-mist'}
                        style={{ padding: '6px 10px', fontSize: 11.5, background: !placedItemId ? undefined : '#fff' }}
                        onClick={() => onSwapFurnitureSlot(slot.slotId, 'base', slot.baseLabel)}
                      >
                        {slot.baseLabel} {!placedItemId ? '✓' : ''}
                      </button>
                    )}

                    {ownedForSlot.map((opt) => {
                      const active = placedItemId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={busy}
                          className={active ? 'btn-black' : 'btn-mist'}
                          style={{ padding: '6px 10px', fontSize: 11.5, background: active ? undefined : '#fff' }}
                          onClick={() => onSwapFurnitureSlot(slot.slotId, opt.id, opt.name)}
                        >
                          {opt.emoji} {opt.name} {active ? '✓' : '· Place'}
                        </button>
                      );
                    })}

                    {!isDefaultSlot && placedItemId && (
                      <button
                        type="button"
                        disabled={busy}
                        className="btn-mist"
                        style={{ padding: '6px 10px', fontSize: 11.5, background: '#fff', color: 'var(--muted)' }}
                        onClick={() => onSwapFurnitureSlot(slot.slotId, 'none', slot.label)}
                      >
                        Store Away
                      </button>
                    )}

                    {unownedShopOptions.map(({ item, shop }) => {
                      const canAfford = starCoins >= shop.priceCoins;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busy || !canAfford}
                          className={canAfford ? 'btn-black' : 'btn-mist'}
                          style={{
                            padding: '6px 10px',
                            fontSize: 11.5,
                            background: canAfford ? undefined : '#fff',
                            opacity: canAfford ? 1 : 0.72,
                          }}
                          onClick={() => onBuyShopItem(item.id)}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <span>Buy {item.name} ·</span>
                            <CoinValue amount={shop.priceCoins} size={13} />
                          </span>
                        </button>
                      );
                    })}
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
              <span className="star-coins-pill">
                <CoinValue amount={starCoins} size={15} />
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {(
                [
                  ['All', 'All'],
                  ['Owned', `✓ Owned (${ownedShopCount})`],
                  ['Furniture', 'Furniture'],
                  ['Treat', 'Treats'],
                  ['Toy', 'Toys'],
                ] as const
              ).map(([tag, label]) => (
                <button
                  key={tag}
                  type="button"
                  className={shopFilter === tag ? 'btn-black' : 'btn-mist'}
                  style={{ padding: '5px 11px', fontSize: 11.5, minHeight: 32 }}
                  onClick={() => setShopFilter(tag)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="shop-grid">
              {filteredShopItems.map((entry: any) => {
                const def = entry.definition;
                const alreadyOwned = entry.tag !== 'Treat' && ownedNonConsumableIds.has(entry.itemDefinitionId);
                const canAfford = starCoins >= Number(entry.priceCoins);
                return (
                  <div key={entry.itemDefinitionId} className="shop-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <img
                        src={getItemThumbnailUrl(entry.itemDefinitionId)}
                        alt=""
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          objectFit: 'contain',
                          background: '#f5f6f8',
                          padding: 3,
                        }}
                      />
                      <span className="shop-tag">{alreadyOwned ? 'Owned ✓' : entry.tag}</span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{def?.name ?? entry.itemDefinitionId}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.35, flex: 1 }}>
                      {def?.description}
                    </div>
                    <button
                      type="button"
                      className={alreadyOwned ? 'btn-mist' : canAfford ? 'btn-black' : 'btn-mist'}
                      style={{
                        padding: '7px 10px',
                        fontSize: 12,
                        marginTop: 8,
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                      disabled={busy || alreadyOwned || !canAfford}
                      onClick={() => onBuyShopItem(entry.itemDefinitionId)}
                    >
                      {alreadyOwned ? (
                        'Owned ✓ (Manage in Room Furniture)'
                      ) : canAfford ? (
                        <>
                          <span>Buy ·</span>
                          <CoinValue amount={entry.priceCoins} size={13} />
                        </>
                      ) : (
                        <>
                          <span>Need</span>
                          <CoinValue amount={entry.priceCoins} size={13} />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
};
