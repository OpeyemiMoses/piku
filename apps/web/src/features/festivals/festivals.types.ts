export type FestivalEventId = 'christmas_2026' | 'new_year_2027';

export interface FestivalCheckInView {
  day: number;
  label: string;
  coins: number;
  itemId?: string;
  itemQty?: number;
  itemName: string | null;
  xp: number;
  claimed: boolean;
}

export interface FestivalQuestView {
  id: string;
  title: string;
  description: string;
  targetCount: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
  canClaim: boolean;
}

export interface FestivalShopOfferView {
  itemId: string;
  name: string;
  description: string;
  category: string;
  priceCoins: number;
  tag: string;
}

export interface FestivalWishEntry {
  id: string;
  wishText: string;
  petReply: string;
  createdAt: string;
}

export interface FestivalEventView {
  id: FestivalEventId;
  name: string;
  tagline: string;
  badgeText: string;
  accentColor: string;
  accentSoft: string;
  startsAt: string;
  endsAt: string;
  totalDays: number;
  status: 'upcoming' | 'active' | 'ended';
  startsInSeconds: number;
  remainingSeconds: number;
  remainingDays: number;
  grandTrophyItemId: string;
  grandTrophyName: string;
  ownsGrandTrophy: boolean;
  grandTrophyQty: number;
  worldLandmarkModelUrl: string;
  worldLandmarkName: string;
  checkIns: FestivalCheckInView[];
  claimedCheckInCount: number;
  claimedToday: boolean;
  canClaimCheckInToday: boolean;
  nextCheckInDay: number | null;
  quests: FestivalQuestView[];
  claimedQuestCount: number;
  shopOffers: FestivalShopOfferView[];
  wishes: FestivalWishEntry[];
}

export interface LiveFestivalsPayload {
  serverTime: string;
  activeEventIds: FestivalEventId[];
  events: FestivalEventView[];
}

export function formatFestivalCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(s / 86_400);
  const hours = Math.floor((s % 86_400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days >= 1) return `${days}d ${hours}h`;
  if (hours >= 1) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}
