import React, { useEffect, useState } from 'react';
import { SparkleIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';
import {
  formatFestivalCountdown,
  type FestivalEventId,
  type LiveFestivalsPayload,
} from './festivals.types.ts';

export interface FestivalBannerCardProps {
  festivals: LiveFestivalsPayload | null;
  onOpenHub: (initialEventId?: FestivalEventId) => void;
}

export const FestivalBannerCard: React.FC<FestivalBannerCardProps> = ({ festivals, onOpenHub }) => {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 30), 30_000);
    return () => window.clearInterval(id);
  }, [festivals?.serverTime]);

  if (!festivals || festivals.events.length === 0) return null;

  const visibleEvents = festivals.events.filter((e) => e.status !== 'ended');
  if (visibleEvents.length === 0) return null;

  const primary = visibleEvents.find((e) => e.status === 'active') ?? visibleEvents[0];
  const secondary = visibleEvents.find((e) => e.id !== primary.id) ?? null;

  const claimableCount = visibleEvents.reduce(
    (sum, ev) =>
      sum + (ev.canClaimCheckInToday ? 1 : 0) + ev.quests.filter((q) => q.canClaim).length,
    0,
  );

  const primaryRemaining = Math.max(0, primary.remainingSeconds - elapsedSec);
  const primaryStartsIn = Math.max(0, primary.startsInSeconds - elapsedSec);
  const secondaryRemaining = secondary ? Math.max(0, secondary.remainingSeconds - elapsedSec) : 0;
  const secondaryStartsIn = secondary ? Math.max(0, secondary.startsInSeconds - elapsedSec) : 0;

  return (
    <div
      className="clean-card"
      style={{
        background:
          primary.id === 'christmas_2026'
            ? 'linear-gradient(135deg, #FFF5F6 0%, #FFFBF0 100%)'
            : 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
        border: `1.5px solid ${primary.id === 'christmas_2026' ? '#F8C5CC' : '#F5D08A'}`,
        padding: '14px 16px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
          <img
            src={getItemThumbnailUrl(primary.grandTrophyItemId)}
            alt={primary.grandTrophyName}
            style={{
              width: 48,
              height: 48,
              objectFit: 'contain',
              borderRadius: 14,
              background: '#FFFFFF',
              padding: 4,
              border: '1px solid rgba(17,17,20,0.08)',
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10.5,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: primary.accentColor,
                }}
              >
                <SparkleIcon size={12} /> {primary.badgeText}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#171A26',
                  color: '#FFFFFF',
                }}
              >
                {primary.status === 'active'
                  ? `${primary.remainingDays}d left (${formatFestivalCountdown(primaryRemaining)})`
                  : `Starts in ${formatFestivalCountdown(primaryStartsIn)}`}
              </span>
              {claimableCount > 0 && (
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 900,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: '#16A34A',
                    color: '#FFFFFF',
                  }}
                >
                  {claimableCount} Ready!
                </span>
              )}
            </div>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#171A26', marginTop: 2 }}>
              {primary.name}
            </div>
            {secondary && (
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                Next up: <b>{secondary.name}</b>{' '}
                {secondary.status === 'upcoming'
                  ? `(starts in ${formatFestivalCountdown(secondaryStartsIn)} · lasts ${secondary.totalDays} days)`
                  : `(live now · ${formatFestivalCountdown(secondaryRemaining)} left)`}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn-black"
          style={{ padding: '9px 15px', fontSize: 12.5, whiteSpace: 'nowrap' }}
          onClick={() => onOpenHub(primary.id)}
        >
          Open Festival Hub
        </button>
      </div>
    </div>
  );
};
