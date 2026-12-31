import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from '../../shared/lib/photo-renderer.ts';
import { DEST_THEME } from '../stage/models.constants.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

type PhotoFilterKey = 'all' | 'wall' | 'autonomous' | 'friends' | 'camera';

export interface PictureBookModalProps {
  companionName: string;
  speciesSlug: string;
  homeRoomName: string;
  photos: CompanionPhotoRecord[];
  busy?: boolean;
  onToggleWallPin: (photoId: string, nextPinned: boolean) => Promise<void> | void;
  onClose: () => void;
}

function getPhotoCategoryLabel(photo: CompanionPhotoRecord): string {
  switch (photo.source) {
    case 'player_camera':
      return 'Field Camera';
    case 'player_photobooth':
      return 'Photo Booth';
    case 'autonomous_friend':
      return 'With Friend';
    case 'autonomous_solo':
      return 'Solo Outing';
    case 'discovery':
      return 'Discovery';
    default:
      return 'Memory';
  }
}

export const PictureBookModal: React.FC<PictureBookModalProps> = ({
  companionName,
  speciesSlug,
  homeRoomName,
  photos,
  busy = false,
  onToggleWallPin,
  onClose,
}) => {
  const [filter, setFilter] = useState<PhotoFilterKey>('all');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPhotoId) setSelectedPhotoId(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, selectedPhotoId]);

  const pinnedPhotos = useMemo(() => photos.filter((p) => p.hung_on_wall !== false), [photos]);
  const activeWallIds = useMemo(() => new Set(pinnedPhotos.slice(0, 6).map((p) => p.id)), [pinnedPhotos]);

  const counts = useMemo(() => {
    let wall = 0;
    let autonomous = 0;
    let friends = 0;
    let camera = 0;
    for (const p of photos) {
      if (p.hung_on_wall !== false) wall++;
      if (p.source === 'autonomous_solo' || p.source === 'autonomous_friend') autonomous++;
      if (p.friend_name || p.source === 'autonomous_friend') friends++;
      if (p.source === 'player_camera' || p.source === 'player_photobooth') camera++;
    }
    return { all: photos.length, wall, autonomous, friends, camera };
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (filter === 'wall') return p.hung_on_wall !== false;
      if (filter === 'autonomous') return p.source === 'autonomous_solo' || p.source === 'autonomous_friend';
      if (filter === 'friends') return Boolean(p.friend_name || p.source === 'autonomous_friend');
      if (filter === 'camera') return p.source === 'player_camera' || p.source === 'player_photobooth';
      return true;
    });
  }, [photos, filter]);

  const selectedPhoto = useMemo(
    () => (selectedPhotoId ? photos.find((p) => p.id === selectedPhotoId) ?? null : null),
    [photos, selectedPhotoId],
  );

  const handleTogglePin = async (photo: CompanionPhotoRecord) => {
    if (pinningId || busy) return;
    const nextPinned = photo.hung_on_wall === false;
    setPinningId(photo.id);
    pikuSfx.tap();
    try {
      await onToggleWallPin(photo.id, nextPinned);
    } finally {
      setPinningId(null);
    }
  };

  const handleDownload = (photo: CompanionPhotoRecord) => {
    const url = getStorybookPhotoUrl(photo, companionName, speciesSlug);
    const a = document.createElement('a');
    a.href = url;
    a.download = `piku-${companionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${photo.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    pikuSfx.sparkle();
  };

  const filterTabs: Array<{ key: PhotoFilterKey; label: string; count: number }> = [
    { key: 'all', label: 'All Photos', count: counts.all },
    { key: 'wall', label: 'On Wall', count: counts.wall },
    { key: 'autonomous', label: 'Solo Outings', count: counts.autonomous },
    { key: 'friends', label: 'With Friends', count: counts.friends },
    { key: 'camera', label: 'Camera', count: counts.camera },
  ];

  const modalNode = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10042,
        background: 'rgba(17, 20, 24, 0.56)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
      onClick={onClose}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(860px, 100%)',
          maxHeight: '88dvh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div className="section-kicker">Complete Photo Album</div>
            <h2 className="section-heading" style={{ margin: 0 }}>
              📖 {companionName}&apos;s Picture Book ({photos.length})
            </h2>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
              Every snapshot stays saved here forever. Your 6 newest pinned photos hang on the walls of {homeRoomName}.
            </div>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close picture book">
            ✕
          </button>
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
          {filterTabs.map((t) => {
            const active = filter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  pikuSfx.tap();
                  setFilter(t.key);
                }}
                style={{
                  border: active ? '1.5px solid #111114' : '1px solid var(--line)',
                  background: active ? '#111114' : '#ffffff',
                  color: active ? '#ffffff' : '#374151',
                  borderRadius: 999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{t.label}</span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 900,
                    padding: '1px 6px',
                    borderRadius: 999,
                    background: active ? 'rgba(255,255,255,0.22)' : '#f3f4f6',
                    color: active ? '#ffffff' : '#4b5563',
                  }}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Content: Either Expanded Photo View OR Full Album Grid */}
        {selectedPhoto ? (
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 2 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '7px 12px', fontSize: 12 }}
                onClick={() => setSelectedPhotoId(null)}
              >
                ← Back to Album
              </button>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)' }}>
                {DEST_THEME[selectedPhoto.destination_id]?.emoji ?? '📍'}{' '}
                {DEST_THEME[selectedPhoto.destination_id]?.label ?? selectedPhoto.destination_id} ·{' '}
                {new Date(selectedPhoto.created_at).toLocaleDateString()}
              </span>
            </div>

            <div className="postcard-frame" style={{ maxWidth: 560, width: '100%', marginInline: 'auto' }}>
              <img
                src={getStorybookPhotoUrl(selectedPhoto, companionName, speciesSlug)}
                alt={selectedPhoto.caption}
                className="postcard-img"
              />
              <div className="postcard-caption">
                <span>{selectedPhoto.caption}</span>
                <span className="postcard-stamp">{getPhotoCategoryLabel(selectedPhoto)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className={selectedPhoto.hung_on_wall !== false ? 'btn-mist' : 'btn-black'}
                style={{ padding: '9px 14px', fontSize: 12.5 }}
                disabled={busy || pinningId === selectedPhoto.id}
                onClick={() => void handleTogglePin(selectedPhoto)}
              >
                {pinningId === selectedPhoto.id
                  ? 'Saving...'
                  : selectedPhoto.hung_on_wall !== false
                    ? activeWallIds.has(selectedPhoto.id)
                      ? '🖼️ Hanging on Wall (Tap to Unpin)'
                      : '📌 Pinned (Tap to Unpin)'
                    : '📌 Pin to House Wall'}
              </button>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '9px 14px', fontSize: 12.5 }}
                onClick={() => handleDownload(selectedPhoto)}
              >
                ⬇ Save PNG
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              overflowY: 'auto',
              flex: 1,
              minHeight: 180,
              paddingRight: 2,
            }}
          >
            {filteredPhotos.length === 0 ? (
              <div
                style={{
                  padding: '38px 18px',
                  textAlign: 'center',
                  borderRadius: 18,
                  background: 'var(--mist)',
                  color: 'var(--muted)',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                {photos.length === 0
                  ? `${companionName}'s Picture Book is ready! Snap photos with the Field Camera or Photo Booth, or let ${companionName} explore on their own to snap candid memories.`
                  : 'No photos match this filter yet.'}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(210px, 100%), 1fr))',
                  gap: 12,
                }}
              >
                {filteredPhotos.map((photo) => {
                  const dest = DEST_THEME[photo.destination_id];
                  const isPinned = photo.hung_on_wall !== false;
                  const onWallNow = activeWallIds.has(photo.id);
                  return (
                    <div
                      key={photo.id}
                      style={{
                        borderRadius: 16,
                        border: onWallNow ? '1.5px solid rgba(26, 152, 89, 0.35)' : '1px solid var(--line)',
                        background: '#ffffff',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: '0 2px 8px rgba(17,17,20,0.04)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          pikuSfx.tap();
                          setSelectedPhotoId(photo.id);
                        }}
                        style={{
                          padding: 0,
                          border: 'none',
                          background: '#faf5e8',
                          cursor: 'pointer',
                          position: 'relative',
                          aspectRatio: '4 / 3',
                          width: '100%',
                          overflow: 'hidden',
                        }}
                      >
                        <img
                          src={getStorybookPhotoUrl(photo, companionName, speciesSlug)}
                          alt={photo.caption}
                          loading="lazy"
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: 'rgba(17, 17, 20, 0.72)',
                            color: '#ffffff',
                            backdropFilter: 'blur(4px)',
                          }}
                        >
                          {getPhotoCategoryLabel(photo)}
                        </span>
                        {onWallNow && (
                          <span
                            style={{
                              position: 'absolute',
                              top: 8,
                              right: 8,
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '3px 7px',
                              borderRadius: 999,
                              background: '#157347',
                              color: '#ffffff',
                            }}
                          >
                            On Wall
                          </span>
                        )}
                      </button>

                      <div style={{ padding: '10px 11px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: '#111114',
                            lineHeight: 1.35,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {photo.caption}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          {dest?.emoji ?? '📍'} {dest?.label ?? photo.destination_id} ·{' '}
                          {new Date(photo.created_at).toLocaleDateString()}
                        </div>
                        <div style={{ marginTop: 'auto', paddingTop: 4, display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className={isPinned ? 'btn-mist' : 'btn-black'}
                            style={{ flex: 1, padding: '6px 9px', fontSize: 11 }}
                            disabled={busy || pinningId === photo.id}
                            onClick={() => void handleTogglePin(photo)}
                          >
                            {pinningId === photo.id
                              ? '...'
                              : onWallNow
                                ? '✓ On Wall'
                                : isPinned
                                  ? 'Pinned'
                                  : 'Pin to Wall'}
                          </button>
                          <button
                            type="button"
                            className="btn-mist"
                            style={{ padding: '6px 9px', fontSize: 11 }}
                            onClick={() => setSelectedPhotoId(photo.id)}
                          >
                            View
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, getModalPortalRoot()) : modalNode;
};
