import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalSelect, type ModalSelectOption } from '../../shared/components/ModalSelect.tsx';
import { ThreeGiftUnwrapCanvas } from '../../shared/components/ThreeGiftUnwrapCanvas.tsx';
import { CoinValue, GiftIcon, LockIcon, SparkleIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';
import { MASTER_COLLECTION } from '../closet/CollectionEncyclopedia.tsx';
import {
  formatFestivalCountdown,
  type FestivalEventId,
  type FestivalEventView,
  type LiveFestivalsPayload,
} from './festivals.types.ts';

export interface FestivalFriendOption {
  companionId: string;
  companionName: string;
  username?: string | null;
}

export interface FestivalHubModalProps {
  festivals: LiveFestivalsPayload;
  initialEventId?: FestivalEventId;
  companionName: string;
  starCoins: number;
  friends: FestivalFriendOption[];
  busy: boolean;
  onClaimCheckIn: (eventId: FestivalEventId) => Promise<void> | void;
  onClaimQuest: (eventId: FestivalEventId, questId: string) => Promise<void> | void;
  onBuyShopItem: (eventId: FestivalEventId, itemId: string) => Promise<void> | void;
  onSealNewYearWish: (wishText: string) => Promise<void> | void;
  onSendNewYearToast: (recipientCompanionId: string, message: string) => Promise<void> | void;
  onClose: () => void;
}

export const FestivalHubModal: React.FC<FestivalHubModalProps> = ({
  festivals,
  initialEventId,
  companionName,
  starCoins,
  friends,
  busy,
  onClaimCheckIn,
  onClaimQuest,
  onBuyShopItem,
  onSealNewYearWish,
  onSendNewYearToast,
  onClose,
}) => {
  const defaultTab: FestivalEventId =
    initialEventId ??
    festivals.events.find((e) => e.status === 'active')?.id ??
    festivals.events[0]?.id ??
    'christmas_2026';

  const [selectedId, setSelectedId] = useState<FestivalEventId>(defaultTab);
  const [wishText, setWishText] = useState('');
  const [toastFriendId, setToastFriendId] = useState<string>(friends[0]?.companionId ?? '');
  const [toastMsg, setToastMsg] = useState('Happy 2027! Wishing you cozy adventures all year!');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [unwrappingGift, setUnwrappingGift] = useState<{
    title: string;
    subtitle: string;
    modelUrl: string;
    accentHex: string;
  } | null>(null);

  useEffect(() => {
    setElapsedSec(0);
    const id = window.setInterval(() => setElapsedSec((p) => p + 15), 15_000);
    return () => window.clearInterval(id);
  }, [festivals.serverTime]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ev: FestivalEventView | undefined =
    festivals.events.find((e) => e.id === selectedId) ?? festivals.events[0];
  if (!ev) return null;

  const isActive = ev.status === 'active';
  const isUpcoming = ev.status === 'upcoming';
  const remainingSec = Math.max(0, ev.remainingSeconds - elapsedSec);
  const startsInSec = Math.max(0, ev.startsInSeconds - elapsedSec);

  const friendOptions: ModalSelectOption[] = friends.map((f) => ({
    value: f.companionId,
    label: f.companionName,
    subtitle: f.username ? `@${f.username}` : 'Friend companion',
    icon: '🥂',
  }));

  const modal = (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(15, 18, 28, 0.62)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Live Holiday Festivals"
        style={{
          width: '100%',
          maxWidth: 740,
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#FFFFFF',
          borderRadius: 24,
          boxShadow: '0 24px 64px rgba(15, 18, 28, 0.28)',
          border: '1px solid rgba(17, 17, 20, 0.08)',
          padding: 22,
          color: '#171A26',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="section-kicker" style={{ color: ev.accentColor }}>
              Live Seasonal Events Calendar
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: 22, fontWeight: 900, letterSpacing: '-0.02em' }}>
              {ev.name}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>{ev.tagline}</p>
          </div>
          <button
            type="button"
            className="icon-circle"
            onClick={onClose}
            aria-label="Close Festival Hub"
            style={{ flexShrink: 0 }}
          >
            ✕
          </button>
        </div>

        {/* Event Switcher Tabs (Christmas 4d Finale vs New Year 8-Day Festival) */}
        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          {festivals.events.map((item) => {
            const activeTab = item.id === ev.id;
            const itemRem = Math.max(0, item.remainingSeconds - elapsedSec);
            const itemStart = Math.max(0, item.startsInSeconds - elapsedSec);
            const pillText =
              item.status === 'active'
                ? `${item.remainingDays}d left (${formatFestivalCountdown(itemRem)})`
                : item.status === 'upcoming'
                  ? `Starts in ${formatFestivalCountdown(itemStart)}`
                  : 'Ended';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                style={{
                  flex: 1,
                  minWidth: 210,
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: 16,
                  border: activeTab ? `2px solid ${item.accentColor}` : '1.5px solid var(--line)',
                  background: activeTab ? item.accentSoft : '#F8F8FA',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: '#171A26' }}>{item.name}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: item.accentColor }}>{pillText}</div>
                </div>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 900,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: item.status === 'active' ? '#16A34A' : '#171A26',
                    color: '#FFFFFF',
                  }}
                >
                  {item.status === 'active' ? 'LIVE' : item.status === 'upcoming' ? `${item.totalDays} DAYS` : 'ENDED'}
                </span>
              </button>
            );
          })}
        </div>

        {/* 3D Holiday Stocking / Daily Gift Unwrap Stage Overlay */}
        {unwrappingGift && (
          <div
            style={{
              marginTop: 14,
              padding: 16,
              borderRadius: 20,
              background: 'linear-gradient(135deg, #FFFDF7, #FFF3E0)',
              border: `2px solid ${unwrappingGift.accentHex}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="section-kicker" style={{ color: unwrappingGift.accentHex }}>
                  3D Holiday Gift Unwrap
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 900 }}>{unwrappingGift.title}</div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
                  {unwrappingGift.subtitle}
                </div>
              </div>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => setUnwrappingGift(null)}
              >
                Done ✓
              </button>
            </div>
            <ThreeGiftUnwrapCanvas
              rewardModelUrl={unwrappingGift.modelUrl}
              unwrapLabel="Pop Open Holiday Gift!"
              accentHex={unwrappingGift.accentHex}
              autoStart
            />
          </div>
        )}

        {/* Status Countdown & Grand Trophy Banner */}
        <div
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 18,
            background: ev.accentSoft,
            border: `1.5px solid ${ev.id === 'christmas_2026' ? '#F8C5CC' : '#F5D08A'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={getItemThumbnailUrl(ev.grandTrophyItemId)}
              alt={ev.grandTrophyName}
              style={{
                width: 60,
                height: 60,
                objectFit: 'contain',
                background: '#FFFFFF',
                borderRadius: 16,
                padding: 6,
                border: '1px solid rgba(17,17,20,0.08)',
              }}
            />
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, textTransform: 'uppercase', color: ev.accentColor }}>
                Limited Grand 3D Pedestal Trophy
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 900 }}>{ev.grandTrophyName}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                {ev.ownsGrandTrophy
                  ? `Owned (×${ev.grandTrophyQty})! Display on your Pedestal or list spares on the Bazaar.`
                  : `Complete all ${ev.quests.length} Holiday Stamps OR reach Day ${ev.totalDays} Check-In to unlock!`}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>
              {isActive ? 'Time Remaining' : isUpcoming ? 'Launches In' : 'Status'}
            </div>
            <div style={{ fontSize: 18, fontWeight: 900, color: ev.accentColor }}>
              {isActive
                ? formatFestivalCountdown(remainingSec)
                : isUpcoming
                  ? formatFestivalCountdown(startsInSec)
                  : 'Event Retired'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>
              3D World Landmark: <b>{ev.worldLandmarkName}</b>
            </div>
          </div>
        </div>

        {/* Section 1: Daily Check-In Ladder (4 Days Christmas / 8 Days New Year) */}
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div className="section-kicker">
                {ev.id === 'christmas_2026' ? '4-Day Stocking Countdown' : '8-Day New Year Lantern Check-In'}
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 900 }}>
                Daily Gifts ({ev.claimedCheckInCount}/{ev.checkIns.length} Unwrapped)
              </h3>
            </div>
            <button
              type="button"
              className={ev.canClaimCheckInToday ? 'btn-black' : 'btn-mist'}
              disabled={busy || !ev.canClaimCheckInToday}
              style={{ padding: '9px 15px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={async () => {
                const nextReward = ev.checkIns.find((c) => c.day === ev.nextCheckInDay);
                await onClaimCheckIn(ev.id);
                if (nextReward) {
                  const matched = nextReward.itemId
                    ? MASTER_COLLECTION.find(
                        (m) => m.id === nextReward.itemId || m.inventoryIds.includes(nextReward.itemId!),
                      )
                    : null;
                  setUnwrappingGift({
                    title: `${ev.name} · ${nextReward.label}`,
                    subtitle: nextReward.itemName
                      ? `+${nextReward.coins} Star Coins & ${nextReward.itemQty ?? 1}× ${nextReward.itemName}!`
                      : `+${nextReward.coins} Star Coins & +${nextReward.xp} XP!`,
                    modelUrl: matched?.modelUrl ?? '/models/PIKU_ITEM_GOLD_COIN_V01.glb',
                    accentHex: ev.accentColor,
                  });
                }
              }}
            >
              {ev.canClaimCheckInToday ? (
                <>
                  <GiftIcon size={14} /> Unwrap Day {ev.nextCheckInDay} Gift
                </>
              ) : isUpcoming ? (
                <>
                  <LockIcon size={13} /> Opens Jan 1
                </>
              ) : ev.claimedToday ? (
                'Today’s Gift Unwrapped ✓'
              ) : (
                'All Gifts Unwrapped ✓'
              )}
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
              gap: 8,
              marginTop: 10,
            }}
          >
            {ev.checkIns.map((day) => {
              const isNext = !day.claimed && day.day === ev.nextCheckInDay && isActive && !ev.claimedToday;
              return (
                <div
                  key={day.day}
                  style={{
                    padding: 10,
                    borderRadius: 14,
                    border: day.claimed
                      ? '1.5px solid #86EFAC'
                      : isNext
                        ? `2px solid ${ev.accentColor}`
                        : '1px solid var(--line)',
                    background: day.claimed ? '#F0FDF4' : isNext ? ev.accentSoft : '#FAFAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 900, color: day.claimed ? '#15803D' : '#171A26' }}>
                      Day {day.day}
                    </span>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: day.claimed ? '#15803D' : 'var(--muted)' }}>
                      {day.claimed ? '✓ Claimed' : isNext ? 'Ready!' : `+${day.xp} XP`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    {day.itemId && (
                      <img
                        src={getItemThumbnailUrl(day.itemId)}
                        alt={day.itemName ?? ''}
                        style={{ width: 26, height: 26, objectFit: 'contain' }}
                      />
                    )}
                    <div style={{ fontSize: 11.5, fontWeight: 800, lineHeight: 1.25 }}>
                      <CoinValue amount={day.coins} size={12} />
                      {day.itemName && (
                        <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>
                          +{day.itemQty ?? 1} {day.itemName}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Holiday Event Stamps / Quests */}
        <div style={{ marginTop: 20 }}>
          <div className="section-kicker">
            Event Stamps ({ev.claimedQuestCount}/{ev.quests.length} Completed)
          </div>
          <h3 style={{ margin: '2px 0 10px', fontSize: 16, fontWeight: 900 }}>
            Complete All 4 Stamps to Earn the {ev.grandTrophyName}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {ev.quests.map((q) => (
              <div
                key={q.id}
                style={{
                  padding: '11px 14px',
                  borderRadius: 14,
                  border: q.claimed ? '1.5px solid #86EFAC' : '1px solid var(--line)',
                  background: q.claimed ? '#F0FDF4' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 900 }}>
                    {q.title}{' '}
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--muted)' }}>
                      ({q.progress}/{q.targetCount})
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{q.description}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, marginTop: 4, display: 'inline-flex', gap: 8 }}>
                    <CoinValue amount={q.rewardCoins} size={12} />
                    <span style={{ color: '#4F46E5' }}>+{q.rewardXp} XP</span>
                  </div>
                </div>
                <button
                  type="button"
                  className={q.canClaim ? 'btn-black' : 'btn-mist'}
                  disabled={busy || !q.canClaim}
                  style={{ padding: '8px 14px', fontSize: 12 }}
                  onClick={() => void onClaimQuest(ev.id, q.id)}
                >
                  {q.claimed ? 'Stamped ✓' : q.canClaim ? 'Claim Stamp' : isUpcoming ? 'Starts Jan 1' : `${q.progress}/${q.targetCount}`}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: New Year 2027 Special Rituals (Wishing Capsule + Happy 2027 Friend Toast) */}
        {ev.id === 'new_year_2027' && (
          <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 16, border: '1.5px solid #F5D08A', background: '#FFFDF5' }}>
              <div className="section-kicker" style={{ color: '#B45309' }}>
                <SparkleIcon size={12} /> 2027 Wishing Capsule
              </div>
              <h4 style={{ margin: '3px 0 4px', fontSize: 14.5, fontWeight: 900 }}>
                Seal a New Year Wish with {companionName}
              </h4>
              <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--muted)' }}>
                Pins a special 2027 Wishing Capsule page directly into {companionName}’s Diary and long-term memory.
              </p>
              <textarea
                rows={2}
                value={wishText}
                disabled={busy || !isActive}
                onChange={(e) => setWishText(e.target.value)}
                placeholder={isActive ? 'My wish for 2027 is...' : 'Unlocks automatically on Jan 1, 2027!'}
                style={{
                  width: '100%',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  padding: '8px 10px',
                  fontSize: 12.5,
                  resize: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                className={isActive ? 'btn-black' : 'btn-mist'}
                disabled={busy || !isActive || wishText.trim().length < 3}
                style={{ marginTop: 8, width: '100%', padding: '9px 12px', fontSize: 12.5 }}
                onClick={async () => {
                  const text = wishText.trim();
                  if (!text) return;
                  await onSealNewYearWish(text);
                  setWishText('');
                }}
              >
                {isActive ? 'Seal 2027 Wish in Diary' : 'Opens Jan 1, 2027'}
              </button>
              {ev.wishes.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(180,83,9,0.16)' }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#B45309' }}>Sealed Wish:</div>
                  <div style={{ fontSize: 12, fontWeight: 700, marginTop: 2 }}>“{ev.wishes[0].wishText}”</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{ev.wishes[0].petReply}</div>
                </div>
              )}
            </div>

            <div style={{ padding: 14, borderRadius: 16, border: '1.5px solid #F5D08A', background: '#FFFDF5' }}>
              <div className="section-kicker" style={{ color: '#B45309' }}>
                Community Celebration
              </div>
              <h4 style={{ margin: '3px 0 4px', fontSize: 14.5, fontWeight: 900 }}>
                Raise a “Happy 2027!” Friend Toast
              </h4>
              <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--muted)' }}>
                Send a festive toast to a friend! Both of you receive <CoinValue amount={12} size={12} /> and a live notification.
              </p>
              {friendOptions.length > 0 ? (
                <>
                  <ModalSelect
                    value={toastFriendId}
                    options={friendOptions}
                    disabled={busy || !isActive}
                    kicker="New Year Toast"
                    title="Pick a Friend to Toast"
                    placeholder="Choose a friend..."
                    onChange={(val) => setToastFriendId(val)}
                  />
                  <input
                    type="text"
                    value={toastMsg}
                    disabled={busy || !isActive}
                    onChange={(e) => setToastMsg(e.target.value)}
                    maxLength={160}
                    style={{
                      width: '100%',
                      marginTop: 8,
                      borderRadius: 12,
                      border: '1px solid var(--line)',
                      padding: '8px 10px',
                      fontSize: 12.5,
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    className={isActive ? 'btn-black' : 'btn-mist'}
                    disabled={busy || !isActive || !toastFriendId}
                    style={{ marginTop: 8, width: '100%', padding: '9px 12px', fontSize: 12.5 }}
                    onClick={() => void onSendNewYearToast(toastFriendId, toastMsg)}
                  >
                    {isActive ? 'Send Happy 2027 Toast (+12 Coins)' : 'Opens Jan 1, 2027'}
                  </button>
                </>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--muted)', padding: '10px 0' }}>
                  Add a friend in the Friends tab to send them a Happy 2027 Toast!
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section 4: Limited-Time Event Shop */}
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div>
              <div className="section-kicker">Retires When Event Ends</div>
              <h3 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 900 }}>Limited Festival Stall</h3>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 800 }}>
              Balance: <CoinValue amount={starCoins} size={13} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {ev.shopOffers.map((offer) => {
              const canAfford = starCoins >= offer.priceCoins;
              return (
                <div
                  key={offer.itemId}
                  style={{
                    padding: 12,
                    borderRadius: 16,
                    border: '1px solid var(--line)',
                    background: '#FAFAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={getItemThumbnailUrl(offer.itemId)}
                      alt={offer.name}
                      style={{
                        width: 44,
                        height: 44,
                        objectFit: 'contain',
                        background: '#FFFFFF',
                        borderRadius: 12,
                        padding: 4,
                        border: '1px solid rgba(17,17,20,0.06)',
                      }}
                    />
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', color: ev.accentColor }}>
                        {offer.tag}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 900 }}>{offer.name}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.35 }}>{offer.description}</div>
                  <button
                    type="button"
                    className={isActive && canAfford ? 'btn-black' : 'btn-mist'}
                    disabled={busy || !isActive || !canAfford}
                    style={{ padding: '8px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    onClick={() => void onBuyShopItem(ev.id, offer.itemId)}
                  >
                    {isUpcoming ? (
                      <>
                        <LockIcon size={12} /> Opens Jan 1
                      </>
                    ) : (
                      <>
                        Buy · <CoinValue amount={offer.priceCoins} size={12} />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
