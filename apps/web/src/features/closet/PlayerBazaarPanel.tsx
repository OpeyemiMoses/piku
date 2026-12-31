import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { MASTER_COLLECTION, ThreeItemInspectorCanvas } from './CollectionEncyclopedia.tsx';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { CoinIcon, CoinValue, SearchIcon, StoreIcon, TagIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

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
  onCreateListing: (payload: {
    itemDefinitionId: string;
    quantity: number;
    priceCoins: number;
    note?: string;
  }) => Promise<void>;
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
  const [qtyDraft, setQtyDraft] = useState<number>(1);
  const [priceDraft, setPriceDraft] = useState<number>(selectedSellItem?.suggestedPrice ?? 15);
  const [noteDraft, setNoteDraft] = useState('');
  const [previewListing, setPreviewListing] = useState<BazaarListingItem | null>(null);

  const visibleListings = bazaar.listings.filter((l) => {
    if (filter === 'all') return true;
    if (filter === 'furniture') return l.category === 'furniture' || l.category === 'toy' || l.category === 'decoration';
    return l.category === filter;
  });

  const maxListQty = Math.max(1, selectedSellItem?.availableQty ?? 1);
  const safeQty = Math.max(1, Math.min(maxListQty, Math.floor(Number(qtyDraft) || 1)));
  const minAllowedPrice = selectedSellItem?.minPrice ?? 2;
  const maxAllowedPrice = (selectedSellItem?.maxPrice ?? 20) * safeQty;
  const totalRetailPrice = selectedSellItem?.retailPrice ? selectedSellItem.retailPrice * safeQty : null;

  const handleSelectSell = (nextId: string) => {
    setSelectedSellId(nextId);
    setQtyDraft(1);
    const found = bazaar.listableItems.find((i) => i.itemDefinitionId === nextId);
    if (found) setPriceDraft(found.suggestedPrice);
  };

  const handleChangeQty = (rawVal: number) => {
    const clamped = Math.max(1, Math.min(maxListQty, Math.floor(rawVal) || 1));
    setQtyDraft(clamped);
    if (selectedSellItem) {
      setPriceDraft(selectedSellItem.suggestedPrice * clamped);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Browse Bargain Listings From Real Owners */}
      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div>
            <div className="section-kicker">Player-to-Player Marketplace</div>
            <h2 className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <StoreIcon size={18} />
              <span>Village Player Bazaar</span>
            </h2>
          </div>
          <span className="star-coins-pill">
            <CoinValue amount={bazaar.starCoins} size={15} />
          </span>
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(210px, 100%), 1fr))', gap: 10 }}>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={getItemThumbnailUrl(l.itemDefinitionId)}
                      alt=""
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 11,
                        objectFit: 'contain',
                        background: '#ffffff',
                        border: '1px solid rgba(17,17,20,0.08)',
                        padding: 3,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 900 }}>
                        {l.itemName} {l.quantity > 1 ? `×${l.quantity}` : ''}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        Seller: <b>{l.sellerPetHandle}</b> ({l.sellerOwnerName})
                      </div>
                    </div>
                  </div>
                  {l.note && (
                    <div style={{ fontSize: 11.5, fontStyle: 'italic', color: '#334155' }}>"{l.note}"</div>
                  )}
                  <div style={{ fontSize: 12.5, fontWeight: 900, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CoinValue amount={l.priceCoins} size={14} />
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
                      style={{ padding: '6px 9px', fontSize: 11.5, background: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      onClick={() => setPreviewListing(l)}
                    >
                      <SearchIcon size={13} />
                      <span>3D</span>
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
                        style={{ flex: 1, padding: '6px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => void onBuyListing(l.id)}
                      >
                        <span>{canAfford ? 'Buy ·' : 'Need'}</span>
                        <CoinValue amount={l.priceCoins} size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sell Your Excess Inventory / Spare Duplicates at Custom Bargain Price */}
      <div className="clean-card">
        <div className="section-kicker">List Spare Duplicates For Other Owners</div>
        <h3 className="section-heading" style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 7 }}>
          <TagIcon size={16} />
          <span>Sell Spare Inventory</span>
        </h3>
        {bazaar.listableItems.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            No spare items available yet. Items only appear here once you own <b>more than 1 copy</b> so you always keep one for your own sanctuary.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)' }}>Choose spare item to list</label>
              <ModalSelect
                kicker="Player Bazaar"
                title="Choose Spare Item to List"
                value={selectedSellItem?.itemDefinitionId ?? ''}
                onChange={handleSelectSell}
                options={bazaar.listableItems.map((it) => ({
                  value: it.itemDefinitionId,
                  label: it.name,
                  imageUrl: getItemThumbnailUrl(it.itemDefinitionId),
                  subtitle: `${it.category}${it.retailPrice ? ` · Shop ${it.retailPrice} coins` : ''}`,
                  badge: `×${it.availableQty} spare`,
                }))}
              />
            </div>

            {selectedSellItem && (
              <>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ flex: '0 1 auto', minWidth: 0 }}>
                    <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
                      Quantity (1 - {maxListQty} spare)
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-mist"
                        disabled={safeQty <= 1}
                        style={{ padding: '7px 10px', fontSize: 13, fontWeight: 900 }}
                        onClick={() => handleChangeQty(safeQty - 1)}
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        className="piku-input"
                        min={1}
                        max={maxListQty}
                        value={qtyDraft}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) {
                            setQtyDraft(1);
                          } else {
                            handleChangeQty(v);
                          }
                        }}
                        style={{ width: 64, padding: '8px 8px', fontSize: 13.5, fontWeight: 800, textAlign: 'center' }}
                        aria-label="Quantity to list"
                      />
                      <button
                        type="button"
                        className="btn-mist"
                        disabled={safeQty >= maxListQty}
                        style={{ padding: '7px 10px', fontSize: 13, fontWeight: 900 }}
                        onClick={() => handleChangeQty(safeQty + 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                      {maxListQty > 1 && (
                        <button
                          type="button"
                          className="btn-mist"
                          style={{ padding: '7px 9px', fontSize: 11, fontWeight: 800 }}
                          onClick={() => handleChangeQty(maxListQty)}
                        >
                          Max
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{ flex: '1 1 155px', minWidth: 0 }}>
                    <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4, flexWrap: 'wrap' }}>
                      <span>Total Price ({minAllowedPrice} - {maxAllowedPrice}</span>
                      <CoinIcon size={12} />
                      <span>{totalRetailPrice ? `, below Shop ${totalRetailPrice})` : ')'}</span>
                    </label>
                    <input
                      type="number"
                      className="piku-input"
                      min={minAllowedPrice}
                      max={maxAllowedPrice}
                      value={priceDraft}
                      onChange={(e) => setPriceDraft(Number(e.target.value))}
                      style={{ width: '100%', maxWidth: 140, padding: '8px 12px', fontSize: 13.5, fontWeight: 800 }}
                    />
                  </div>
                  <div style={{ flex: '2 1 180px', minWidth: 0 }}>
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
                      safeQty < 1 ||
                      safeQty > maxListQty ||
                      priceDraft < minAllowedPrice ||
                      priceDraft > maxAllowedPrice
                    }
                    className="btn-black"
                    style={{ padding: '9px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={async () => {
                      await onCreateListing({
                        itemDefinitionId: selectedSellItem.itemDefinitionId,
                        quantity: safeQty,
                        priceCoins: priceDraft,
                        note: noteDraft.trim() || undefined,
                      });
                      setQtyDraft(1);
                      setNoteDraft('');
                    }}
                  >
                    <StoreIcon size={15} />
                    <span>
                      List {safeQty > 1 ? `${safeQty}× ` : ''}
                      {selectedSellItem.name} for
                    </span>
                    <CoinValue amount={priceDraft} size={14} />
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
              <div style={{ fontSize: 13, color: 'var(--ink)', margin: '12px 0', display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <span>Listed for</span>
                <b>
                  <CoinValue amount={previewListing.priceCoins} size={14} />
                </b>
                <span>by <b>{previewListing.sellerPetHandle}</b></span>
                {previewListing.retailPriceCoins ? <span>(Shop price: {previewListing.retailPriceCoins})</span> : null}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!previewListing.isOwnListing && (
                  <button
                    type="button"
                    className={bazaar.starCoins >= previewListing.priceCoins ? 'btn-black' : 'btn-mist'}
                    disabled={busy || bazaar.starCoins < previewListing.priceCoins}
                    style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    onClick={async () => {
                      const id = previewListing.id;
                      setPreviewListing(null);
                      await onBuyListing(id);
                    }}
                  >
                    <span>{bazaar.starCoins >= previewListing.priceCoins ? 'Buy Now ·' : 'Need'}</span>
                    <CoinValue amount={previewListing.priceCoins} size={14} />
                  </button>
                )}
                <button type="button" className="btn-mist" onClick={() => setPreviewListing(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          getModalPortalRoot(),
        )}
    </div>
  );
};
