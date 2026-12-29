import React, { useEffect, useRef, useState } from 'react';
import { DEST_THEME } from '../lib/models.ts';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from '../lib/photoRenderer.ts';
import { pikuSfx } from '../lib/sfx.ts';

export interface DiaryEntryRecord {
  id: string;
  title: string;
  body: string;
  entry_type?: string;
  connector_used?: string | null;
  validation_status?: string;
  created_at: string;
  photo?: CompanionPhotoRecord | null;
}

interface FantasyDiaryBookProps {
  companionName: string;
  speciesSlug: string;
  entries: DiaryEntryRecord[];
  moodyNote?: string | null;
  onComfort?: () => void;
  compact?: boolean;
}

export const FantasyDiaryBook: React.FC<FantasyDiaryBookProps> = ({
  companionName,
  speciesSlug,
  entries,
  moodyNote = null,
  onComfort,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  // Real 3D hinged turning leaf state (`0deg -> -180deg` forward, `0deg -> +180deg` backward!)
  const [turning, setTurning] = useState<{
    dir: 'next' | 'prev';
    fromIdx: number;
    toIdx: number;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  // Auto-open the fantasy leather cover to the newest entry whenever entering the diary!
  useEffect(() => {
    setIsOpen(false);
    setPageIdx(0);
    setTurning(null);
    const t = window.setTimeout(() => setIsOpen(true), 260);
    return () => {
      window.clearTimeout(t);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [entries.length > 0 ? entries[0].id : 'empty']);

  const total = entries.length;
  const safeIdx = Math.max(0, Math.min(pageIdx, Math.max(0, total - 1)));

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
    if (!isOpen || total <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') flipTo(safeIdx + 1, 'next');
      if (e.key === 'ArrowLeft') flipTo(safeIdx - 1, 'prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, safeIdx, total, turning]);

  const renderLeftContent = (idx: number) => {
    const e = entries[idx] ?? null;
    const formattedDate = e
      ? new Date(e.created_at).toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    const pinnedPhoto = e?.photo ?? null;
    const pinnedPhotoUrl = pinnedPhoto ? getStorybookPhotoUrl(pinnedPhoto, companionName, speciesSlug) : null;
    const pinnedDest = pinnedPhoto ? (DEST_THEME[pinnedPhoto.destination_id] ?? DEST_THEME.park) : null;

    return (
      <>
        <div className="diary-margin-line" />
        <div className="diary-page-header">
          <span className="diary-date-stamp">{e ? formattedDate : 'Awaiting Adventure'}</span>
          <span className="diary-wax-seal" title="Verified Pet-Written Page">✦</span>
        </div>

        {pinnedPhoto && pinnedPhotoUrl ? (
          <div className="diary-polaroid-pin">
            <span className="diary-tape tl" />
            <span className="diary-tape tr" />
            <img src={pinnedPhotoUrl} alt={pinnedPhoto.caption} className="diary-polaroid-img" />
            <div className="diary-polaroid-caption">
              {pinnedPhoto.friend_name ? `🐾 With ${pinnedPhoto.friend_name} · ` : ''}
              {pinnedDest ? `${pinnedDest.emoji} ${pinnedDest.label}` : ''}
            </div>
            <div className="diary-polaroid-note">“{pinnedPhoto.caption}”</div>
          </div>
        ) : (
          <div className="diary-empty-sketch">
            <img src="/item-icons/fantasy_diary.png" alt="" style={{ width: 72, height: 72, opacity: 0.85 }} />
            <div className="diary-sketch-note">
              {e
                ? `${companionName} penned this memory while resting quietly.`
                : `${companionName} writes here on their own when an outing feels memorable, and pins photos when out exploring or meeting friends!`}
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
    const e = entries[idx] ?? null;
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

  // Underlying base pages during a 3D leaf turn:
  // - Flipping forward ('next'): left shows current (`fromIdx`), right reveals destination (`toIdx`), while hinged leaf sweeps right->left carrying `fromIdx` right on its front and `toIdx` left on its back!
  // - Flipping backward ('prev'): left reveals destination (`toIdx`), right shows current (`fromIdx`), while hinged leaf sweeps left->right carrying `fromIdx` left on its front and `toIdx` right on its back!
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
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setIsOpen(true);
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
                {total === 0 ? 'Waiting for first self-written page...' : `${total} Handwritten ${total === 1 ? 'Page' : 'Pages'} · Tap to Open`}
              </div>
            </div>
            <div className="fantasy-book-clasp" />
          </div>
          <div className="fantasy-book-ribbon" />
        </div>
      ) : (
        <div className="fantasy-book-open-wrap">
          <div className="fantasy-open-topbar">
            <button
              type="button"
              className="fantasy-mini-btn"
              onClick={() => {
                pikuSfx.bookClose();
                setIsOpen(false);
              }}
            >
              📘 Cover
            </button>
            <div className="fantasy-page-counter">
              {total > 0 ? `Entry ${safeIdx + 1} of ${total} ${safeIdx === 0 ? '· Newest' : ''}` : 'Blank Journal'}
            </div>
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
          </div>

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

            {/* TRUE 3D DOUBLE-SIDED TURNING PARCHMENT LEAF (Sweeps full 0deg -> -180deg / +180deg!) */}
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
        </div>
      )}
    </div>
  );
};
