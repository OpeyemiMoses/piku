import React, { useEffect, useState } from 'react';
import { DEST_THEME } from '../lib/models.ts';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from '../lib/photoRenderer.ts';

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
  compact?: boolean;
}

export const FantasyDiaryBook: React.FC<FantasyDiaryBookProps> = ({
  companionName,
  speciesSlug,
  entries,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const [flipDir, setFlipDir] = useState<'none' | 'next' | 'prev'>('none');

  // Auto-open the fantasy leather cover to the newest entry whenever entering the diary!
  useEffect(() => {
    setIsOpen(false);
    setPageIdx(0);
    const t = window.setTimeout(() => setIsOpen(true), 320);
    return () => window.clearTimeout(t);
  }, [entries.length > 0 ? entries[0].id : 'empty']);

  const total = entries.length;
  const safeIdx = Math.max(0, Math.min(pageIdx, Math.max(0, total - 1)));
  const entry = entries[safeIdx] ?? null;

  const flipTo = (nextIdx: number, dir: 'next' | 'prev') => {
    if (nextIdx < 0 || nextIdx >= total || nextIdx === safeIdx) return;
    setFlipDir(dir);
    window.setTimeout(() => {
      setPageIdx(nextIdx);
      setFlipDir('none');
    }, 210);
  };

  useEffect(() => {
    if (!isOpen || total <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') flipTo(safeIdx + 1, 'next');
      if (e.key === 'ArrowLeft') flipTo(safeIdx - 1, 'prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, safeIdx, total]);

  const formattedDate = entry
    ? new Date(entry.created_at).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const pinnedPhoto = entry?.photo ?? null;
  const pinnedPhotoUrl = pinnedPhoto ? getStorybookPhotoUrl(pinnedPhoto, companionName, speciesSlug) : null;
  const pinnedDest = pinnedPhoto ? (DEST_THEME[pinnedPhoto.destination_id] ?? DEST_THEME.park) : null;

  return (
    <div className={`fantasy-diary-shell ${compact ? 'compact' : ''}`}>
      {/* Closed Embossed Fantasy Leather Cover -> Springs Open Smoothly to Entry #1 */}
      {!isOpen ? (
        <div
          className="fantasy-book-closed"
          role="button"
          tabIndex={0}
          onClick={() => setIsOpen(true)}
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
              <img
                src="/item-icons/fantasy_diary.png"
                alt="Fantasy Diary"
                className="fantasy-cover-emblem"
              />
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
        <div className={`fantasy-book-open-wrap ${flipDir !== 'none' ? `flip-${flipDir}` : ''}`}>
          {/* Top Book Header Strip */}
          <div className="fantasy-open-topbar">
            <button type="button" className="fantasy-mini-btn" onClick={() => setIsOpen(false)}>
              📘 Cover
            </button>
            <div className="fantasy-page-counter">
              {total > 0 ? `Entry ${safeIdx + 1} of ${total} ${safeIdx === 0 ? '· Newest' : ''}` : 'Blank Journal'}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="fantasy-mini-btn"
                disabled={safeIdx <= 0}
                onClick={() => flipTo(safeIdx - 1, 'prev')}
                title="Newer Entry (Left Arrow)"
              >
                ◀ Newer
              </button>
              <button
                type="button"
                className="fantasy-mini-btn"
                disabled={safeIdx >= total - 1}
                onClick={() => flipTo(safeIdx + 1, 'next')}
                title="Older Entry (Right Arrow)"
              >
                Older ▶
              </button>
            </div>
          </div>

          {/* Open Leather Board + Two Real Ruled Diary Pages */}
          <div className="fantasy-leather-spread">
            <div className="fantasy-ribbon-bookmark" aria-hidden="true" />

            {/* LEFT DIARY PAGE: Pinned Polaroid Photo & Date Stamp */}
            <div
              className="diary-paper-page left-page"
              onClick={() => {
                if (safeIdx > 0) flipTo(safeIdx - 1, 'prev');
              }}
              title={safeIdx > 0 ? 'Click left page to flip to newer entry' : undefined}
            >
              <div className="diary-margin-line" />
              <div className="diary-page-header">
                <span className="diary-date-stamp">{entry ? formattedDate : 'Awaiting Adventure'}</span>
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
                  <img src="/item-icons/fantasy_diary.png" alt="" style={{ width: 76, height: 76, opacity: 0.85 }} />
                  <div className="diary-sketch-note">
                    {entry
                      ? `${companionName} penned this memory while resting quietly.`
                      : `${companionName} writes here on their own when you are away or resting, and pins photos from solo trips and friend hangouts!`}
                  </div>
                </div>
              )}

              <div className="diary-page-footer">
                <span>{entry?.connector_used ? '✦ Fly.io Sprite Quill' : '✦ Personal Quill'}</span>
                <span>p. {total > 0 ? safeIdx * 2 + 1 : 1}</span>
              </div>
            </div>

            {/* Center Book Crease Spine */}
            <div className="diary-center-crease" />

            {/* RIGHT DIARY PAGE: Handwritten Entry on Real Lined Diary Paper */}
            <div
              className="diary-paper-page right-page"
              onClick={() => {
                if (safeIdx < total - 1) flipTo(safeIdx + 1, 'next');
              }}
              title={safeIdx < total - 1 ? 'Click right page to flip to older entry' : undefined}
            >
              <div className="diary-margin-line" />
              {entry ? (
                <>
                  <div className="diary-entry-kicker">Dear Diary,</div>
                  <h3 className="diary-entry-title">{entry.title}</h3>
                  <div className="diary-entry-body">{entry.body}</div>
                  <div className="diary-signature">With warm paws, {companionName} 🐾</div>
                </>
              ) : (
                <div className="diary-blank-prompt">
                  <div className="diary-entry-kicker">Dear Diary,</div>
                  <p className="diary-entry-body">
                    No pages written yet. Whenever the app is idle or closed, {companionName} will wander out on their own, snap photos solo or with friends, and write fresh pages right here!
                  </p>
                </div>
              )}

              <div className="diary-page-footer">
                <span>{safeIdx < total - 1 ? 'Tap page corner to flip ▶' : 'End of journal'}</span>
                <span>p. {total > 0 ? safeIdx * 2 + 2 : 2}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
