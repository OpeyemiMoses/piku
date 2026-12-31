import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { MASTER_COLLECTION } from '../closet/CollectionEncyclopedia.tsx';
import { ThreeGiftUnwrapCanvas } from '../../shared/components/ThreeGiftUnwrapCanvas.tsx';

export interface ReceivedGiftDelivery {
  id: string;
  senderCompanionId: string;
  senderName: string;
  senderOwnerName: string;
  giftKind: 'coins' | 'item';
  itemDefinitionId: string | null;
  coinsAmount: number | null;
  giftLabel: string;
  note: string | null;
  isFriendshipMilestone: boolean;
  openedAt: string | null;
  createdAt: string;
}

interface GiftUnwrapModalProps {
  gift: ReceivedGiftDelivery;
  companionName: string;
  busy: boolean;
  onConfirmUnwrap: (giftId: string) => Promise<void>;
  onPlaceOnPedestal?: (itemDefinitionId: string) => void;
  onClose: () => void;
}

export const GiftUnwrapModal: React.FC<GiftUnwrapModalProps> = ({
  gift,
  companionName,
  busy,
  onConfirmUnwrap,
  onPlaceOnPedestal,
  onClose,
}) => {
  const [revealed, setRevealed] = useState(false);

  const matchedCol = gift.itemDefinitionId
    ? MASTER_COLLECTION.find(
        (m) => m.id === gift.itemDefinitionId || m.inventoryIds.includes(gift.itemDefinitionId!),
      )
    : null;
  const modelUrl =
    gift.giftKind === 'coins'
      ? '/models/PIKU_ITEM_GOLD_COIN_V01.glb'
      : matchedCol?.modelUrl ?? '/models/PIKU_ITEM_GIFT_BOX_V01.glb';

  const canDisplayOnPedestal =
    gift.giftKind === 'item' &&
    Boolean(gift.itemDefinitionId) &&
    (matchedCol?.category === 'treasure' || gift.itemDefinitionId === 'item_crafted_memory_charm');

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 10040 }} onClick={onClose}>
      <div
        className="fs-interactive-modal"
        style={{ width: 'min(480px, 94%)', display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div className="section-kicker">
              {gift.isFriendshipMilestone ? '💖 Friendship Solidified Gift!' : '🎁 Gift From a Friend'}
            </div>
            <h2 className="section-heading">
              {revealed ? `${gift.senderName} sent ${gift.giftLabel}!` : `A Wrapped Gift From ${gift.senderName}!`}
            </h2>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {revealed && gift.isFriendshipMilestone && (
          <div
            style={{
              padding: '10px 13px',
              borderRadius: 14,
              background: 'linear-gradient(135deg, #FFE8F1, #FFF4DC)',
              border: '1px solid #F6B9D0',
              fontSize: 12.5,
              fontWeight: 700,
              color: '#7A1D43',
            }}
          >
            💖 Handmade Friendship Milestone! {gift.senderName} and {companionName}&apos;s friendship grew even closer and was saved forever in both pets&apos; memories!
          </div>
        )}

        <ThreeGiftUnwrapCanvas
          rewardModelUrl={modelUrl}
          unwrapLabel={`Unwrap ${gift.senderName}'s Gift in 3D`}
          accentHex={gift.isFriendshipMilestone ? '#EC4899' : '#F59E0B'}
          onRevealed={() => setRevealed(true)}
        />

        <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.5 }}>
          From <b>{gift.senderName}</b> ({gift.senderOwnerName})
          {gift.note ? (
            <div
              style={{
                marginTop: 6,
                padding: '9px 12px',
                borderRadius: 12,
                background: 'var(--mist)',
                fontStyle: 'italic',
              }}
            >
              "{gift.note}"
            </div>
          ) : null}
          <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>
            {revealed
              ? `Unwrapped! Tucked safely into ${companionName}'s inventory. Drag above to inspect it in 360° 3D.`
              : `Tap the 3D Gift Box above to pop it open and reveal what ${gift.senderName} sent you!`}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            disabled={busy || !revealed}
            className={revealed ? 'btn-black' : 'btn-mist'}
            style={{ width: '100%' }}
            onClick={async () => {
              await onConfirmUnwrap(gift.id);
              onClose();
            }}
          >
            {revealed ? `✨ Keep & Thank ${gift.senderName}` : 'Unwrap Box Above First'}
          </button>
          {revealed && canDisplayOnPedestal && gift.itemDefinitionId && onPlaceOnPedestal && (
            <button
              type="button"
              disabled={busy}
              className="btn-mist"
              style={{ width: '100%' }}
              onClick={async () => {
                await onConfirmUnwrap(gift.id);
                onPlaceOnPedestal(gift.itemDefinitionId!);
                onClose();
              }}
            >
              🏛️ Display on Pedestal
            </button>
          )}
        </div>
      </div>
    </div>,
    getModalPortalRoot(),
  );
};
