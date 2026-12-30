import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PartnerPlaceSpec } from './partner-worlds.constants.ts';
import { stopCompanionSpeech } from '../../shared/lib/pet-voice.ts';
import { PartnerEmblemVaultTab } from './PartnerEmblemVault.tsx';
import { BoxPlayRoom } from './games/BoxPlayRoom.tsx';
import { PineconePlayRoom } from './games/PineconePlayRoom.tsx';
import { DeepgramPlayRoom } from './games/DeepgramPlayRoom.tsx';
import { FlyioPlayRoom } from './games/FlyioPlayRoom.tsx';
import { WorkosPlayRoom } from './games/WorkosPlayRoom.tsx';
import { LockIcon, SparkleIcon } from '../../shared/components/UiIcons.tsx';

interface FriendOption {
  companionId: string;
  companionName: string;
}

interface PartnerPlaceModalProps {
  place: PartnerPlaceSpec;
  companionName: string;
  speciesSlug: string;
  caretakerEmail?: string;
  latestDiaryBody?: string;
  latestDiaryTitle?: string;
  friends: FriendOption[];
  visitedDestinations: string[];
  ownedLogoAlready: boolean;
  ownedKeepsakeAlready: boolean;
  firstVisitAward: { id: string; name: string; earnedCoins: number } | null;
  apiFetch: <T = any>(path: string, options?: { method?: string; body?: unknown; token?: string | null }) => Promise<T>;
  onInventoryUpdated: () => Promise<void> | void;
  onClose: () => void;
}

