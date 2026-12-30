import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { MASTER_COLLECTION, ThreeItemInspectorCanvas } from '../../components/CollectionEncyclopedia.tsx';

export interface BazaarListingItem {
  id: string;
  sellerCompanionId: string;
  sellerCompanionName: string;
  sellerPetHandle: string;
  sellerOwnerName: string;
  itemDefinitionId: string;
  itemName: string;
  category: string;
  rarity: string;
  quantity: number;
  priceCoins: number;
  retailPriceCoins: number | null;
  discountPct: number | null;
  note: string | null;
  isOwnListing: boolean;
  createdAt: string;
}

export interface BazaarListableItem {
  itemDefinitionId: string;
  name: string;
  category: string;
  rarity: string;
  availableQty: number;
  minPrice: number;
  maxPrice: number;
  suggestedPrice: number;
  retailPrice: number | null;
}

export interface BazaarDataView {
  listings: BazaarListingItem[];
  listableItems: BazaarListableItem[];
  starCoins: number;
}

interface PlayerBazaarPanelProps {
  bazaar: BazaarDataView;
  busy: boolean;
  onCreateListing: (payload: { itemDefinitionId: string; priceCoins: number; note?: string }) => Promise<void>;
  onBuyListing: (listingId: string) => Promise<void>;
  onCancelListing: (listingId: string) => Promise<void>;
}

function resolveModelUrlForItem(itemDefId: string): string {
  const match = MASTER_COLLECTION.find((m) => m.id === itemDefId || m.inventoryIds.includes(itemDefId));
  return match?.modelUrl ?? '/models/PIKU_ITEM_GIFT_BOX_V01.glb';
}

