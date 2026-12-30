import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { CoinValue, SwapIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

export interface TradeOfferModalProps {
  target: { companionId: string; companionName: string };
  starCoins: number;
  inventoryItems: any[];
  inventoryCatalogue: Record<string, any>;
  busy: boolean;
  onClose: () => void;
  onSubmitTrade: (payload: {
    targetCompanionId: string;
    offerItemDefId: string | null;
    offerCoins: number;
    requestItemDefId: string;
    note?: string;
  }) => void;
}

const REQUESTABLE_ITEMS = [
  { id: 'world_diamond', label: 'Brilliant Diamond' },
  { id: 'world_compass', label: 'Brass Explorer Compass' },
  { id: 'world_seashell', label: 'Pearl Seashell' },
  { id: 'world_apple', label: 'Crisp Red Apple' },
  { id: 'world_croissant', label: 'Golden Croissant' },
  { id: 'world_potion', label: 'Starlight Elixir Bottle' },
  { id: 'item_amethyst_geode', label: 'Amethyst Cave Geode' },
  { id: 'item_sky_rune_shard', label: 'Sky Rune Shard' },
  { id: 'item_star_chart', label: 'Celestial Star Chart' },
  { id: 'item_crafted_memory_charm', label: 'Woven Friendship Charm' },
];

export const TradeOfferModal: React.FC<TradeOfferModalProps> = ({
  target,
  starCoins,
  inventoryItems,
  inventoryCatalogue,
  busy,
  onClose,
  onSubmitTrade,
}) => {
  const tradeableOwned = inventoryItems.filter(
    (it) =>
      Number(it.quantity) > 0 &&
      !it.equipped_slot &&
      it.item_definition_id !== 'currency_star_coin',
  );

  const [offerItemDefId, setOfferItemDefId] = useState<string>(tradeableOwned[0]?.item_definition_id ?? '');
  const [offerCoins, setOfferCoins] = useState<number>(tradeableOwned.length > 0 ? 0 : Math.min(15, starCoins));
  const [requestItemDefId, setRequestItemDefId] = useState<string>(REQUESTABLE_ITEMS[0].id);
  const [note, setNote] = useState('');

  const canSubmit = !busy && (Boolean(offerItemDefId) || (offerCoins > 0 && offerCoins <= starCoins));

  const modalContent = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10025,
        background: 'rgba(17, 20, 24, 0.5)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440, width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div className="section-kicker">Consented Friend Trade</div>
            <h2 className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <SwapIcon size={18} />
              <span>Trade with {target.companionName}</span>
            </h2>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div className="section-kicker" style={{ marginBottom: 4 }}>Offer an Item (Optional)</div>
            <ModalSelect
              kicker="Your Offer"
              title="Choose an Item to Offer"
              value={offerItemDefId}
              onChange={setOfferItemDefId}
              options={[
                { value: '', label: 'No item (Coins only)', subtitle: 'Trade Star Coins without an item', imageUrl: '/item-icons/gold_coin.png' },
                ...tradeableOwned.map((it) => ({
                  value: it.item_definition_id,
                  label: inventoryCatalogue[it.item_definition_id]?.name ?? it.item_definition_id,
                  imageUrl: getItemThumbnailUrl(it.item_definition_id),
                  badge: `×${it.quantity}`,
                })),
              ]}
            />
          </div>

          <div>
            <div className="section-kicker" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Offer Star Coins (You have</span>
              <CoinValue amount={starCoins} size={13} />
              <span>)</span>
            </div>
            <input
              type="number"
              className="piku-input"
              min={0}
              max={Math.min(200, starCoins)}
              value={offerCoins}
              onChange={(e) => setOfferCoins(Math.max(0, Math.min(200, Number(e.target.value) || 0)))}
            />
          </div>

          <div>
            <div className="section-kicker" style={{ marginBottom: 4 }}>Request from {target.companionName}</div>
            <ModalSelect
              kicker="Requested Keepsake"
              title={`Request from ${target.companionName}`}
              value={requestItemDefId}
              onChange={setRequestItemDefId}
              options={REQUESTABLE_ITEMS.map((req) => ({
                value: req.id,
                label: req.label,
                imageUrl: getItemThumbnailUrl(req.id),
              }))}
            />
          </div>

          <input
            className="piku-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional cozy note..."
            maxLength={140}
          />

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn-mist" style={{ flex: 1 }} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-black"
              style={{ flex: 1 }}
              disabled={!canSubmit}
              onClick={() =>
                onSubmitTrade({
                  targetCompanionId: target.companionId,
                  offerItemDefId: offerItemDefId || null,
                  offerCoins,
                  requestItemDefId,
                  note: note.trim() || undefined,
                })
              }
            >
              Send Trade Offer
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