export const PartnerPlaceModal: React.FC<PartnerPlaceModalProps> = ({
  place,
  companionName,
  speciesSlug,
  friends,
  visitedDestinations,
  ownedLogoAlready,
  ownedKeepsakeAlready,
  firstVisitAward,
  apiFetch,
  onInventoryUpdated,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'vault' | 'stories'>('play');
  const [selectedStoryIdx, setSelectedStoryIdx] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCompanionSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopCompanionSpeech();
    };
  }, [onClose]);

  const activeStory = place.stories[selectedStoryIdx] ?? place.stories[0];

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={place.placeName}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCompanionSpeech();
          onClose();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(18, 22, 34, 0.56)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '780px',
          maxHeight: '90vh',
          background: '#FFFDFA',
          borderRadius: '26px',
          border: `2px solid ${place.accentBorder}`,
          boxShadow: '0 28px 70px rgba(15, 23, 42, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
            background: place.accentSoft,
            borderBottom: `1px solid ${place.accentBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <img
              src={place.buildingIconUrl}
              alt={place.placeName}
              style={{
                width: '58px',
                height: '58px',
                borderRadius: '16px',
                background: '#FFFFFF',
                border: `1.5px solid ${place.accentBorder}`,
                objectFit: 'contain',
                padding: '4px',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: place.accentColor,
                  }}
                >
                  {place.destinationLabel}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: '#FFFFFF',
                    border: `1px solid ${place.accentBorder}`,
                    borderRadius: '999px',
                    padding: '3px 10px',
                  }}
                >
                  <img
                    src={place.officialLogoUrl}
                    alt={place.partnerName}
                    style={{ height: '16px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                </span>
              </div>
              <h2
                style={{
                  margin: '4px 0 0',
                  fontSize: '21px',
                  fontWeight: 800,
                  color: '#171A26',
                  lineHeight: 1.2,
                }}
              >
                {place.placeName}
              </h2>
              <div style={{ fontSize: '12.5px', color: '#4B5568', marginTop: '2px' }}>{place.tagline}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCompanionSpeech();
              onClose();
            }}
            aria-label="Close"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: '1px solid rgba(23,26,38,0.12)',
              background: '#FFFFFF',
              color: '#171A26',
              fontSize: '18px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* First-Visit Keepsake Celebration */}
        {firstVisitAward && (
          <div
            style={{
              padding: '12px 22px',
              background: 'linear-gradient(90deg, #FFF7DC, #FFEDC2)',
              borderBottom: '1px solid #F2D28B',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <img
              src={place.keepsakeIconUrl}
              alt={firstVisitAward.name}
              style={{ width: '40px', height: '40px', objectFit: 'contain' }}
            />
            <div style={{ fontSize: '13px', color: '#4A3408', fontWeight: 600 }}>
              <strong>First Visit Keepsake Unlocked!</strong> {companionName} received the{' '}
              <strong>{firstVisitAward.name}</strong> (+{firstVisitAward.earnedCoins} Star Coins). Now crack the{' '}
              <strong>Emblem Vault</strong> tab to earn the sculpted 3D {place.logoName}!
            </div>
          </div>
        )}

        {/* Navigation Tabs + Two-Treasure Progress Pills */}
        <div
          style={{
            padding: '12px 22px',
            borderBottom: '1px solid #EFECE6',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            background: '#FFFFFF',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setActiveTab('play')}
              style={{
                padding: '8px 15px',
                borderRadius: '999px',
                border: activeTab === 'play' ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                background: activeTab === 'play' ? place.accentColor : '#FFFFFF',
                color: activeTab === 'play' ? '#FFFFFF' : '#2C3140',
                fontSize: '13px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <SparkleIcon size={14} />
              <span>Play Room</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              style={{
                padding: '8px 15px',
                borderRadius: '999px',
                border: activeTab === 'vault' ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                background: activeTab === 'vault' ? place.accentColor : '#FFFFFF',
                color: activeTab === 'vault' ? '#FFFFFF' : '#2C3140',
                fontSize: '13px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <LockIcon size={13} />
              <span>Emblem Vault</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stories')}
              style={{
                padding: '8px 15px',
                borderRadius: '999px',
                border: activeTab === 'stories' ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                background: activeTab === 'stories' ? place.accentColor : '#FFFFFF',
                color: activeTab === 'stories' ? '#FFFFFF' : '#2C3140',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Stories
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', fontWeight: 700, flexWrap: 'wrap' }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                background: ownedKeepsakeAlready || firstVisitAward ? '#E8FAEE' : '#F4F2EC',
                color: ownedKeepsakeAlready || firstVisitAward ? '#166534' : '#6B7280',
              }}
            >
              {ownedKeepsakeAlready || firstVisitAward ? '✓' : '○'} {place.keepsakeName}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                border: 'none',
                background: ownedLogoAlready ? '#E8FAEE' : '#FEF3C7',
                color: ownedLogoAlready ? '#166534' : '#92400E',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {ownedLogoAlready ? '✓' : 'Locked'} 3D {place.partnerName} Emblem
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {statusNote && (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: '14px',
                background: place.accentSoft,
                border: `1px solid ${place.accentBorder}`,
                color: '#171A26',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {statusNote}
            </div>
          )}

          {/* TAB 1: FUN PLAY ROOM */}
          {activeTab === 'play' && (
            <>
              {place.id === 'box_post' && (
                <BoxPlayRoom
                  place={place}
                  companionName={companionName}
                  friends={friends}
                  apiFetch={apiFetch}
                  onStatus={setStatusNote}
                  onInventoryUpdated={onInventoryUpdated}
                />
              )}
              {place.id === 'pinecone_library' && (
                <PineconePlayRoom
                  place={place}
                  companionName={companionName}
                  apiFetch={apiFetch}
                  onStatus={setStatusNote}
                  onInventoryUpdated={onInventoryUpdated}
                />
              )}
              {place.id === 'deepgram_radio' && (
                <DeepgramPlayRoom
                  place={place}
                  companionName={companionName}
                  speciesSlug={speciesSlug}
                  apiFetch={apiFetch}
                  onStatus={setStatusNote}
                  onInventoryUpdated={onInventoryUpdated}
                />
              )}
              {place.id === 'flyio_skyport' && (
                <FlyioPlayRoom
                  place={place}
                  companionName={companionName}
                  apiFetch={apiFetch}
                  onStatus={setStatusNote}
                  onInventoryUpdated={onInventoryUpdated}
                />
              )}
              {place.id === 'workos_gatehouse' && (
                <WorkosPlayRoom
                  place={place}
                  companionName={companionName}
                  visitedDestinations={visitedDestinations}
                  apiFetch={apiFetch}
                  onStatus={setStatusNote}
                  onInventoryUpdated={onInventoryUpdated}
                />
              )}
            </>
          )}

          {/* TAB 2: PROGRESSIVE EMBLEM VAULT (RIDDLES & ENCODED CIPHERS) */}
          {activeTab === 'vault' && (
            <PartnerEmblemVaultTab
              place={place}
              companionName={companionName}
              apiFetch={apiFetch}
              onInventoryUpdated={onInventoryUpdated}
            />
          )}

          {/* TAB 3: ILLUSTRATED PARTNER STORIES */}
          {activeTab === 'stories' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {place.stories.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStoryIdx(idx)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: '999px',
                        border: selectedStoryIdx === idx ? `1.5px solid ${place.accentColor}` : '1px solid #D8DCE6',
                        background: selectedStoryIdx === idx ? place.accentSoft : '#FFFFFF',
                        color: selectedStoryIdx === idx ? place.accentColor : '#334155',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {st.tag}
                    </button>
                  ))}
                </div>
                <a
                  href={place.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 12px',
                    borderRadius: '999px',
                    background: '#FFFFFF',
                    border: '1px solid #E5E7EB',
                    textDecoration: 'none',
                  }}
                >
                  <img
                    src={place.officialLogoUrl}
                    alt={place.partnerName}
                    style={{ height: '18px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                </a>
              </div>

              {activeStory && (
                <article
                  style={{
                    borderRadius: '20px',
                    border: '1px solid #E8E3D9',
                    overflow: 'hidden',
                    background: '#FFFFFF',
                  }}
                >
                  <div
                    style={{
                      padding: '22px',
                      background: activeStory.heroGradient,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.09em', opacity: 0.9 }}>
                        {activeStory.tag} · {activeStory.readTime}
                      </div>
                      <h3 style={{ margin: '6px 0 6px', fontSize: '20px', fontWeight: 800, lineHeight: 1.25 }}>
                        {activeStory.title}
                      </h3>
                      <p style={{ margin: 0, fontSize: '13.5px', opacity: 0.92, lineHeight: 1.45 }}>
                        {activeStory.subtitle}
                      </p>
                    </div>
                    <img
                      src={activeStory.heroIconUrl}
                      alt={activeStory.title}
                      style={{
                        width: '84px',
                        height: '84px',
                        objectFit: 'contain',
                        background: 'rgba(255,255,255,0.18)',
                        borderRadius: '20px',
                        padding: '8px',
                        flexShrink: 0,
                      }}
                    />
                  </div>

                  <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {activeStory.bodyParagraphs.map((para, pIdx) => (
                      <p
                        key={pIdx}
                        style={{
                          margin: 0,
                          fontSize: '14.5px',
                          color: '#2B3140',
                          lineHeight: 1.65,
                        }}
                      >
                        {para}
                      </p>
                    ))}
                    <blockquote
                      style={{
                        margin: '4px 0',
                        padding: '12px 16px',
                        borderLeft: `4px solid ${place.accentColor}`,
                        background: place.accentSoft,
                        borderRadius: '0 12px 12px 0',
                        fontSize: '13.5px',
                        fontStyle: 'italic',
                        color: '#1E293B',
                      }}
                    >
                      &quot;{activeStory.highlightQuote}&quot;
                    </blockquote>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingTop: '6px' }}>
                      <a
                        href={activeStory.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '9px 16px',
                          borderRadius: '12px',
                          background: place.accentColor,
                          color: '#FFFFFF',
                          textDecoration: 'none',
                          fontSize: '13px',
                          fontWeight: 700,
                        }}
                      >
                        {activeStory.externalLabel} ↗
                      </a>
                      <a
                        href={place.siteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: place.accentColor,
                          textDecoration: 'none',
                        }}
                      >
                        {place.siteLabel} ↗
                      </a>
                    </div>
                  </div>
                </article>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
