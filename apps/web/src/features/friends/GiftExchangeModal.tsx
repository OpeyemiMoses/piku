import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { CoinIcon, CoinValue, GiftIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

export interface GiftableInventoryItem {
  instance_id: string;
  item_definition_id: string;
  quantity: number;
  equipped_slot?: string | null;
}

export interface GiftExchangeModalProps {
  targetCompanionId: string;
  targetCompanionName: string;
  starCoins: number;
  inventoryItems: GiftableInventoryItem[];
  catalogue: Record<string, { name?: string; category?: string }>;
  busy: boolean;
  onClose: () => void;
  onSendGift: (payload: {
    targetCompanionId: string;
    giftKind: 'coins' | 'item';
    coinsAmount?: number;
    itemDefinitionId?: string;
    note?: string;
  }) => void;
}

export const GiftExchangeModal: React.FC<GiftExchangeModalProps> = ({
  targetCompanionId,
  targetCompanionName,
  starCoins,
  inventoryItems,
  catalogue,
  busy,
  onClose,
  onSendGift,
}) => {
  const [giftKind, setGiftKind] = useState<'coins' | 'item'>('coins');
  const [coinsAmount, setCoinsAmount] = useState<number>(15);
  const giftableItems = inventoryItems.filter(
    (item) =>
      item.item_definition_id !== 'currency_star_coin' &&
      Number(item.quantity) > 0 &&
      !item.equipped_slot,
  );
  const [selectedItemId, setSelectedItemId] = useState<string>(
    giftableItems[0]?.item_definition_id ?? '',
  );
  const [note, setNote] = useState('');

  const canSendCoins = giftKind === 'coins' && starCoins >= coinsAmount;
  const canSendItem = giftKind === 'item' && Boolean(selectedItemId);

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 10030 }} onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div className="section-kicker">Friendly Gift Exchange</div>
            <h2 className="section-heading">Send a Gift to {targetCompanionName}</h2>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close gift modal">
            ✕
          </button>
        </div>

        <div className="seg-pills">
          <button
            type="button"
            className={`seg-pill ${giftKind === 'coins' ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => {
              pikuSfx.tap();
              setGiftKind('coins');
            }}
          >
            <CoinIcon size={15} />
            <span>Star Coins ({starCoins})</span>
          </button>
          <button
            type="button"
            className={`seg-pill ${giftKind === 'item' ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => {
              pikuSfx.tap();
              setGiftKind('item');
            }}
          >
            <GiftIcon size={15} />
            <span>Inventory Item ({giftableItems.length})</span>
          </button>
        </div>

        {giftKind === 'coins' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
              Share a handful of Star Coins to brighten {targetCompanionName}&apos;s day:
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[10, 15, 25].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={coinsAmount === amt ? 'btn-black' : 'btn-mist'}
                  style={{ flex: 1, padding: '9px 10px', fontSize: 13 }}
                  disabled={starCoins < amt}
                  onClick={() => {
                    pikuSfx.tap();
                    setCoinsAmount(amt);
                  }}
                >
                  <CoinValue amount={amt} size={14} />
                </button>
              ))}
            </div>
            {starCoins < 10 && (
              <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>
                Explore open worlds or play Arcade mini-games to earn Star Coins first!
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {giftableItems.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '12px 0' }}>
                No unequipped treats or treasures available to gift yet. Pick up treasures while exploring or grab a treat in the Star Coin Shop!
              </div>
            ) : (
              <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {giftableItems.map((it) => {
                  const def = catalogue[it.item_definition_id];
                  const label = def?.name ?? it.item_definition_id.replace(/^world_/, '').replace(/_/g, ' ');
                  const active = selectedItemId === it.item_definition_id;
                  return (
                    <button
                      key={it.instance_id}
                      type="button"
                      onClick={() => {
                        pikuSfx.tap();
                        setSelectedItemId(it.item_definition_id);
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 12px',
                        borderRadius: 12,
                        border: active ? '2px solid #111114' : '1px solid rgba(17,17,20,0.12)',
                        background: active ? '#111114' : '#f6f7f9',
                        color: active ? '#ffffff' : '#111114',
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                        <img
                          src={getItemThumbnailUrl(it.item_definition_id)}
                          alt=""
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            objectFit: 'contain',
                            background: '#ffffff',
                            padding: 2,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ textAlign: 'left' }}>
                          {label}
                          {it.item_definition_id === 'item_crafted_memory_charm' ? ' (Solidifies Friendship)' : ''}
                        </span>
                      </span>
                      <span style={{ opacity: 0.78, fontSize: 12, flexShrink: 0 }}>×{it.quantity}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <input
          className="piku-input"
          placeholder={`Optional short note for ${targetCompanionName}...`}
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn-mist" style={{ flex: 1 }} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-black"
            style={{ flex: 1.4 }}
            disabled={busy || !(canSendCoins || canSendItem)}
            onClick={() => {
              pikuSfx.sparkle();
              onSendGift({
                targetCompanionId,
                giftKind,
                coinsAmount: giftKind === 'coins' ? coinsAmount : undefined,
                itemDefinitionId: giftKind === 'item' ? selectedItemId : undefined,
                note: note.trim() || undefined,
              });
            }}
          >
            🎁 Send Gift
          </button>
        </div>
      </div>
    </div>,
    getModalPortalRoot(),
  );
};
