import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { CoinValue, SwapIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';

export interface TradeTargetOption {
  companionId: string;
  companionName: string;
  ownerName?: string;
  petHandle?: string;
  isOnline?: boolean;
}

export interface TradeOfferModalProps {
  target: { companionId: string; companionName: string } | null;
  availableTargets?: TradeTargetOption[];
  initialNote?: string;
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
  }) => void | Promise<unknown>;
}

const FALLBACK_REQUESTABLE_ITEMS = [
  { id: 'world_diamond', label: 'Brilliant Diamond', category: 'treasure' },
  { id: 'world_compass', label: 'Brass Explorer Compass', category: 'treasure' },
  { id: 'world_seashell', label: 'Pearl Seashell', category: 'treasure' },
  { id: 'world_apple', label: 'Crisp Red Apple', category: 'food' },
  { id: 'world_croissant', label: 'Golden Croissant', category: 'food' },
  { id: 'world_potion', label: 'Starlight Elixir Bottle', category: 'treasure' },
  { id: 'item_amethyst_geode', label: 'Amethyst Cave Geode', category: 'treasure' },
  { id: 'item_sky_rune_shard', label: 'Sky Rune Shard', category: 'treasure' },
  { id: 'item_star_chart', label: 'Celestial Star Chart', category: 'treasure' },
  { id: 'item_crafted_memory_charm', label: 'Woven Friendship Charm', category: 'treasure' },
];

const CATEGORY_LABELS: Record<string, string> = {
  treasure: 'Treasure / Keepsake',
  food: 'Treat & Food',
  furniture: 'Room Furniture',
  toy: 'Play Toy',
  kit: 'Style & Outfit',
};

export const TradeOfferModal: React.FC<TradeOfferModalProps> = ({
  target,
  availableTargets = [],
  initialNote = '',
  starCoins,
  inventoryItems,
  inventoryCatalogue,
  busy,
  onClose,
  onSubmitTrade,
}) => {
  const tradeableOwned = useMemo(
    () =>
      inventoryItems.filter(
        (it) =>
          Number(it.quantity) > 0 &&
          !it.equipped_slot &&
          it.item_definition_id !== 'currency_star_coin',
      ),
    [inventoryItems],
  );

  const requestableOptions = useMemo(() => {
    const entries = Object.entries(inventoryCatalogue || {}).filter(
      ([id, def]) =>
        id !== 'currency_star_coin' &&
        def &&
        typeof def === 'object' &&
        Boolean(def.name),
    );
    if (entries.length === 0) {
      return FALLBACK_REQUESTABLE_ITEMS.map((item) => ({
        value: item.id,
        label: item.label,
        subtitle: CATEGORY_LABELS[item.category] ?? 'Collectible',
        imageUrl: getItemThumbnailUrl(item.id),
      }));
    }
    const categoryOrder: Record<string, number> = {
      treasure: 0,
      furniture: 1,
      toy: 2,
      food: 3,
      kit: 4,
    };
    return entries
      .sort(([, a], [, b]) => {
        const orderA = categoryOrder[String(a.category ?? '')] ?? 9;
        const orderB = categoryOrder[String(b.category ?? '')] ?? 9;
        if (orderA !== orderB) return orderA - orderB;
        return String(a.name ?? '').localeCompare(String(b.name ?? ''));
      })
      .map(([id, def]) => ({
        value: id,
        label: String(def.name),
        subtitle: CATEGORY_LABELS[String(def.category ?? '')] ?? 'Collectible',
        badge: def.rarity ? String(def.rarity) : undefined,
        imageUrl: getItemThumbnailUrl(id),
      }));
  }, [inventoryCatalogue]);

  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    target?.companionId ?? availableTargets[0]?.companionId ?? '',
  );
  const [offerItemDefId, setOfferItemDefId] = useState<string>(tradeableOwned[0]?.item_definition_id ?? '');
  const [offerCoins, setOfferCoins] = useState<number>(tradeableOwned.length > 0 ? 0 : Math.min(15, starCoins));
  const [requestItemDefId, setRequestItemDefId] = useState<string>(
    requestableOptions[0]?.value ?? FALLBACK_REQUESTABLE_ITEMS[0].id,
  );
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const resolvedTarget = useMemo(() => {
    if (target) return target;
    const found = availableTargets.find((t) => t.companionId === selectedTargetId);
    return found ? { companionId: found.companionId, companionName: found.companionName } : null;
  }, [target, availableTargets, selectedTargetId]);

  const canSubmit =
    !busy &&
    Boolean(resolvedTarget?.companionId) &&
    Boolean(requestItemDefId) &&
    (Boolean(offerItemDefId) || (offerCoins > 0 && offerCoins <= starCoins));

  const modalContent = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(17, 20, 24, 0.56)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 450, width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div className="section-kicker">Consented Player Trade</div>
            <h2 className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: 7, margin: 0 }}>
              <SwapIcon size={18} />
              <span>{resolvedTarget ? `Trade with ${resolvedTarget.companionName}` : 'Propose a Trade'}</span>
            </h2>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!target && (
            <div>
              <div className="section-kicker" style={{ marginBottom: 4 }}>Trade Partner</div>
              <ModalSelect
                kicker="Choose Player"
                title="Who do you want to trade with?"
                placeholder="Select a player..."
                value={selectedTargetId}
                onChange={setSelectedTargetId}
                options={availableTargets.map((t) => ({
                  value: t.companionId,
                  label: t.ownerName ? `${t.ownerName} (${t.companionName})` : t.companionName,
                  subtitle: t.petHandle && t.petHandle !== t.companionName ? t.petHandle : 'Real player',
                  badge: t.isOnline ? 'Online' : undefined,
                }))}
              />
            </div>
          )}

          <div>
            <div className="section-kicker" style={{ marginBottom: 4 }}>Offer an Item (Optional)</div>
            <ModalSelect
              kicker="Your Offer"
              title="Choose an Item to Offer"
              value={offerItemDefId}
              onChange={setOfferItemDefId}
              options={[
                {
                  value: '',
                  label: 'No item (Coins only)',
                  subtitle: 'Trade Star Coins without an item',
                  imageUrl: '/item-icons/gold_coin.png',
                },
                ...tradeableOwned.map((it) => ({
                  value: it.item_definition_id,
                  label: inventoryCatalogue[it.item_definition_id]?.name ?? it.item_definition_id,
                  subtitle: CATEGORY_LABELS[String(inventoryCatalogue[it.item_definition_id]?.category ?? '')] ?? 'Owned item',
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
            <div className="section-kicker" style={{ marginBottom: 4 }}>
              Request from {resolvedTarget?.companionName ?? 'Partner'}
            </div>
            <ModalSelect
              kicker="Requested Item"
              title={`Request from ${resolvedTarget?.companionName ?? 'Partner'}`}
              value={requestItemDefId}
              onChange={setRequestItemDefId}
              options={requestableOptions}
            />
          </div>

          <input
            className="piku-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional trade note..."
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
              onClick={() => {
                if (!resolvedTarget) return;
                void onSubmitTrade({
                  targetCompanionId: resolvedTarget.companionId,
                  offerItemDefId: offerItemDefId || null,
                  offerCoins,
                  requestItemDefId,
                  note: note.trim() || undefined,
                });
              }}
            >
              Send Trade Offer
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, getModalPortalRoot()) : modalContent;
};
