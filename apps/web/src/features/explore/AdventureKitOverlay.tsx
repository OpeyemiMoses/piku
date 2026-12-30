import React, { useEffect, useState } from 'react';
import {
  ADVENTURE_KIT_LOADOUTS,
  type AdventureKitLoadout,
  type AdventureKitToolSpec,
} from '../stage/models.constants.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';
import { CoinValue } from '../../shared/components/UiIcons.tsx';

export interface OutingBagItem {
  id: string;
  itemId: string;
  name: string;
  emoji: string;
  destId: string;
  coins?: number;
}

interface AdventureKitDockProps {
  loadout: AdventureKitLoadout;
  bagItems: OutingBagItem[];
  lastAddedItem: OutingBagItem | null;
  lanternActive: boolean;
  deployedCount: number;
  onUseTool: (tool: AdventureKitToolSpec) => void;
  onSwitchKit: (kitId: string) => void;
  onRequestUnpack: () => void;
}

export const AdventureKitDock: React.FC<AdventureKitDockProps> = ({
  loadout,
  bagItems,
  lastAddedItem,
  lanternActive,
  deployedCount,
  onUseTool,
  onSwitchKit,
  onRequestUnpack,
}) => {
  const [bagOpen, setBagOpen] = useState(false);
  const [kitPickerOpen, setKitPickerOpen] = useState(false);
  const [bagPulse, setBagPulse] = useState(false);

  useEffect(() => {
    if (!lastAddedItem) return;
    setBagPulse(true);
    const t = window.setTimeout(() => setBagPulse(false), 950);
    return () => window.clearTimeout(t);
  }, [lastAddedItem?.id]);

  return (
    <div className="adventure-kit-dock-wrap" onPointerDown={(e) => e.stopPropagation()}>
      {/* Popover: Peek inside the on-screen Bag / Basket */}
      {bagOpen && (
        <div className="kit-bag-popover">
          <div className="kit-bag-popover-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <img src={loadout.container.iconUrl} alt={loadout.container.name} className="kit-bag-mini-hdr" />
              <div>
                <div style={{ fontSize: 13, fontWeight: 900, color: '#111114' }}>{loadout.container.name}</div>
                <div style={{ fontSize: 11, color: '#6b6f7b', fontWeight: 700 }}>
                  {bagItems.length === 0
                    ? 'Walk over items or dig to fill your bag!'
                    : `${bagItems.length} treasure${bagItems.length === 1 ? '' : 's'} tucked inside`}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="kit-pop-close"
              onClick={() => setBagOpen(false)}
              aria-label="Close bag"
            >
              ✕
            </button>
          </div>

          {bagItems.length > 0 ? (
            <>
              <div className="kit-bag-items-grid">
                {bagItems.map((it) => (
                  <div key={it.id} className="kit-bag-item-chip" title={it.name}>
                    <img src={`/item-icons/${it.itemId}.png`} alt={it.name} className="kit-bag-item-img" />
                    <span className="kit-bag-item-name">{it.name}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="kit-empty-btn"
                onClick={() => {
                  setBagOpen(false);
                  onRequestUnpack();
                }}
              >
                ✨ Empty {loadout.container.shortLabel} into Inventory ({bagItems.length})
              </button>
            </>
          ) : (
            <div className="kit-bag-empty-note">
              Pick up glittering 3D discoveries in this world and watch them fill your {loadout.container.shortLabel.toLowerCase()}!
            </div>
          )}
        </div>
      )}

      {/* Popover: Quick switch between all 4 Adventure Kits */}
      {kitPickerOpen && (
        <div className="kit-switcher-popover">
          <div style={{ fontSize: 11, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6b6f7b', marginBottom: 6 }}>
            Equipped Adventure Kit
          </div>
          <div className="kit-switcher-list">
            {ADVENTURE_KIT_LOADOUTS.map((k) => {
              const active = k.kitId === loadout.kitId;
              return (
                <button
                  key={k.kitId}
                  type="button"
                  className={`kit-switcher-row ${active ? 'active' : ''}`}
                  onClick={() => {
                    pikuSfx.tap();
                    onSwitchKit(k.kitId);
                    setKitPickerOpen(false);
                  }}
                >
                  <img src={k.container.iconUrl} alt={k.name} className="kit-switcher-icon" />
                  <div style={{ textAlign: 'left', flex: 1 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 900 }}>{k.name}</div>
                    <div style={{ fontSize: 10.5, opacity: 0.78 }}>
                      {k.tools.map((t) => t.shortLabel).join(' · ')}
                    </div>
                  </div>
                  {active && <span style={{ fontSize: 12, fontWeight: 900 }}>✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Tactile On-Screen Kit Dock */}
      <div className="adventure-kit-dock" style={{ borderColor: loadout.accentBorder }}>
        {/* On-Screen Bag / Basket Slot */}
        <button
          type="button"
          className={`kit-bag-slot ${bagPulse ? 'is-pulsing' : ''} ${bagOpen ? 'is-open' : ''}`}
          style={{ background: loadout.accentBg }}
          onClick={() => {
            pikuSfx.tap();
            setKitPickerOpen(false);
            setBagOpen((o) => !o);
          }}
          title={`${loadout.container.name} (${bagItems.length} collected)`}
        >
          {/* Floating mini preview bubbles of treasures tucked inside the bag! */}
          {bagItems.length > 0 && (
            <div className="kit-bag-peek-strip" aria-hidden="true">
              {bagItems.slice(-3).map((it, idx) => (
                <img
                  key={it.id}
                  src={`/item-icons/${it.itemId}.png`}
                  alt=""
                  className="kit-bag-peek-thumb"
                  style={{ animationDelay: `${idx * 70}ms` }}
                />
              ))}
            </div>
          )}

          {/* Fly-in item animation badge when something new is tucked in! */}
          {bagPulse && lastAddedItem && (
            <span className="kit-fly-in-badge" aria-hidden="true">
              <img src={`/item-icons/${lastAddedItem.itemId}.png`} alt="" />
            </span>
          )}

          <img src={loadout.container.iconUrl} alt={loadout.container.name} className="kit-slot-img bag-img" />
          <span className="kit-slot-label">{loadout.container.shortLabel}</span>
          <span className={`kit-bag-count ${bagItems.length > 0 ? 'has-items' : ''}`}>
            {bagItems.length}
          </span>
        </button>

        <div className="kit-dock-divider" aria-hidden="true" />

        {/* 3 Usable Hand-Painted 3D Kit Tools */}
        {loadout.tools.map((tool) => {
          const isLit = tool.actionType === 'lantern' && lanternActive;
          const isDeploy = tool.actionType === 'deploy_prop';
          return (
            <button
              key={tool.id}
              type="button"
              className={`kit-tool-slot ${isLit ? 'is-lit' : ''}`}
              onClick={() => {
                setBagOpen(false);
                setKitPickerOpen(false);
                onUseTool(tool);
              }}
              title={`${tool.name}: ${tool.description}`}
            >
              <img src={tool.iconUrl} alt={tool.name} className="kit-slot-img" />
              <span className="kit-slot-label">{tool.shortLabel}</span>
              {isLit && <span className="kit-tool-dot on" />}
              {isDeploy && deployedCount > 0 && <span className="kit-tool-mini-badge">3D</span>}
            </button>
          );
        })}

        {/* Compact Switch Kit Button */}
        <button
          type="button"
          className={`kit-switch-btn ${kitPickerOpen ? 'active' : ''}`}
          onClick={() => {
            pikuSfx.tap();
            setBagOpen(false);
            setKitPickerOpen((o) => !o);
          }}
          title="Switch Adventure Kit"
        >
          ⇄
        </button>
      </div>
    </div>
  );
};

/* =========================================================================
   ANIMATED BAG-EMPTYING CELEBRATION MODAL (After Adventure -> Into Inventory)
   ========================================================================= */
interface AdventureUnpackModalProps {
  loadout: AdventureKitLoadout;
  companionName: string;
  items: OutingBagItem[];
  onDone: () => void;
}

export const AdventureUnpackModal: React.FC<AdventureUnpackModalProps> = ({
  loadout,
  companionName,
  items,
  onDone,
}) => {
  const [revealedCount, setRevealedCount] = useState(0);
  const [phase, setPhase] = useState<'tipping' | 'pouring' | 'complete'>('tipping');

  useEffect(() => {
    pikuSfx.bagLeather();
    const t0 = window.setTimeout(() => {
      setPhase('pouring');
    }, 360);
    return () => window.clearTimeout(t0);
  }, []);

  useEffect(() => {
    if (phase !== 'pouring') return;
    if (revealedCount >= items.length) {
      const doneT = window.setTimeout(() => {
        setPhase('complete');
        pikuSfx.coinsBag();
      }, 320);
      return () => window.clearTimeout(doneT);
    }
    const stepT = window.setTimeout(() => {
      setRevealedCount((c) => c + 1);
      pikuSfx.sparkle();
    }, 220);
    return () => window.clearTimeout(stepT);
  }, [phase, revealedCount, items.length]);

  const totalCoins = items.reduce((sum, it) => sum + (it.coins ?? 10), 0);

  return (
    <div className="modal-backdrop" onClick={() => phase === 'complete' && onDone()}>
      <div className="modal-card unpack-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="unpack-hero">
          <div className={`unpack-bag-stage ${phase}`}>
            <img
              src={loadout.container.iconUrl}
              alt={loadout.container.name}
              className="unpack-bag-art"
            />
            {phase === 'pouring' && <span className="unpack-sparkle s1">✦</span>}
            {phase === 'pouring' && <span className="unpack-sparkle s2">★</span>}
            {phase === 'complete' && <span className="unpack-sparkle s3">✨</span>}
          </div>
          <div className="section-kicker" style={{ marginTop: 6 }}>
            {phase === 'complete' ? 'All Stored Safely!' : `Emptying ${loadout.container.name}...`}
          </div>
          <h2 className="section-heading" style={{ fontSize: 21, marginTop: 2 }}>
            {phase === 'complete'
              ? `${companionName}'s Adventure Haul!`
              : 'Unpacking Treasures into Inventory'}
          </h2>
        </div>

        <div className="unpack-spilled-grid">
          {items.slice(0, revealedCount).map((it, i) => (
            <div
              key={it.id}
              className="unpack-item-card"
              style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
            >
              <img src={`/item-icons/${it.itemId}.png`} alt={it.name} className="unpack-item-img" />
              <div className="unpack-item-name">{it.name}</div>
              <div className="unpack-item-coins">
                <CoinValue amount={`+${it.coins ?? 10}`} size={12} />
              </div>
            </div>
          ))}
        </div>

        <div className="unpack-footer">
          <div className="unpack-summary-bar">
            <span>{revealedCount}/{items.length} Saved to Inventory</span>
            <CoinValue amount={`+${totalCoins} Star Coins`} size={14} />
          </div>
          <button
            type="button"
            className="btn-black"
            style={{ width: '100%' }}
            onClick={onDone}
          >
            {phase === 'complete' ? '🏡 Done & View Inventory' : 'Skip Animation →'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   FIELD CAMERA POSTCARD SNAPSHOT MODAL
   ========================================================================= */
interface PhotoPostcardModalProps {
  dataUrl: string;
  companionName: string;
  destinationLabel: string;
  onClose: () => void;
}

export const PhotoPostcardModal: React.FC<PhotoPostcardModalProps> = ({
  dataUrl,
  companionName,
  destinationLabel,
  onClose,
}) => {
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `piku-${companionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${destinationLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card postcard-modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div className="section-kicker">Retro Field Camera</div>
            <h2 className="section-heading">Adventure Postcard</h2>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close postcard">
            ✕
          </button>
        </div>
        <div className="postcard-frame">
          <img src={dataUrl} alt={`${companionName} at ${destinationLabel}`} className="postcard-img" />
          <div className="postcard-caption">
            <span>✦ {companionName} at {destinationLabel}</span>
            <span>PIKU Field Snap</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" className="btn-black" style={{ flex: 1 }} onClick={handleDownload}>
            ⬇ Save Postcard PNG
          </button>
          <button type="button" className="btn-mist" onClick={onClose}>
            Keep Exploring
          </button>
        </div>
      </div>
    </div>
  );
};
