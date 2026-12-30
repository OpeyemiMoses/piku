import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEST_THEME } from '../stage/models.constants.ts';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from '../../shared/lib/photo-renderer.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

export interface DiaryEntryRecord {
  id: string;
  title: string;
  body: string;
  entry_type?: string;
  connector_used?: string | null;
  validation_status?: string;
  created_at: string;
  read_at?: string | null;
  photo?: CompanionPhotoRecord | null;
  photos?: CompanionPhotoRecord[];
}

interface FantasyDiaryBookProps {
  companionName: string;
  speciesSlug: string;
  entries: DiaryEntryRecord[];
  moodyNote?: string | null;
  onComfort?: () => void;
  onMarkRead?: (entryId: string) => void;
  onMarkAllRead?: () => void;
  onReadAloud?: (entry: DiaryEntryRecord) => void;
  onStopReadAloud?: () => void;
  speakingKey?: string | null;
  compact?: boolean;
}

export const FantasyDiaryBook: React.FC<FantasyDiaryBookProps> = ({
  companionName,
  speciesSlug,
  entries,
  moodyNote = null,
  onComfort,
  onMarkRead,
  onMarkAllRead,
  onReadAloud,
  onStopReadAloud,
  speakingKey = null,
  compact = false,
}) => {
  // Always sort entries strictly newest-first so page 0 is guaranteed to be the most recently written entry
  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      if (tb !== ta) return tb - ta;
      return String(b.id).localeCompare(String(a.id));
    });
  }, [entries]);

  const newestId = sortedEntries[0]?.id ?? 'empty';
  const unreadCount = useMemo(
    () => sortedEntries.filter((e) => !e.read_at).length,
    [sortedEntries],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [readAllView, setReadAllView] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  // Real 3D hinged turning leaf state (`0deg -> -180deg` forward, `0deg -> +180deg` backward!)
  const [turning, setTurning] = useState<{
    dir: 'next' | 'prev';
    fromIdx: number;
    toIdx: number;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  // Auto-open the fantasy leather cover to the most recently written entry whenever entering or a new entry arrives
  useEffect(() => {
    setIsOpen(false);
    setReadAllView(false);
    setPageIdx(0);
    setTurning(null);
    const t = window.setTimeout(() => setIsOpen(true), 240);
    return () => {
      window.clearTimeout(t);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [newestId]);

  const total = sortedEntries.length;
  const safeIdx = Math.max(0, Math.min(pageIdx, Math.max(0, total - 1)));
  const currentEntry = sortedEntries[safeIdx] ?? null;

  // Automatically mark the currently opened diary page as read once viewed
  useEffect(() => {
    if (!isOpen || readAllView || turning) return;
    if (currentEntry && !currentEntry.read_at) {
      onMarkRead?.(currentEntry.id);
    }
  }, [isOpen, readAllView, turning, currentEntry?.id, currentEntry?.read_at, onMarkRead]);

  const flipTo = (nextIdx: number, dir: 'next' | 'prev') => {
    if (turning) return;
    if (nextIdx < 0 || nextIdx >= total || nextIdx === safeIdx) return;
    pikuSfx.pageFlip();
    setTurning({ dir, fromIdx: safeIdx, toIdx: nextIdx });
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setPageIdx(nextIdx);
      setTurning(null);
    }, 560);
  };

  useEffect(() => {
    if (!isOpen || readAllView || total <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') flipTo(safeIdx + 1, 'next');
      if (e.key === 'ArrowLeft') flipTo(safeIdx - 1, 'prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, readAllView, safeIdx, total, turning]);

  const formatEntryDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const getEntryPhotos = (e: DiaryEntryRecord | null): CompanionPhotoRecord[] => {
    if (!e) return [];
    if (Array.isArray(e.photos) && e.photos.length > 0) return e.photos;
    return e.photo ? [e.photo] : [];
  };

  const renderPolaroidCard = (photo: CompanionPhotoRecord, mini = false) => {
    const photoUrl = getStorybookPhotoUrl(photo, companionName, speciesSlug);
    const pinnedDest = DEST_THEME[photo.destination_id] ?? DEST_THEME.park;
    const isDiscovery = photo.source === 'discovery';
    const isRealSnapshot = Boolean(photo.image_data_url?.startsWith('data:image/'));
    return (
      <div
        key={photo.id}
        className={`diary-polaroid-pin ${isDiscovery ? 'is-discovery' : ''} ${mini ? 'is-mini' : ''}`}
      >
        <span className="diary-tape tl" />
        <span className="diary-tape tr" />
        <div className={`diary-polaroid-frame ${isDiscovery ? 'discovery-bg' : ''}`}>
          <img
            src={photoUrl}
            alt={photo.caption}
            className={`diary-polaroid-img ${isDiscovery ? 'discovery-img' : ''}`}
          />
          {isDiscovery && <span className="diary-photo-badge">✦ Discovered</span>}
          {isRealSnapshot && <span className="diary-photo-badge cam">📸 Snapshot</span>}
        </div>
        <div className="diary-polaroid-caption">
          {photo.friend_name ? `🐾 With ${photo.friend_name} · ` : ''}
          {pinnedDest ? `${pinnedDest.emoji} ${pinnedDest.label}` : ''}
        </div>
        <div className="diary-polaroid-note">“{photo.caption}”</div>
      </div>
    );
  };

  const renderLeftContent = (idx: number) => {
    const e = sortedEntries[idx] ?? null;
    const formattedDate = e ? formatEntryDate(e.created_at) : '';
    const entryPhotos = getEntryPhotos(e);

    return (
      <>
        <div className="diary-margin-line" />
        <div className="diary-page-header">
          <span className="diary-date-stamp">{e ? formattedDate : 'Awaiting Adventure'}</span>
          <span className="diary-wax-seal" title="Verified Pet-Written Page">✦</span>
        </div>

        {entryPhotos.length > 0 ? (
          <div className={`diary-polaroid-stack ${entryPhotos.length > 1 ? 'multi' : ''}`}>
            {entryPhotos.slice(0, 2).map((p, pIdx) => renderPolaroidCard(p, entryPhotos.length > 1 && pIdx > 0))}
          </div>
        ) : (
          <div className="diary-empty-sketch">
            <img src="/item-icons/fantasy_diary.png" alt="" style={{ width: 72, height: 72, opacity: 0.85 }} />
            <div className="diary-sketch-note">
              {e
                ? `${companionName} penned this memory while resting quietly.`
                : `${companionName} writes here on their own when an outing feels memorable, and pins photos and discoveries from their adventures!`}
            </div>
          </div>
        )}

        <div className="diary-page-footer">
          <span>{e?.connector_used ? '✦ Fly.io Sprite Quill' : '✦ Personal Quill'}</span>
          <span>p. {total > 0 ? idx * 2 + 1 : 1}</span>
        </div>
      </>
    );
  };

  const renderRightContent = (idx: number) => {
    const e = sortedEntries[idx] ?? null;
    return (
      <>
        <div className="diary-margin-line" />
        {e ? (
          <>
            <div className="diary-entry-kicker">Dear Diary,</div>
            <h3 className="diary-entry-title">{e.title}</h3>
            <div className="diary-entry-body">{e.body}</div>
            <div className="diary-signature">With warm paws, {companionName} 🐾</div>
          </>
        ) : (
          <div className="diary-blank-prompt">
            <div className="diary-entry-kicker">Dear Diary,</div>
            <p className="diary-entry-body">
              No pages written yet. {companionName} writes on their own whenever something feels worth remembering, or skips writing if they are feeling quiet or moody!
            </p>
          </div>
        )}
        <div className="diary-page-footer">
          <span>{idx < total - 1 ? 'Click page to turn ▶' : 'End of journal'}</span>
          <span>p. {total > 0 ? idx * 2 + 2 : 2}</span>
        </div>
      </>
    );
  };

  const baseLeftIdx = turning?.dir === 'prev' ? turning.toIdx : safeIdx;
  const baseRightIdx = turning?.dir === 'next' ? turning.toIdx : safeIdx;

  return (
    <div className={`fantasy-diary-shell ${compact ? 'compact' : ''}`}>
      {moodyNote && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 16,
            background: '#FFF4E0',
            border: '1.5px solid rgba(222, 162, 62, 0.35)',
            marginBottom: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#5c3f18', flex: 1 }}>
            💭 {companionName} is feeling a bit moody and chose not to write a new page yet. A little comfort will cheer them right up!
          </div>
          {onComfort && (
            <button type="button" className="btn-black" style={{ padding: '7px 13px', fontSize: 12 }} onClick={onComfort}>
              💛 Comfort {companionName}
            </button>
          )}
        </div>
      )}

      {!isOpen ? (
        <div
          className="fantasy-book-closed"
          role="button"
          tabIndex={0}
          onClick={() => {
            pikuSfx.bookOpen();
            setPageIdx(0);
            setReadAllView(false);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              pikuSfx.bookOpen();
              setPageIdx(0);
              setReadAllView(false);
              setIsOpen(true);
            }
          }}
        >
          <div className="fantasy-book-spine" />
          <div className="fantasy-book-cover-face">
            <span className="fantasy-brass-corner tl" />
            <span className="fantasy-brass-corner tr" />
            <span className="fantasy-brass-corner bl" />
            <span className="fantasy-brass-corner br" />
            <div className="fantasy-cover-border">
              <img src="/item-icons/fantasy_diary.png" alt="Fantasy Diary" className="fantasy-cover-emblem" />
              <div className="fantasy-cover-kicker">Chronicles of</div>
              <div className="fantasy-cover-title">{companionName}&apos;s Diary</div>
              <div className="fantasy-cover-sub">
                {total === 0
                  ? 'Waiting for first self-written page...'
                  : `${total} Handwritten ${total === 1 ? 'Page' : 'Pages'}${unreadCount > 0 ? ` · ${unreadCount} New` : ''} · Tap to Open`}
              </div>
            </div>
            <div className="fantasy-book-clasp" />
          </div>
          <div className="fantasy-book-ribbon" />
        </div>
      ) : (
        <div className="fantasy-book-open-wrap">
          <div className="fantasy-open-topbar">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="fantasy-mini-btn"
                onClick={() => {
                  pikuSfx.bookClose();
                  setReadAllView(false);
                  setIsOpen(false);
                }}
              >
                📘 Cover
              </button>
              {total > 0 && (
                <button
                  type="button"
                  className={`fantasy-mini-btn ${readAllView ? 'active' : ''}`}
                  onClick={() => {
                    pikuSfx.pageFlip();
                    setReadAllView((v) => !v);
                  }}
                  title={readAllView ? 'Return to 3D flip book' : 'Read all diary entries in a continuous scroll'}
                >
                  {readAllView ? '📖 Book View' : '📚 Read All'}
                </button>
              )}
              {total > 0 && currentEntry && onReadAloud && !readAllView && (
                <button
                  type="button"
                  className={`fantasy-mini-btn ${speakingKey === `diary_${currentEntry.id}` ? 'active' : ''}`}
                  onClick={() => {
                    if (speakingKey === `diary_${currentEntry.id}`) {
                      onStopReadAloud?.();
                    } else {
                      onReadAloud(currentEntry);
                    }
                  }}
                  title={`Hear ${companionName} read this diary page aloud`}
                >
                  {speakingKey === `diary_${currentEntry.id}` ? '⏹ Stop Voice' : '🔊 Read Aloud'}
                </button>
              )}
              {unreadCount > 0 && onMarkAllRead && (
                <button
                  type="button"
                  className="fantasy-mini-btn accent"
                  onClick={() => {
                    pikuSfx.tap();
                    onMarkAllRead();
                  }}
                  title="Mark every diary entry as read"
                >
                  ✓ Mark All Read ({unreadCount})
                </button>
              )}
            </div>

            <div className="fantasy-page-counter">
              {total > 0
                ? readAllView
                  ? `All ${total} Entries · Newest First`
                  : `Entry ${safeIdx + 1} of ${total}${safeIdx === 0 ? ' · Most Recent' : ''}`
                : 'Blank Journal'}
            </div>

            {!readAllView && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="fantasy-mini-btn"
                  disabled={safeIdx <= 0 || Boolean(turning)}
                  onClick={() => flipTo(safeIdx - 1, 'prev')}
                  title="Flip Back to Newer Entry (Left Arrow)"
                >
                  ◀ Newer
                </button>
                <button
                  type="button"
                  className="fantasy-mini-btn"
                  disabled={safeIdx >= total - 1 || Boolean(turning)}
                  onClick={() => flipTo(safeIdx + 1, 'next')}
                  title="Flip Forward to Older Entry (Right Arrow)"
                >
                  Older ▶
                </button>
              </div>
            )}
          </div>

          {readAllView ? (
            <div className="diary-read-all-board">
              {sortedEntries.map((entry, idx) => {
                const entryPhotos = getEntryPhotos(entry);
                const isUnread = !entry.read_at;
                return (
                  <article key={entry.id} className="diary-read-all-card">
                    <div className="diary-read-all-meta">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="diary-date-stamp">{formatEntryDate(entry.created_at)}</span>
                        {idx === 0 && <span className="diary-pill-latest">Most Recent</span>}
                        {isUnread && <span className="diary-pill-new">New</span>}
                      </div>
                      <button
                        type="button"
                        className="fantasy-mini-btn"
                        onClick={() => {
                          pikuSfx.pageFlip();
                          setPageIdx(idx);
                          setReadAllView(false);
                          if (isUnread) onMarkRead?.(entry.id);
                        }}
                      >
                        Open Page {idx + 1}
                      </button>
                    </div>

                    <div className="diary-read-all-grid">
                      {entryPhotos.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {entryPhotos.slice(0, 2).map((p) => {
                            const pUrl = getStorybookPhotoUrl(p, companionName, speciesSlug);
                            const pDest = DEST_THEME[p.destination_id] ?? DEST_THEME.park;
                            const isDisc = p.source === 'discovery';
                            return (
                              <div key={p.id} className={`diary-read-all-photo ${isDisc ? 'discovery-bg' : ''}`}>
                                <img src={pUrl} alt={p.caption} className={isDisc ? 'discovery-img' : ''} />
                                <div className="diary-read-all-photo-cap">
                                  {isDisc ? '✦ ' : ''}
                                  {p.friend_name ? `🐾 With ${p.friend_name} · ` : ''}
                                  {pDest ? `${pDest.emoji} ${pDest.label}` : ''}
                                  {isDisc ? ` · ${p.caption}` : ''}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <div className="diary-read-all-text">
                        <div className="diary-entry-kicker">Dear Diary,</div>
                        <h3 className="diary-entry-title" style={{ marginBottom: 6 }}>
                          {entry.title}
                        </h3>
                        <div className="diary-read-all-body">{entry.body}</div>
                        <div className="diary-signature" style={{ marginTop: 8 }}>
                          With warm paws, {companionName} 🐾
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="fantasy-leather-spread">
              <div className="fantasy-ribbon-bookmark" aria-hidden="true" />

              {/* Base Left Page */}
              <div
                className="diary-paper-page left-page"
                onClick={() => {
                  if (safeIdx > 0) flipTo(safeIdx - 1, 'prev');
                }}
                title={safeIdx > 0 ? 'Click left page to flip back' : undefined}
              >
                {renderLeftContent(baseLeftIdx)}
              </div>

              <div className="diary-center-crease" />

              {/* Base Right Page */}
              <div
                className="diary-paper-page right-page"
                onClick={() => {
                  if (safeIdx < total - 1) flipTo(safeIdx + 1, 'next');
                }}
                title={safeIdx < total - 1 ? 'Click right page to turn page' : undefined}
              >
                {renderRightContent(baseRightIdx)}
              </div>

              {/* TRUE 3D DOUBLE-SIDED TURNING PARCHMENT LEAF */}
              {turning && (
                <div className={`diary-turning-leaf ${turning.dir === 'next' ? 'turn-next' : 'turn-prev'}`}>
                  <div className="diary-leaf-face front">
                    {turning.dir === 'next' ? renderRightContent(turning.fromIdx) : renderLeftContent(turning.fromIdx)}
                  </div>
                  <div className="diary-leaf-face back">
                    {turning.dir === 'next' ? renderLeftContent(turning.toIdx) : renderRightContent(turning.toIdx)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