export const PlayerBazaarPanel: React.FC<PlayerBazaarPanelProps> = ({
  bazaar,
  busy,
  onCreateListing,
  onBuyListing,
  onCancelListing,
}) => {
  const [filter, setFilter] = useState<'all' | 'furniture' | 'collectible' | 'consumable'>('all');
  const [selectedSellId, setSelectedSellId] = useState<string>(bazaar.listableItems[0]?.itemDefinitionId ?? '');
  const selectedSellItem =
    bazaar.listableItems.find((i) => i.itemDefinitionId === selectedSellId) ?? bazaar.listableItems[0] ?? null;
  const [priceDraft, setPriceDraft] = useState<number>(selectedSellItem?.suggestedPrice ?? 15);
  const [noteDraft, setNoteDraft] = useState('');
  const [previewListing, setPreviewListing] = useState<BazaarListingItem | null>(null);

  const visibleListings = bazaar.listings.filter((l) => {
    if (filter === 'all') return true;
    if (filter === 'furniture') return l.category === 'furniture' || l.category === 'toy' || l.category === 'decoration';
    return l.category === filter;
  });

  const handleSelectSell = (nextId: string) => {
    setSelectedSellId(nextId);
    const found = bazaar.listableItems.find((i) => i.itemDefinitionId === nextId);
    if (found) setPriceDraft(found.suggestedPrice);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Browse Bargain Listings From Real Owners */}
      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div>
            <div className="section-kicker">Player-to-Player Marketplace</div>
            <h2 className="section-heading">🏪 Village Player Bazaar</h2>
          </div>
          <span className="star-coins-pill">🪙 {bazaar.starCoins}</span>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 10px' }}>
          Buy second-hand furniture, extra treasures, and crafted goods from real pet owners at bargain prices, or list your own spare items for Star Coins!
        </p>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {(
            [
              ['all', 'All Listings'],
              ['furniture', '🛋️ Furniture & Toys'],
              ['collectible', '💎 Treasures'],
              ['consumable', '🍽️ Meals'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={filter === k ? 'btn-black' : 'btn-mist'}
              style={{ padding: '5px 11px', fontSize: 11.5 }}
              onClick={() => setFilter(k)}
            >
              {label}
            </button>
          ))}
        </div>

        {visibleListings.length === 0 ? (
          <div style={{ padding: '16px 12px', borderRadius: 14, background: 'var(--mist)', fontSize: 12.5, color: 'var(--muted)', textAlign: 'center' }}>
            No listings in this category yet. List one of your spare treasures or stored furniture pieces below!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: 10 }}>
            {visibleListings.map((l) => {
              const canAfford = bazaar.starCoins >= l.priceCoins;
              return (
                <div
                  key={l.id}
                  style={{
                    padding: '12px',
                    borderRadius: 16,
                    background: 'var(--mist)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>
                      {l.rarity} · {l.category}
                    </span>
                    {l.discountPct && l.discountPct > 0 ? (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: '#DCF6E4',
                          color: '#157347',
                        }}
                      >
                        Save {l.discountPct}%
                      </span>
                    ) : null}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 900 }}>
                    {l.itemName} {l.quantity > 1 ? `×${l.quantity}` : ''}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    Seller: <b>{l.sellerPetHandle}</b> ({l.sellerOwnerName})
                  </div>
                  {l.note && (
                    <div style={{ fontSize: 11.5, fontStyle: 'italic', color: '#334155' }}>"{l.note}"</div>
                  )}
                  <div style={{ fontSize: 12.5, fontWeight: 900, marginTop: 2 }}>
                    🪙 {l.priceCoins}{' '}
                    {l.retailPriceCoins ? (
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textDecoration: 'line-through' }}>
                        Shop {l.retailPriceCoins}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn-mist"
                      style={{ padding: '6px 9px', fontSize: 11.5, background: '#fff' }}
                      onClick={() => setPreviewListing(l)}
                    >
                      🔍 3D
                    </button>
                    {l.isOwnListing ? (
                      <button
                        type="button"
                        disabled={busy}
                        className="btn-mist"
                        style={{ flex: 1, padding: '6px 10px', fontSize: 11.5, background: '#fff', color: '#B91C1C' }}
                        onClick={() => void onCancelListing(l.id)}
                      >
                        Cancel Listing
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || !canAfford}
                        className={canAfford ? 'btn-black' : 'btn-mist'}
                        style={{ flex: 1, padding: '6px 10px', fontSize: 11.5 }}
                        onClick={() => void onBuyListing(l.id)}
                      >
                        {canAfford ? `Buy · ${l.priceCoins} 🪙` : `Need ${l.priceCoins} 🪙`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sell Your Excess Inventory / Stored Furniture at Custom Bargain Price */}
      <div className="clean-card">
        <div className="section-kicker">List Excess Items For Other Owners</div>
        <h3 className="section-heading" style={{ marginBottom: 8 }}>
          🏷️ Sell Spare Inventory or Furniture
        </h3>
        {bazaar.listableItems.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            No spare items available to list right now. To sell furniture you outgrew, click <b>Store Away</b> in Room Furniture first!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)' }}>Choose item to list</label>
              <select
                className="piku-input"
                value={selectedSellItem?.itemDefinitionId ?? ''}
                onChange={(e) => handleSelectSell(e.target.value)}
                style={{ padding: '9px 12px', fontSize: 13 }}
              >
                {bazaar.listableItems.map((it) => (
                  <option key={it.itemDefinitionId} value={it.itemDefinitionId}>
                    {it.name} (×{it.availableQty} spare · {it.category}
                    {it.retailPrice ? ` · Shop ${it.retailPrice} 🪙` : ''})
                  </option>
                ))}
              </select>
            </div>

            {selectedSellItem && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
                      Your Bargain Price ({selectedSellItem.minPrice} - {selectedSellItem.maxPrice} 🪙
                      {selectedSellItem.retailPrice ? `, below Shop ${selectedSellItem.retailPrice} 🪙` : ''})
                    </label>
                    <input
                      type="number"
                      className="piku-input"
                      min={selectedSellItem.minPrice}
                      max={selectedSellItem.maxPrice}
                      value={priceDraft}
                      onChange={(e) => setPriceDraft(Number(e.target.value))}
                      style={{ width: 120, padding: '8px 12px', fontSize: 13.5, fontWeight: 800 }}
                    />
                  </div>
                  <div style={{ flex: 2, minWidth: 180 }}>
                    <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
                      Short Seller Note (optional)
                    </label>
                    <input
                      type="text"
                      className="piku-input"
                      maxLength={100}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="e.g. Barely used, great deal!"
                      style={{ width: '100%', boxSizing: 'border-box', padding: '8px 12px', fontSize: 13 }}
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !selectedSellItem ||
                      priceDraft < selectedSellItem.minPrice ||
                      priceDraft > selectedSellItem.maxPrice
                    }
                    className="btn-black"
                    style={{ padding: '9px 16px', fontSize: 13 }}
                    onClick={async () => {
                      await onCreateListing({
                        itemDefinitionId: selectedSellItem.itemDefinitionId,
                        priceCoins: priceDraft,
                        note: noteDraft.trim() || undefined,
                      });
                      setNoteDraft('');
                    }}
                  >
                    🏷️ List {selectedSellItem.name} for {priceDraft} 🪙
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* 3D Preview Modal Before Buying */}
      {previewListing &&
        createPortal(
          <div className="modal-backdrop" style={{ zIndex: 10050 }} onClick={() => setPreviewListing(null)}>
            <div className="fs-interactive-modal" style={{ width: 'min(440px, 94%)' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div className="section-kicker">Player Bazaar 3D Preview · {previewListing.sellerPetHandle}</div>
                  <h2 className="section-heading">{previewListing.itemName}</h2>
                </div>
                <button type="button" className="icon-circle" onClick={() => setPreviewListing(null)} aria-label="Close">
                  ✕
                </button>
              </div>
              <ThreeItemInspectorCanvas modelUrl={resolveModelUrlForItem(previewListing.itemDefinitionId)} />
              <div style={{ fontSize: 13, color: 'var(--ink)', margin: '12px 0' }}>
                Listed for <b>🪙 {previewListing.priceCoins}</b> by <b>{previewListing.sellerPetHandle}</b>
                {previewListing.retailPriceCoins ? ` (Shop price: ${previewListing.retailPriceCoins} 🪙)` : ''}.
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!previewListing.isOwnListing && (
                  <button
                    type="button"
                    className={bazaar.starCoins >= previewListing.priceCoins ? 'btn-black' : 'btn-mist'}
                    disabled={busy || bazaar.starCoins < previewListing.priceCoins}
                    style={{ flex: 1 }}
                    onClick={async () => {
                      const id = previewListing.id;
                      setPreviewListing(null);
                      await onBuyListing(id);
                    }}
                  >
                    {bazaar.starCoins >= previewListing.priceCoins
                      ? `Buy Now · ${previewListing.priceCoins} 🪙`
                      : `Need ${previewListing.priceCoins} 🪙`}
                  </button>
                )}
                <button type="button" className="btn-mist" onClick={() => setPreviewListing(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
