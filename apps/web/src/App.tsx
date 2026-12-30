import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch, getStoredToken, setStoredToken } from './shared/lib/api-client.ts';
import { AuthScreen } from './features/auth/AuthScreen.tsx';
import { EggIncubatorScreen } from './features/egg/EggIncubatorScreen.tsx';
import { NotificationDrawerModal } from './features/notifications/NotificationDrawerModal.tsx';
import { ChatPanel, type ChatSemanticHit } from './features/chat/ChatPanel.tsx';
import { ClosetPanel, type ClosetSubTab } from './features/closet/ClosetPanel.tsx';
import { ExplorePanel } from './features/explore/ExplorePanel.tsx';
import {
  FriendsPanel,
  type ActiveHomeVisitorItem,
  type FriendHomeVisitState,
  type FriendRequestItem,
  type PlayerSearchHit,
  type VisitChatState,
  type WorldMeetupItem,
} from './features/friends/FriendsPanel.tsx';
import { OwnerChatModal, type OwnerChatContact } from './features/friends/OwnerChatModal.tsx';
import { GiftExchangeModal } from './features/friends/GiftExchangeModal.tsx';
import { GiftUnwrapModal, type ReceivedGiftDelivery } from './features/friends/GiftUnwrapModal.tsx';
import type { BazaarDataView } from './features/closet/PlayerBazaarPanel.tsx';
import { TradeOfferModal } from './features/friends/TradeOfferModal.tsx';
import {
  GrowthWishesCard,
  type CraftRecipeItem,
  type DailyWishItem,
  type GrowthInfo,
} from './features/workshop/WorkshopPanel.tsx';
import { PetMechanicsCard, type MechanicsSheetView } from './features/home/PetMechanicsCard.tsx';
import {
  type BoxVaultStatusView,
  type DeepgramVoiceStatusView,
  type MemoryBrainStatusView,
  type WorkosIdentityStatusView,
} from './features/lab/SpriteLabPanel.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';
import {
  BellIcon,
  CoinIcon,
  CoinValue,
  HomeReturnIcon,
  MailInboxIcon,
  SettingsGearIcon,
} from './shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from './shared/lib/item-icons.ts';
import {
  playModeledCompanionSpeech,
  stopCompanionSpeech,
  type SpeakResponsePayload,
} from './shared/lib/pet-voice.ts';
import { BottomDock, type DockTabKey } from './features/navigation/BottomDock.tsx';
import {
  ThreeStage,
  type ActiveVehicleUiState,
  type ExploreCameraPreset,
  type HomeInteractKind,
  type NearbyWorldTarget,
  type OwnedDiningFood,
  type SanctuaryChoreography,
} from './features/stage/ThreeStage.tsx';
import { VirtualJoystick } from './shared/components/VirtualJoystick.tsx';
import { WorldMiniGameModal, isInteractiveActivity } from './features/explore/WorldMiniGameModal.tsx';
import { PartnerPlaceModal } from './features/partners/PartnerPlaceModal.tsx';
import type { PartnerPlaceSpec } from './features/partners/partner-worlds.constants.ts';
import { CatchUpModal, type CatchUpPayload } from './features/home/CatchUpModal.tsx';
import { VoiceCommandOverlay, type VoiceCommandAction } from './features/voice/VoiceCommandOverlay.tsx';
import type { AccountSettingsState } from './features/settings/settings.types.ts';
import {
  AdventureKitDock,
  AdventureUnpackModal,
  PhotoPostcardModal,
  type OutingBagItem,
} from './features/explore/AdventureKitOverlay.tsx';
import { FantasyDiaryBook } from './features/diary/FantasyDiaryBook.tsx';
import { CollectionEncyclopedia, MASTER_COLLECTION } from './features/closet/CollectionEncyclopedia.tsx';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from './shared/lib/photo-renderer.ts';
import {
  getAmbienceVolume,
  getSfxVolume,
  isAmbienceEnabled,
  isSfxEnabled,
  pikuSfx,
  setAmbienceEnabled,
  setAmbienceVolume,
  setAudioEnvironment,
  setSfxEnabled,
  setSfxVolume,
} from './shared/lib/audio-engine.ts';
import {
  describeWeatherShift,
  INDOOR_DESTINATIONS,
  pickRandomWeatherForDestination,
  WEATHER_OPTIONS,
  type WeatherMode,
  type WorldSocialPropSpec,
} from './features/stage/social-world.constants.ts';
import type { WorldInteractableSpec } from './features/stage/world-landmarks.ts';
import {
  DEST_THEME,
  HOME_DECOR_THEMES,
  SPECIES_CATALOGUE,
  generateRandomWorldSession,
  getAdventureKitLoadout,
  getHomeRoomConfig,
  getOutfitOption,
  getRecommendedKitForDestination,
  getSpecies,
  resolveSpeciesForPresence,
  type AdventureKitToolSpec,
  type OutfitStateId,
  type WorldDigSpotSpec,
  type WorldNpcSpec,
  type WorldPickupSpec,
} from './features/stage/models.constants.ts';

type Tab = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends' | 'settings';

const SPECIES_KEY = 'piku_selected_species_v1';
const OUTFIT_KEY_PREFIX = 'piku_outfit_state_v1_';

function loadSavedSpecies(): string {
  return localStorage.getItem(SPECIES_KEY) || 'easter_bunny';
}

function loadSavedOutfit(slug: string): OutfitStateId {
  const val = localStorage.getItem(OUTFIT_KEY_PREFIX + slug) as OutfitStateId | null;
  if (val && ['bare', 'hat', 'top', 'bottoms', 'full'].includes(val)) return val;
  // Freshly hatched companions always start bare (natural fur/coat) until dressed in the Closet!
  return 'bare';
}

const OUTFIT_ICONS: Record<OutfitStateId, string> = {
  bare: '🌿',
  hat: '👑',
  top: '🧥',
  bottoms: '👟',
  full: '✨',
};

const FOOD_MODEL_FALLBACK_BY_ID: Record<string, string> = {
  food_honey_apple: '/models/PIKU_FOOD_HONEY_APPLE_V01.glb',
  food_frosted_donut: '/models/PIKU_FOOD_DONUT_V01.glb',
  food_berry_smoothie: '/models/PIKU_FOOD_SMOOTHIE_V01.glb',
  food_starlight_cupcake: '/models/PIKU_FOOD_CUPCAKE_V01.glb',
  food_pancake_stack: '/models/PIKU_FOOD_PANCAKE_STACK_V01.glb',
  food_ramen_bowl: '/models/PIKU_FOOD_RAMEN_BOWL_V01.glb',
  food_berry_pie: '/models/PIKU_FOOD_BERRY_PIE_V01.glb',
  food_crafted_apple_tart: '/models/PIKU_CRAFT_APPLE_TART_V01.glb',
  food_crafted_forest_cocoa: '/models/PIKU_CRAFT_FOREST_COCOA_V01.glb',
  food_crafted_starlight_elixir: '/models/PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb',
  item_berry_tart: '/models/PIKU_CRAFT_APPLE_TART_V01.glb',
};

function resolveFoodAssetUrl(itemDefId?: string, assetId?: string | null): string | null {
  if (assetId && assetId.startsWith('PIKU_')) {
    return `/models/${assetId}.glb`;
  }
  if (itemDefId && FOOD_MODEL_FALLBACK_BY_ID[itemDefId]) {
    return FOOD_MODEL_FALLBACK_BY_ID[itemDefId];
  }
  return null;
}

function formatFoodPerks(boost?: Record<string, number> | null): string {
  if (!boost) return '';
  const labels: Record<string, string> = {
    hunger: 'Hunger',
    comfort: 'Comfort',
    energy: 'Energy',
    stimulation: 'Fun',
    rest: 'Rest',
    social: 'Social',
  };
  const parts = Object.entries(boost)
    .filter(([, v]) => typeof v === 'number' && v > 0)
    .map(([k, v]) => `+${Math.round(v)} ${labels[k] ?? k}`);
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
}

export function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [showMeadowPreview, setShowMeadowPreview] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const [egg, setEgg] = useState<any>(null);
  const [companion, setCompanion] = useState<any>(null);
  const [companionNameInput, setCompanionNameInput] = useState('Mochi');

  const [selectedSpecies, setSelectedSpecies] = useState<string>(loadSavedSpecies);
  const [outfitState, setOutfitState] = useState<OutfitStateId>(() => loadSavedOutfit(loadSavedSpecies()));
  const [choreo, setChoreo] = useState<SanctuaryChoreography>('idle');
  const [choreoKey, setChoreoKey] = useState(0);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [hatchSequence, setHatchSequence] = useState<'idle' | 'hatching' | 'revealed'>('idle');
  const [hatchedPetName, setHatchedPetName] = useState<string>('');
  const [speechOverride, setSpeechOverride] = useState<string | null>(null);
  const [suggestedCare, setSuggestedCare] = useState<'feed' | 'play' | 'rest' | 'comfort' | 'explore' | null>(null);
  const [catchUpData, setCatchUpData] = useState<CatchUpPayload | null>(null);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const catchUpAutoShownRef = useRef(false);
  const [shopItems, setShopItems] = useState<any[]>([]);
  const [ballTossKey, setBallTossKey] = useState(0);
  const [activeFoodAssetUrl, setActiveFoodAssetUrl] = useState<string | null>(null);
  const [homeDecorThemeId, setHomeDecorThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem('piku_home_decor_theme_v1') || 'default';
    } catch {
      return 'default';
    }
  });
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
  const [sfxVol, setSfxVol] = useState<number>(() => getSfxVolume());
  const [ambienceOn, setAmbienceOn] = useState<boolean>(() => isAmbienceEnabled());
  const [ambVol, setAmbVol] = useState<number>(() => getAmbienceVolume());
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('piku_captions_enabled');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [voiceControlEnabled, setVoiceControlEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('piku_voice_control_enabled');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [voiceLanguage, setVoiceLanguage] = useState<string>(() => {
    try {
      return window.localStorage.getItem('piku_voice_language') || 'multi';
    } catch {
      return 'multi';
    }
  });
  const [accountInfo, setAccountInfo] = useState<{ email: string; displayName: string; username: string }>({
    email: '',
    displayName: '',
    username: '',
  });
  const [accountSettings, setAccountSettings] = useState<AccountSettingsState>({
    presenceVisibility: 'public',
    notificationsEnabled: true,
    diaryNotifications: true,
    socialNotifications: true,
  });
  const [reportTarget, setReportTarget] = useState<{ companionId: string; companionName: string } | null>(null);
  const [reportReason, setReportReason] = useState('Inappropriate companion name or behavior');
  const [inspectedBubble, setInspectedBubble] = useState<{
    title: string;
    iconUrl: string;
    emoji: string;
    badge: string;
  } | null>(null);
  const [activeMiniGame, setActiveMiniGame] = useState<WorldInteractableSpec | null>(null);

  const [tab, setTab] = useState<Tab>('home');
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dockBtnRefs = useRef<Partial<Record<DockTabKey, HTMLButtonElement | null>>>({});
  const [dockPill, setDockPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const [destinations, setDestinations] = useState<any[]>([]);
  const [kits, setKits] = useState<any[]>([]);
  const [adventures, setAdventures] = useState<any[]>([]);
  const [diaries, setDiaries] = useState<any[]>([]);

  const syncDockPill = useCallback(() => {
    const dockEl = dockRef.current;
    const activeKey: DockTabKey = tab === 'settings' ? 'home' : tab;
    const btnEl = dockBtnRefs.current[activeKey];
    if (!dockEl || !btnEl) return;
    setDockPill({
      left: btnEl.offsetLeft,
      width: btnEl.offsetWidth,
      ready: true,
    });
  }, [tab]);

  const unreadDiaries = useMemo(() => diaries.filter((d) => !d.read_at).length, [diaries]);

  useLayoutEffect(() => {
    syncDockPill();
  }, [syncDockPill, companion?.profile?.id, diaries.length, unreadDiaries]);

  useEffect(() => {
    const onResize = () => syncDockPill();
    window.addEventListener('resize', onResize);
    const tId = window.setTimeout(syncDockPill, 60);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(tId);
    };
  }, [syncDockPill]);
  const [messages, setMessages] = useState<any[]>([]);
  const [memories, setMemories] = useState<any[]>([]);
  const [traces, setTraces] = useState<any[]>([]);
  const [inventory, setInventory] = useState<{ items: any[]; catalogue: Record<string, any> }>({
    items: [],
    catalogue: {},
  });
  const [placements, setPlacements] = useState<any[]>([]);
  const [presence, setPresence] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [encounters, setEncounters] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [connectorCalls, setConnectorCalls] = useState<any[]>([]);
  const [memoryBrainStatus, setMemoryBrainStatus] = useState<MemoryBrainStatusView | null>(null);
  const [lastSemanticHits, setLastSemanticHits] = useState<ChatSemanticHit[]>([]);
  const [lastRecallSource, setLastRecallSource] = useState<'pinecone' | 'local_semantic' | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<DeepgramVoiceStatusView | null>(null);
  const [boxVaultStatus, setBoxVaultStatus] = useState<BoxVaultStatusView | null>(null);
  const [workosStatus, setWorkosStatus] = useState<WorkosIdentityStatusView | null>(null);
  const [mechanicsSheet, setMechanicsSheet] = useState<MechanicsSheetView | null>(null);
  const [bazaarData, setBazaarData] = useState<BazaarDataView | null>(null);
  const [unopenedGifts, setUnopenedGifts] = useState<ReceivedGiftDelivery[]>([]);
  const [activeUnwrapGift, setActiveUnwrapGift] = useState<ReceivedGiftDelivery | null>(null);
  const [workosAuthKitUrl, setWorkosAuthKitUrl] = useState<string | null>(null);
  const [autoSpeakChat, setAutoSpeakChat] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // Pick up WorkOS AuthKit OAuth redirect token cleanly and fetch AuthKit availability when logged out
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const wkToken = params.get('workos_token');
    if (wkToken) {
      setStoredToken(wkToken);
      setToken(wkToken);
      setAuthModalOpen(false);
      setShowMeadowPreview(false);
      params.delete('workos_token');
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
      showNotice('Signed in securely with WorkOS AuthKit!');
      return;
    }
    if (!token) {
      apiFetch('/api/auth/workos/config', { token: null })
        .then((res: any) => setWorkosAuthKitUrl(res?.authKitUrl ?? null))
        .catch(() => setWorkosAuthKitUrl(null));
    }
  }, [token]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const notifReadEpochRef = useRef(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [visitingHome, setVisitingHome] = useState<FriendHomeVisitState | null>(null);
  const [visitChat, setVisitChat] = useState<VisitChatState | null>(null);
  const visitChatRoundRef = useRef<number>(0);
  const visitChatTimersRef = useRef<number[]>([]);
  const visitingHostSpec = useMemo<WorldNpcSpec | null>(() => {
    if (!visitingHome) return null;
    const sp = resolveSpeciesForPresence({
      companionId: visitingHome.companionId,
      companionName: visitingHome.companionName,
      speciesId: visitingHome.speciesId,
      destinationId: 'home',
    });
    const hostOutfit = getOutfitOption(
      sp.slug,
      (visitingHome.activeOutfitState as OutfitStateId) ?? 'bare',
    );
    return {
      id: `host_${visitingHome.companionId}`,
      companionId: visitingHome.companionId,
      speciesSlug: sp.slug,
      name: visitingHome.companionName,
      modelUrl: hostOutfit.modelUrl,
      pos: [1.05, -0.35],
      greeting: 'Welcome to my home!! Make yourself cozy!',
    };
  }, [visitingHome]);
  const [giftTarget, setGiftTarget] = useState<{ companionId: string; companionName: string } | null>(null);
  const [activeRest, setActiveRest] = useState<{ active: boolean; kind: 'tent' | 'bed' | null }>({
    active: false,
    kind: null,
  });
  const [restPulseCount, setRestPulseCount] = useState(0);
  const lastRestApiSyncRef = useRef<number>(0);

  const [advDest, setAdvDest] = useState('forest');
  const [stageDestOverride, setStageDestOverride] = useState<string | null>(null);
  const [stageFullscreen, setStageFullscreen] = useState(false);
  const [mobileLandscapeFallback, setMobileLandscapeFallback] = useState(false);
  const [worldSessions, setWorldSessions] = useState<
    Record<string, { npcs: WorldNpcSpec[]; pickups: WorldPickupSpec[]; digSpots: WorldDigSpotSpec[] }>
  >({});
  const [foundPickups, setFoundPickups] = useState<Array<WorldPickupSpec & { destId: string }>>([]);
  const [metFriends, setMetFriends] = useState<Array<WorldNpcSpec & { destId: string }>>([]);
  const [dpadVec, setDpadVec] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [autoExplore, setAutoExplore] = useState(false);
  const [interactKey, setInteractKey] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<ExploreCameraPreset>('explorer');
  const [cameraPresetKey, setCameraPresetKey] = useState(0);
  const [nearbyTarget, setNearbyTarget] = useState<NearbyWorldTarget>({
    kind: null,
    label: 'Track Nearest',
    emoji: '🧭',
  });
  const stageCardRef = useRef<HTMLDivElement | null>(null);
  const petTapIdxRef = useRef<Record<string, number>>({});
  const [advKit, setAdvKit] = useState('kit_forest_explorer');
  const [advObjective, setAdvObjective] = useState('Follow the mossy trail and see what turns up');
  const [outingBag, setOutingBag] = useState<OutingBagItem[]>([]);
  const [lastBagAdded, setLastBagAdded] = useState<OutingBagItem | null>(null);
  const [unpackModalItems, setUnpackModalItems] = useState<OutingBagItem[] | null>(null);
  const [kitToolTrigger, setKitToolTrigger] = useState<{
    key: number;
    toolId: string;
    toolName: string;
    modelUrl?: string;
    actionType: string;
  } | null>(null);
  const [kitLanternActive, setKitLanternActive] = useState(false);
  const [kitDeployedCount, setKitDeployedCount] = useState(0);
  const [cameraFlashKey, setCameraFlashKey] = useState(0);
  const [postcardDataUrl, setPostcardDataUrl] = useState<string | null>(null);
  const [shelfShowcaseOpen, setShelfShowcaseOpen] = useState(false);
  const [closetModalOpen, setClosetModalOpen] = useState(false);
  const [bookshelfModalOpen, setBookshelfModalOpen] = useState(false);
  const [exploreModalOpen, setExploreModalOpen] = useState(false);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [closetSubTab, setClosetSubTab] = useState<ClosetSubTab>('wardrobe');
  const [wishes, setWishes] = useState<DailyWishItem[]>([]);
  const [growth, setGrowth] = useState<GrowthInfo>({
    xp: 0,
    stage: 'baby',
    nextThreshold: 100,
    careStreakDays: 1,
  });
  const [craftRecipes, setCraftRecipes] = useState<CraftRecipeItem[]>([]);
  const [trades, setTrades] = useState<any[]>([]);
  const [tradeTarget, setTradeTarget] = useState<{ companionId: string; companionName: string } | null>(null);
  const [homeZone, setHomeZone] = useState<'room' | 'yard'>('room');
  const [displayPedestalItemId, setDisplayPedestalItemId] = useState<string | null>(null);
  const [activeSeason, setActiveSeason] = useState<string>('auto');
  const [wallPhotos, setWallPhotos] = useState<CompanionPhotoRecord[]>([]);
  const [viewedWallPhoto, setViewedWallPhoto] = useState<CompanionPhotoRecord | null>(null);
  const [activeVehicle, setActiveVehicle] = useState<ActiveVehicleUiState | null>(null);
  const [vehicleAltDelta, setVehicleAltDelta] = useState(0);
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('auto');
  const [noticeboardOpen, setNoticeboardOpen] = useState<WorldSocialPropSpec | null>(null);
  const [activePartnerPlace, setActivePartnerPlace] = useState<PartnerPlaceSpec | null>(null);
  const [partnerFirstVisitAward, setPartnerFirstVisitAward] = useState<{
    id: string;
    name: string;
    earnedCoins: number;
  } | null>(null);
  const [noticeNoteInput, setNoticeNoteInput] = useState('');
  const [boardNotes, setBoardNotes] = useState<
    Array<{
      id: string;
      destinationId: string;
      authorPetName: string;
      authorOwnerName: string;
      text: string;
      color: string;
      likesCount: number;
      likedByMe: boolean;
      isMine: boolean;
      createdAt: string;
    }>
  >([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [friendRequests, setFriendRequests] = useState<{
    incoming: FriendRequestItem[];
    outgoing: FriendRequestItem[];
  }>({ incoming: [], outgoing: [] });
  const [meetups, setMeetups] = useState<WorldMeetupItem[]>([]);
  const [ownerChatOpen, setOwnerChatOpen] = useState(false);
  const [ownerChatTarget, setOwnerChatTarget] = useState<OwnerChatContact | null>(null);
  const [ownerChatInitialMode, setOwnerChatInitialMode] = useState<'dm' | 'world'>('dm');
  const [ownerUnreadCount, setOwnerUnreadCount] = useState(0);
  const [livePeers, setLivePeers] = useState<
    Array<{
      companionId: string;
      companionName: string;
      speciesId: string;
      ownerUserId: string;
      ownerName: string;
      petHandle: string;
      destinationId: string;
      x: number;
      z: number;
      yaw: number;
      animationClip: string;
      outfitState: string;
      isOnline: boolean;
      isFriend: boolean;
    }>
  >([]);
  const playerPoseRef = useRef<{ x: number; z: number; yaw: number; animationClip: string }>({
    x: 0,
    z: 0.4,
    yaw: 0.42,
    animationClip: 'idle',
  });
  const [teleportSpot, setTeleportSpot] = useState<{ key: number; x: number; z: number } | null>(null);
  const [inspectedWorldPeer, setInspectedWorldPeer] = useState<WorldNpcSpec | null>(null);
  const activityCooldownsRef = useRef<Record<string, number>>({});
  const [activeHomeVisitors, setActiveHomeVisitors] = useState<ActiveHomeVisitorItem[]>([]);
  const homeVisitorSpecs = useMemo<WorldNpcSpec[]>(() => {
    if (visitingHome || activeHomeVisitors.length === 0) return [];
    return activeHomeVisitors.map((v, idx) => {
      const sp = resolveSpeciesForPresence({
        companionId: v.visitorCompanionId,
        companionName: v.visitorName,
        speciesId: v.visitorSpeciesId,
        destinationId: 'home',
      });
      const outfit = getOutfitOption(sp.slug, (v.visitorOutfitState as OutfitStateId) ?? 'bare');
      return {
        id: `guest_${v.visitId}`,
        companionId: v.visitorCompanionId,
        speciesSlug: sp.slug,
        name: v.visitorName,
        modelUrl: outfit.modelUrl,
        pos: [v.x || (-1.15 + idx * 1.4), v.z || (1.15 + idx * 0.35)],
        greeting: `Hi!! ${v.visitorName} came over to visit your cozy home!`,
        ownerUserId: v.visitorUserId,
        ownerName: v.visitorOwnerName,
        petHandle: v.visitorUsername ? `@${v.visitorUsername}` : v.visitorName,
        isOnline: true,
      };
    });
  }, [visitingHome, activeHomeVisitors]);
  const [chatInput, setChatInput] = useState('');
  const [simMinutes, setSimMinutes] = useState(90);

  const speciesInfo = getSpecies(selectedSpecies);
  const currentOutfitOption = getOutfitOption(selectedSpecies, outfitState);

  const showNotice = useCallback((text: string, error = false) => {
    setNotice({ text, error });
    window.clearTimeout((window as any).__pikuToast);
    (window as any).__pikuToast = window.setTimeout(() => setNotice(null), 3600);
  }, []);

  const triggerChoreo = useCallback((next: SanctuaryChoreography, line?: string) => {
    setChoreo(next);
    setChoreoKey((k) => k + 1);
    if (line) {
      setSpeechOverride(line);
      window.clearTimeout((window as any).__pikuSpeech);
      (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
    }
  }, []);

  const selectOutfitState = useCallback(
    (stateId: OutfitStateId) => {
      setOutfitState(stateId);
      localStorage.setItem(OUTFIT_KEY_PREFIX + selectedSpecies, stateId);
      const sp = getSpecies(selectedSpecies);
      const opt = getOutfitOption(selectedSpecies, stateId);
      pikuSfx.cloth();
      // Putting on clothes does a proud friendly wave, not a jump!
      triggerChoreo('wave', sp.defaultLines.outfit);
      showNotice(`Equipped: ${opt.label}`);
      apiFetch('/api/companion/outfit', {
        method: 'PATCH',
        body: { outfitState: stateId },
      }).catch(() => {
        // best-effort server outfit sync
      });
    },
    [selectedSpecies, showNotice, triggerChoreo],
  );

  const selectHomeDecorTheme = useCallback(
    (themeId: string, label: string) => {
      setHomeDecorThemeId(themeId);
      try {
        localStorage.setItem('piku_home_decor_theme_v1', themeId);
      } catch {
        // ignore storage errors
      }
      pikuSfx.tap();
      showNotice(`🎨 Room Style: ${label}`);
      apiFetch('/api/account/settings', {
        method: 'PATCH',
        body: { homeDecorTheme: themeId },
      }).catch(() => {
        // best-effort persistence
      });
    },
    [showNotice],
  );

  // Track real browser connectivity so online-only multiplayer, Bazaar, chat & cloud features pause cleanly offline
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showNotice('Back online! Live worlds, friends, and cloud sync reconnected.');
    };
    const onOffline = () => {
      setIsOnline(false);
      setLivePeers([]);
      setActiveHomeVisitors([]);
      setOwnerChatOpen(false);
      showNotice('Offline mode: multiplayer, Bazaar, friend visits, and cloud features are paused until you reconnect.', true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showNotice]);

  const requireOnline = useCallback(
    (featureLabel: string): boolean => {
      if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        setIsOnline(false);
        showNotice(`${featureLabel} requires an internet connection.`, true);
        return false;
      }
      return true;
    },
    [isOnline, showNotice],
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      notifReadEpochRef.current += 1;
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, status: 'read', read_at: nowIso } : n)),
      );
      setUnreadNotifs((c) => Math.max(0, c - 1));
      try {
        await apiFetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST', token });
      } catch {
        // ignore
      }
    },
    [token],
  );

  const markAllNotificationsRead = useCallback(async () => {
    notifReadEpochRef.current += 1;
    const nowIso = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, status: 'read', read_at: n.read_at || nowIso })));
    setUnreadNotifs(0);
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST', token });
    } catch {
      // ignore
    }
  }, [token]);

  const clearReadNotifications = useCallback(async () => {
    notifReadEpochRef.current += 1;
    setNotifications((prev) => prev.filter((n) => n.status !== 'read' && !n.read_at));
    try {
      await apiFetch('/api/notifications/read', { method: 'DELETE', token });
    } catch {
      // ignore
    }
  }, [token]);

  const markDiaryRead = useCallback(async (entryId: string) => {
    const now = new Date().toISOString();
    setDiaries((prev) =>
      prev.map((d) => (d.id === entryId && !d.read_at ? { ...d, read_at: now } : d)),
    );
    try {
      await apiFetch(`/api/diary/${encodeURIComponent(entryId)}/read`, { method: 'POST' });
    } catch {
      // ignore
    }
  }, []);

  const markAllDiariesRead = useCallback(async () => {
    const now = new Date().toISOString();
    setDiaries((prev) => prev.map((d) => (d.read_at ? d : { ...d, read_at: now })));
    showNotice('All diary pages marked as read!');
    try {
      await apiFetch('/api/diary/read-all', { method: 'POST' });
    } catch {
      // ignore
    }
  }, [showNotice]);

  // Visual energy & comfort recovery feedback + stateful rest sync when curled up in Tent or Bed!
  useEffect(() => {
    if (!activeRest.active) {
      setRestPulseCount(0);
      return;
    }
    const now = Date.now();
    if (now - lastRestApiSyncRef.current > 15_000) {
      lastRestApiSyncRef.current = now;
      apiFetch('/api/companion/interact', {
        method: 'POST',
        body: { type: 'rest' },
      })
        .then((res: any) => {
          if (res?.snapshot) {
            setCompanion((prev: any) => (prev ? { ...prev, ...res.snapshot } : prev));
          }
        })
        .catch(() => {
          // non-blocking rest sync
        });
    }
    const iv = window.setInterval(() => {
      setRestPulseCount((c) => c + 1);
    }, 3200);
    return () => window.clearInterval(iv);
  }, [activeRest.active, activeRest.kind]);

  const clearVisitChatTimers = useCallback(() => {
    for (const id of visitChatTimersRef.current) window.clearTimeout(id);
    visitChatTimersRef.current = [];
  }, []);

  const startHomeVisitChat = useCallback(
    async (hostCompanionId: string) => {
      clearVisitChatTimers();
      const round = visitChatRoundRef.current++;
      try {
        const res = await apiFetch(`/api/social/visit/${encodeURIComponent(hostCompanionId)}/chat`, {
          method: 'POST',
          body: { round },
        });
        const turns = Array.isArray(res?.turns) ? res.turns : [];
        if (turns.length === 0) return;
        setVisitChat({ topic: String(res.topic ?? 'Cozy Chat'), turns, visibleCount: 1 });

        turns.forEach((turn: { speakerName: string; role: 'visitor' | 'host'; text: string }, idx: number) => {
          const tId = window.setTimeout(() => {
            setVisitChat((prev) =>
              prev ? { ...prev, visibleCount: Math.max(prev.visibleCount, idx + 1) } : prev,
            );
            setSpeechOverride(`${turn.speakerName}: “${turn.text}”`);
            window.clearTimeout((window as any).__pikuSpeech);
            (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 3400);
            if (turn.role === 'visitor') {
              triggerChoreo(idx === 0 ? 'wave' : 'celebrate');
            }
          }, idx * 3100);
          visitChatTimersRef.current.push(tId);
        });
      } catch {
        // non-blocking conversation fallback
      }
    },
    [clearVisitChatTimers, triggerChoreo],
  );

  const leaveFriendHome = useCallback(
    (quiet = false) => {
      const activeVisitId = visitingHome?.visitId;
      if (activeVisitId && token) {
        apiFetch(`/api/social/visit/${encodeURIComponent(activeVisitId)}/leave`, {
          method: 'POST',
          token,
        }).catch(() => {});
      }
      clearVisitChatTimers();
      setVisitingHome(null);
      setVisitChat(null);
      visitChatRoundRef.current = 0;
      if (!quiet) {
        pikuSfx.tap();
        showNotice('Returned to your own home!');
      }
    },
    [visitingHome?.visitId, token, clearVisitChatTimers, showNotice],
  );

  const handleKickHomeVisitor = useCallback(
    async (visitId: string, visitorName: string) => {
      setBusy(true);
      try {
        await apiFetch(`/api/social/home/visitors/${encodeURIComponent(visitId)}/kick`, {
          method: 'POST',
          token,
        });
        setActiveHomeVisitors((prev) => prev.filter((v) => v.visitId !== visitId));
        pikuSfx.tap();
        showNotice(`🚪 Sent ${visitorName} back to their own sanctuary.`);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not remove visitor', true);
      } finally {
        setBusy(false);
      }
    },
    [token, showNotice],
  );

  const handleVisitFriendHome = useCallback(
    async (targetCompanionId: string) => {
      if (!requireOnline('Visiting a friend home')) return;
      setBusy(true);
      clearVisitChatTimers();
      setVisitChat(null);
      visitChatRoundRef.current = 0;
      try {
        const res = await apiFetch(`/api/social/visit/${encodeURIComponent(targetCompanionId)}`, {
          method: 'POST',
        });
        if (res?.visit) {
          setVisitingHome(res.visit as FriendHomeVisitState);
          setStageDestOverride('home');
          pikuSfx.doorOpen();
          triggerChoreo(
            'wave',
            `${res.visit.companionName}: "Welcome to my home!! So glad you came to hang out!"`,
          );
          showNotice(`🏡 ${res.visit.visitSummary ?? `Visiting ${res.visit.companionName}'s Home!`}`);
          // Automatically kick off a warm back-and-forth conversation between both companions!
          const autoChatTimer = window.setTimeout(() => {
            void startHomeVisitChat(targetCompanionId);
          }, 1600);
          visitChatTimersRef.current.push(autoChatTimer);
          void loadAll();
        }
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Unable to visit home right now', true);
      } finally {
        setBusy(false);
      }
    },
    [clearVisitChatTimers, showNotice, startHomeVisitChat, triggerChoreo],
  );

  const handleSendFriendGift = useCallback(
    async (payload: {
      targetCompanionId: string;
      giftKind: 'coins' | 'item';
      coinsAmount?: number;
      itemDefinitionId?: string;
      note?: string;
    }) => {
      if (!requireOnline('Sending gifts')) return;
      setBusy(true);
      try {
        const res = await apiFetch('/api/social/gift', {
          method: 'POST',
          body: payload,
        });
        setGiftTarget(null);
        if (Array.isArray(res?.items)) {
          setInventory((prev) => ({ ...prev, items: res.items }));
        }
        triggerChoreo('celebrate', `Sent ${res?.giftLabel ?? 'a cozy gift'}!`);
        showNotice(`🎁 ${res?.summary ?? 'Gift sent!'}`);
        await loadAll();
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not send gift', true);
      } finally {
        setBusy(false);
      }
    },
    [showNotice, triggerChoreo],
  );

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [eggRes, compRes, worldRes] = await Promise.all([
        apiFetch('/api/egg', { token }),
        apiFetch('/api/companion', { token }),
        apiFetch('/api/world/destinations', { token }),
      ]);
      setEgg(eggRes.egg);
      setCompanion(compRes.companion);
      setDestinations(worldRes.destinations ?? []);

      // Lock the companion's hatched species cleanly per companion ID & hydrate persisted outfit state,
      // or sync the server-assigned random mystery egg species before hatching!
      let effectiveSpecies = selectedSpecies;
      if (compRes.companion?.profile?.id) {
        const compKey = `piku_companion_species_${compRes.companion.profile.id}`;
        const serverSpecies = compRes.companion.profile.speciesId as string | undefined;
        const validServerSpecies = serverSpecies && SPECIES_CATALOGUE.some((s) => s.slug === serverSpecies) ? serverSpecies : null;
        const locked = localStorage.getItem(compKey);
        const serverOutfit = compRes.companion.profile.activeOutfitState as OutfitStateId | undefined;
        const resolvedSpecies = validServerSpecies || locked || loadSavedSpecies();
        effectiveSpecies = resolvedSpecies;
        localStorage.setItem(compKey, resolvedSpecies);
        setSelectedSpecies(resolvedSpecies);
        if (serverOutfit) {
          setOutfitState(serverOutfit);
          localStorage.setItem(OUTFIT_KEY_PREFIX + resolvedSpecies, serverOutfit);
        } else {
          setOutfitState(loadSavedOutfit(resolvedSpecies));
        }
        if (compRes.companion.profile.homeZone === 'yard' || compRes.companion.profile.homeZone === 'room') {
          setHomeZone(compRes.companion.profile.homeZone);
        }
        setDisplayPedestalItemId(compRes.companion.profile.displayPedestalItemId ?? null);
        if (compRes.companion.growth) {
          setGrowth(compRes.companion.growth as GrowthInfo);
        }
      } else if (eggRes.egg?.speciesId && SPECIES_CATALOGUE.some((s) => s.slug === eggRes.egg.speciesId)) {
        setSelectedSpecies(eggRes.egg.speciesId);
        localStorage.setItem(SPECIES_KEY, eggRes.egg.speciesId);
      }

      if (compRes.companion) {
        const reqNotifEpoch = notifReadEpochRef.current;
        const [
          kitsRes,
          advRes,
          diaryRes,
          chatRes,
          memRes,
          trRes,
          invRes,
          plcRes,
          presRes,
          relRes,
          encRes,
          jobRes,
          connRes,
          catchUpRes,
          shopRes,
          acctRes,
          photosRes,
          notifRes,
          wishesRes,
          recipesRes,
          tradesRes,
          memoryBrainRes,
          voiceRes,
          boxVaultRes,
          workosRes,
          mechanicsRes,
          bazaarRes,
          giftInboxRes,
          friendReqRes,
          meetupsRes,
          ownerThreadsRes,
        ] = await Promise.all([
          apiFetch('/api/kits', { token }),
          apiFetch('/api/adventures', { token }),
          apiFetch('/api/diary', { token }),
          apiFetch('/api/conversation', { token }),
          apiFetch('/api/companion/memories', { token }),
          apiFetch('/api/companion/traces', { token }),
          apiFetch('/api/inventory', { token }),
          apiFetch('/api/home/placements', { token }),
          apiFetch('/api/social/presence', { token }),
          apiFetch('/api/social/relationships', { token }),
          apiFetch('/api/social/encounters', { token }),
          apiFetch('/api/ops/jobs', { token }),
          apiFetch('/api/ops/connectors', { token }),
          apiFetch('/api/companion/catchup', { token }),
          apiFetch('/api/shop', { token }),
          apiFetch('/api/account', { token }),
          apiFetch('/api/photos', { token }).catch(() => ({ photos: [] })),
          apiFetch('/api/notifications', { token }).catch(() => ({ notifications: [], unreadCount: 0 })),
          apiFetch('/api/companion/wishes', { token }).catch(() => ({ wishes: [], growth: null })),
          apiFetch('/api/craft/recipes', { token }).catch(() => ({ recipes: [] })),
          apiFetch('/api/social/trades', { token }).catch(() => ({ trades: [] })),
          apiFetch('/api/memories/brain/status', { token }).catch(() => ({ status: null })),
          apiFetch(`/api/voice/status?speciesSlug=${encodeURIComponent(effectiveSpecies)}`, { token }).catch(() => ({ status: null })),
          apiFetch('/api/vault/box/status', { token }).catch(() => ({ status: null })),
          apiFetch('/api/security/workos/status', { token }).catch(() => ({ status: null })),
          apiFetch('/api/companion/mechanics', { token }).catch(() => ({ mechanics: null })),
          apiFetch('/api/bazaar', { token }).catch(() => null),
          apiFetch('/api/social/gifts/inbox', { token }).catch(() => ({ unopened: [], recent: [] })),
          apiFetch('/api/friends/requests', { token }).catch(() => ({ incoming: [], outgoing: [] })),
          apiFetch('/api/meetups', { token }).catch(() => ({ meetups: [] })),
          apiFetch('/api/owners/chat/threads', { token }).catch(() => ({ threads: [], totalUnread: 0 })),
        ]);
        setKits(kitsRes.kits ?? []);
        setAdventures(advRes.adventures ?? []);
        setDiaries(diaryRes.entries ?? []);
        setMessages(chatRes.messages ?? []);
        setMemories(memRes.memories ?? []);
        setTraces(trRes.traces ?? []);
        setInventory({ items: invRes.items ?? [], catalogue: invRes.catalogue ?? {} });
        setPlacements(plcRes.placements ?? []);
        setPresence(presRes.companions ?? []);
        setRelationships(relRes.relationships ?? []);
        setEncounters(encRes.encounters ?? []);
        setJobs(jobRes.jobs ?? []);
        setConnectorCalls(connRes.calls ?? []);
        setShopItems(shopRes.items ?? []);
        setWallPhotos(photosRes?.photos ?? []);
        if (reqNotifEpoch === notifReadEpochRef.current) {
          setNotifications(notifRes?.notifications ?? []);
          setUnreadNotifs(Number(notifRes?.unreadCount ?? 0));
        }
        setWishes(wishesRes?.wishes ?? []);
        if (wishesRes?.growth) {
          setGrowth(wishesRes.growth as GrowthInfo);
        }
        setCraftRecipes(recipesRes?.recipes ?? []);
        setTrades(tradesRes?.trades ?? []);
        if (memoryBrainRes?.status) {
          setMemoryBrainStatus(memoryBrainRes.status as MemoryBrainStatusView);
        }
        if (voiceRes?.status) {
          setVoiceStatus(voiceRes.status as DeepgramVoiceStatusView);
        }
        if (boxVaultRes?.status) {
          setBoxVaultStatus(boxVaultRes.status as BoxVaultStatusView);
        }
        if (workosRes?.status) {
          setWorkosStatus(workosRes.status as WorkosIdentityStatusView);
        }
        if (mechanicsRes?.mechanics) {
          setMechanicsSheet(mechanicsRes.mechanics as MechanicsSheetView);
        }
        if (bazaarRes) {
          setBazaarData(bazaarRes as BazaarDataView);
        }
        if (Array.isArray(giftInboxRes?.unopened)) {
          setUnopenedGifts(giftInboxRes.unopened as ReceivedGiftDelivery[]);
        }
        setFriendRequests({
          incoming: Array.isArray(friendReqRes?.incoming) ? friendReqRes.incoming : [],
          outgoing: Array.isArray(friendReqRes?.outgoing) ? friendReqRes.outgoing : [],
        });
        setMeetups(Array.isArray(meetupsRes?.meetups) ? meetupsRes.meetups : []);
        setOwnerUnreadCount(Number(ownerThreadsRes?.totalUnread ?? 0));
        if (acctRes?.user) {
          setAccountInfo({
            email: String(acctRes.user.email ?? ''),
            displayName: String(acctRes.user.display_name ?? ''),
            username: String(acctRes.user.username ?? ''),
          });
        }
        if (acctRes?.settings) {
          setAccountSettings({
            presenceVisibility: (acctRes.settings.presence_visibility ?? 'public') as AccountSettingsState['presenceVisibility'],
            notificationsEnabled: Boolean(acctRes.settings.notifications_enabled ?? true),
            diaryNotifications: Boolean(acctRes.settings.diary_notifications ?? true),
            socialNotifications: Boolean(acctRes.settings.social_notifications ?? true),
          });
          if (typeof acctRes.settings.active_season === 'string' && acctRes.settings.active_season) {
            setActiveSeason(acctRes.settings.active_season);
          }
          if (typeof acctRes.settings.home_decor_theme === 'string' && acctRes.settings.home_decor_theme) {
            setHomeDecorThemeId(acctRes.settings.home_decor_theme);
            try {
              localStorage.setItem('piku_home_decor_theme_v1', acctRes.settings.home_decor_theme);
            } catch {
              // ignore
            }
          }
        }
        if (catchUpRes) {
          setCatchUpData(catchUpRes as CatchUpPayload);
          if (
            !catchUpAutoShownRef.current &&
            catchUpRes.hasNewActivity &&
            (catchUpRes.latestDiary || (catchUpRes.highlights?.length ?? 0) > 0)
          ) {
            catchUpAutoShownRef.current = true;
            setCatchUpOpen(true);
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load state';
      if (msg === 'UNAUTHORIZED') {
        setStoredToken(null);
        setToken(null);
      } else {
        showNotice(msg, true);
      }
    }
  }, [token, showNotice]);

  const handleClaimWish = useCallback(
    async (wishId: string) => {
      setBusy(true);
      try {
        const res: any = await apiFetch(`/api/companion/wishes/${encodeURIComponent(wishId)}/claim`, {
          method: 'POST',
        });
        pikuSfx.sparkle();
      if (res?.leveledUp || res?.growth?.leveledUp) {
        triggerChoreo('celebrate', 'Whoa!! I just grew up to a new stage!!');
        showNotice(`🌟 ${companion?.profile?.name ?? 'Your companion'} grew up to ${res.growth.growthStage}! +🪙${res?.starCoinsAdded ?? 20} & +${res?.wish?.rewardXp ?? 30} XP!`);
      } else {
        triggerChoreo('celebrate', 'Yay!! Wish complete!');
        showNotice(`✨ Wish claimed! +🪙${res?.starCoinsAdded ?? 20} & +${res?.wish?.rewardXp ?? 30} Growth XP!`);
      }
        await loadAll();
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not claim wish', true);
      } finally {
        setBusy(false);
      }
    },
    [companion?.profile?.name, loadAll, showNotice, triggerChoreo],
  );

  const handleCraftRecipe = useCallback(
    async (recipeId: string) => {
      setBusy(true);
      try {
        const res: any = await apiFetch('/api/craft', {
          method: 'POST',
          body: { recipeId },
        });
        if (Array.isArray(res?.items)) {
          setInventory((prev) => ({ ...prev, items: res.items }));
        }
        pikuSfx.sparkle();
        triggerChoreo('celebrate', `Look what we crafted: ${res?.recipe?.name ?? 'a new treat'}!!`);
        showNotice(`🍳 Crafted ${res?.recipe?.name ?? 'recipe'} (+${res?.recipe?.rewardXp ?? 25} Growth XP)!`);
        await loadAll();
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Crafting failed', true);
      } finally {
        setBusy(false);
      }
    },
    [loadAll, showNotice, triggerChoreo],
  );

  const handleChangeHomeZone = useCallback(
    async (zone: 'room' | 'yard') => {
      setHomeZone(zone);
      pikuSfx.doorOpen();
      if (zone === 'yard') {
        triggerChoreo('wave', 'Fresh air out in the Garden Yard!!');
        showNotice('🌿 Stepped out into your Sunlit Garden Yard!');
      } else {
        triggerChoreo('wave', 'Back inside my cozy room!');
        showNotice('🏡 Stepped back inside your Sanctuary Room!');
      }
      try {
        await apiFetch('/api/home/zone', { method: 'PATCH', body: { homeZone: zone } });
      } catch {
        // non-blocking persistence
      }
    },
    [showNotice, triggerChoreo],
  );

  const handleSelectPedestalItem = useCallback(
    async (itemDefinitionId: string | null) => {
      setDisplayPedestalItemId(itemDefinitionId);
      pikuSfx.sparkle();
      showNotice(
        itemDefinitionId
          ? '🏛️ Placed your treasure onto the Sanctuary Display Pedestal!'
          : '🏛️ Cleared the Display Pedestal cushion.',
      );
      try {
        await apiFetch('/api/home/pedestal', {
          method: 'PATCH',
          body: { itemDefinitionId },
        });
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not update pedestal', true);
      }
    },
    [showNotice],
  );

  const handleCreateTrade = useCallback(
    async (payload: {
      targetCompanionId: string;
      offerItemDefId: string | null;
      offerCoins: number;
      requestItemDefId: string;
      note?: string;
    }) => {
      setBusy(true);
      try {
        await apiFetch('/api/social/trades', {
          method: 'POST',
          body: payload,
        });
        setTradeTarget(null);
        pikuSfx.sparkle();
        showNotice('🤝 Trade offer sent! Your friend can accept or decline anytime.');
        await loadAll();
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not send trade offer', true);
      } finally {
        setBusy(false);
      }
    },
    [loadAll, showNotice],
  );

  const handleRespondTrade = useCallback(
    async (tradeId: string, action: 'accept' | 'decline' | 'cancel') => {
      setBusy(true);
      try {
        await apiFetch(`/api/social/trades/${encodeURIComponent(tradeId)}/respond`, {
          method: 'POST',
          body: { action },
        });
        pikuSfx.sparkle();
        showNotice(
          action === 'accept'
            ? '🤝 Trade accepted! Items & coins exchanged safely!'
            : action === 'decline'
              ? 'Declined trade offer.'
              : 'Cancelled your trade offer.',
        );
        await loadAll();
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not update trade', true);
      } finally {
        setBusy(false);
      }
    },
    [loadAll, showNotice],
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Passive pet autonomy observer: diary writing is strictly the companion's own choice.
  // When the page sits idle (2.5m with no user input) OR when the user returns after hiding/leaving
  // the tab, quietly let the companion live its own life and write a diary page if it chooses to.
  useEffect(() => {
    if (!token || !companion?.profile?.id) return;
    let lastInteractionMs = Date.now();
    let lastIdleEmoteMs = 0;
    let hiddenAtMs: number | null = null;
    let inFlight = false;

    const markActive = () => {
      lastInteractionMs = Date.now();
    };

    const runPassiveAutonomousCheck = async (reason: 'page_idle' | 'tab_returned') => {
      if (inFlight) return;
      inFlight = true;
      try {
        const res: any = await apiFetch('/api/companion/idle-heartbeat', {
          method: 'POST',
          token,
          body: { reason },
        });
        if (res?.ran) {
          await loadAll();
          if (Array.isArray(res.selfCareActions) && res.selfCareActions.length > 0) {
            showNotice(`🌿 ${res.selfCareActions[0]}`);
          } else if (res.wroteDiary) {
            showNotice(`📖 ${companion.profile.name} wrote a new diary page on their own!`);
          }
        }
      } catch {
        // silent passive check
      } finally {
        inFlight = false;
      }
    };

    const idleInterval = window.setInterval(() => {
      const idleForMs = Date.now() - lastInteractionMs;
      if (!document.hidden && idleForMs >= 75_000 && Date.now() - lastIdleEmoteMs >= 70_000) {
        lastIdleEmoteMs = Date.now();
        const idleMoments: Array<{ choreo: SanctuaryChoreography; line: string }> = [
          { choreo: 'stretch', line: 'Mmm, big cozy stretch while things are quiet...' },
          { choreo: 'nap', line: 'Just resting my eyes for a cozy little catnap...' },
          { choreo: 'hop', line: 'Humming a quiet tune to myself over here!' },
          { choreo: 'roll', line: 'Just lounging around my sanctuary!' },
        ];
        const pick = idleMoments[Math.floor(Math.random() * idleMoments.length)]!;
        triggerChoreo(pick.choreo, pick.line);
      }
      if (!document.hidden && idleForMs >= 300_000) {
        lastInteractionMs = Date.now();
        // On-screen idle ONLY performs gentle self-care (never writes an offline diary while you're right here!)
        void runPassiveAutonomousCheck('page_idle');
      }
    }, 30_000);

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtMs = Date.now();
      } else if (hiddenAtMs && Date.now() - hiddenAtMs >= 600_000) {
        hiddenAtMs = null;
        void runPassiveAutonomousCheck('tab_returned');
      } else {
        hiddenAtMs = null;
        // Silently sync any diary entries written by the background server scheduler while away
        void loadAll();
      }
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('pointermove', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    window.addEventListener('wheel', markActive, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(idleInterval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('pointermove', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('touchstart', markActive);
      window.removeEventListener('wheel', markActive);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [token, companion?.profile?.id, companion?.profile?.name, loadAll, showNotice]);

  // Global online presence heartbeat (every 20s while tab is visible) so active users NEVER trigger offline diaries!
  useEffect(() => {
    if (!token || !isOnline) return;
    const ping = () => {
      if (document.hidden) return;
      apiFetch('/api/account/heartbeat', { method: 'POST', token }).catch(() => {});
    };
    ping();
    const iv = window.setInterval(ping, 20_000);
    return () => window.clearInterval(iv);
  }, [token, isOnline]);

  // Live Mutual Home Visit Sync:
  // - When you are hosting at home: poll live visitors every 2.5s so you see them in 3D & can kick them out!
  // - When you are visiting a friend's home: heartbeat every 2.5s & return home immediately if kicked or host goes offline!
  useEffect(() => {
    if (!token || !companion?.profile?.id) return;
    let cancelled = false;

    if (visitingHome?.visitId) {
      const visitId = visitingHome.visitId;
      const syncGuest = async () => {
        try {
          const pose = playerPoseRef.current;
          const res: any = await apiFetch(`/api/social/visit/${encodeURIComponent(visitId)}/heartbeat`, {
            method: 'POST',
            token,
            body: { x: pose.x, z: pose.z, yaw: pose.yaw, animationClip: pose.animationClip },
          });
          if (cancelled) return;
          if (res?.status === 'KICKED') {
            clearVisitChatTimers();
            setVisitingHome(null);
            setVisitChat(null);
            visitChatRoundRef.current = 0;
            showNotice(
              `🚪 ${res.hostUsername ? `@${res.hostUsername}` : res.hostName} asked visitors to head home. You are back in your own sanctuary!`,
            );
          } else if (res?.status === 'HOST_OFFLINE') {
            clearVisitChatTimers();
            setVisitingHome(null);
            setVisitChat(null);
            visitChatRoundRef.current = 0;
            showNotice(
              `🌙 ${res.hostUsername ? `@${res.hostUsername}` : res.hostName} went offline. Returned to your own sanctuary!`,
            );
          }
        } catch {
          // non-blocking visit heartbeat
        }
      };
      void syncGuest();
      const iv = window.setInterval(() => void syncGuest(), 2500);
      return () => {
        cancelled = true;
        window.clearInterval(iv);
      };
    }

    const pollHostVisitors = async () => {
      if (document.hidden || !isOnline) return;
      try {
        const res: any = await apiFetch('/api/social/home/visitors', { token });
        if (cancelled) return;
        const nextList: ActiveHomeVisitorItem[] = Array.isArray(res?.visitors) ? res.visitors : [];
        setActiveHomeVisitors((prev) => {
          const prevIds = prev.map((v) => v.visitId).join(',');
          const nextIds = nextList.map((v) => v.visitId).join(',');
          if (nextList.length > prev.length && nextIds !== prevIds) {
            const newest = nextList[nextList.length - 1];
            showNotice(
              `🏡 ${newest.visitorName} (${newest.visitorUsername ? `@${newest.visitorUsername}` : newest.visitorOwnerName}) just entered your home!`,
            );
          }
          return nextList;
        });
      } catch {
        // non-blocking host poll
      }
    };
    void pollHostVisitors();
    const iv = window.setInterval(() => void pollHostVisitors(), 4500);
    return () => {
      cancelled = true;
      window.clearInterval(iv);
    };
  }, [token, companion?.profile?.id, visitingHome?.visitId, clearVisitChatTimers, showNotice]);

  // Live multiplayer position & animation sync when exploring shared worlds (real online players only, zero filler bots)
  useEffect(() => {
    const dest = stageDestOverride ?? companion?.currentDestination;
    if (!token || !companion?.profile?.id || !isOnline) {
      setLivePeers([]);
      return;
    }
    if (!dest || dest === 'home') {
      setLivePeers([]);
      // Notify server we returned home so other players do not see our ghost in the previous world
      void apiFetch('/api/world/live-presence', {
        method: 'POST',
        token,
        body: { destinationId: 'home', x: 0, z: 0, yaw: 0, animationClip: 'idle', outfitState, isOnline: true },
      }).catch(() => {});
      return;
    }

    let cancelled = false;
    const syncLive = async () => {
      if (document.hidden) return;
      try {
        const pose = playerPoseRef.current;
        await apiFetch('/api/world/live-presence', {
          method: 'POST',
          token,
          body: {
            destinationId: dest,
            x: pose.x,
            z: pose.z,
            yaw: pose.yaw,
            animationClip: pose.animationClip,
            outfitState,
            isOnline: true,
          },
        });
        const res: any = await apiFetch(`/api/world/live-presence?destination=${encodeURIComponent(dest)}`, { token });
        if (cancelled) return;
        const peers = Array.isArray(res?.peers) ? res.peers.filter((p: any) => p.isOnline && p.destinationId === dest) : [];
        setLivePeers(peers);
      } catch {
        // non-blocking multiplayer sync
      }
    };

    void syncLive();
    const iv = window.setInterval(() => void syncLive(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(iv);
    };
  }, [token, companion?.profile?.id, stageDestOverride, companion?.currentDestination, outfitState, isOnline]);

  // Load real DB-backed community noticeboard notes when noticeboard modal opens
  useEffect(() => {
    if (!noticeboardOpen || !token || !isOnline) return;
    const dest = stageDestOverride ?? companion?.currentDestination ?? 'park';
    setBoardLoading(true);
    apiFetch(`/api/world/noticeboard?destination=${encodeURIComponent(dest)}`, { token })
      .then((res: any) => {
        setBoardNotes(Array.isArray(res?.notes) ? res.notes : []);
      })
      .catch(() => {})
      .finally(() => setBoardLoading(false));
  }, [noticeboardOpen, token, stageDestOverride, companion?.currentDestination, isOnline]);

  // Populate world session strictly with CURRENTLY ONLINE real players at this exact destination + scattered items
  useEffect(() => {
    const dest = stageDestOverride ?? companion?.currentDestination;
    if (dest && dest !== 'home') {
      const presentHere = isOnline
        ? livePeers
            .filter((p) => p.destinationId === dest && p.isOnline)
            .map((p) => ({
              companionId: p.companionId,
              companionName: p.companionName,
              speciesId: p.speciesId,
              activeOutfitState: (p.outfitState as OutfitStateId | undefined) ?? 'bare',
              destinationId: p.destinationId,
              ownerUserId: p.ownerUserId,
              ownerName: p.ownerName,
              petHandle: p.petHandle,
              isOnline: p.isOnline,
              isFriend: p.isFriend,
              liveX: p.x,
              liveZ: p.z,
              liveYaw: p.yaw,
              animationClip: p.animationClip,
            }))
        : [];
      setWorldSessions((prev) => {
        const existing = prev[dest];
        const existingIds = (existing?.npcs ?? []).map((n) => n.companionId ?? n.id).sort().join(',');
        const liveIds = presentHere.map((p) => p.companionId).sort().join(',');
        if (existing && existingIds === liveIds) return prev;
        const fresh = generateRandomWorldSession(dest, selectedSpecies, presentHere);
        return {
          ...prev,
          [dest]: existing ? { npcs: fresh.npcs, pickups: existing.pickups } : fresh,
        };
      });
    }
  }, [stageDestOverride, companion?.currentDestination, selectedSpecies, livePeers, isOnline]);

  // Organic random weather: rolls fresh on stepping outdoors and shifts naturally while exploring
  useEffect(() => {
    const dest = !token || !companion ? 'park' : (stageDestOverride ?? companion.currentDestination ?? 'home');
    if (INDOOR_DESTINATIONS.has(dest)) {
      setWeatherMode('auto');
      return;
    }
    const initial = pickRandomWeatherForDestination(dest);
    setWeatherMode(initial);

    let timerId: number | null = null;
    const scheduleNextShift = (current: WeatherMode) => {
      // Shift organically every 80 to 130 seconds while actively exploring outdoors
      const delayMs = 80_000 + Math.floor(Math.random() * 50_000);
      timerId = window.setTimeout(() => {
        const next = pickRandomWeatherForDestination(dest, current);
        setWeatherMode(next);
        if (token && companion) {
          const destLabel = DEST_THEME[dest]?.label ?? dest;
          showNotice(describeWeatherShift(next, destLabel));
        }
        scheduleNextShift(next);
      }, delayMs);
    };
    scheduleNextShift(initial);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [token, stageDestOverride, companion?.currentDestination]);

  // Keep real-world biome & weather ambient soundscape smoothly crossfaded with active location & weather!
  useEffect(() => {
    const dest = !token || !companion ? 'park' : (stageDestOverride ?? companion.currentDestination ?? 'home');
    setAudioEnvironment(dest, weatherMode);
  }, [token, companion?.currentDestination, stageDestOverride, weatherMode]);

  // If user has NOT sent their pet out on an active outing, keep Auto-Explore turned OFF!
  useEffect(() => {
    if (!companion?.activeAdventure) {
      setAutoExplore(false);
    }
  }, [companion?.activeAdventure]);

  // Support Escape key, browser fullscreen exit, and automatic mobile portrait -> landscape rotation!
  useEffect(() => {
    if (!stageFullscreen) {
      setMobileLandscapeFallback(false);
      return;
    }
    const updateOrientation = () => {
      const isNarrowPortrait = window.innerWidth < window.innerHeight && window.innerWidth <= 900;
      setMobileLandscapeFallback(isNarrowPortrait);
    };
    updateOrientation();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStageFullscreen(false);
        try {
          (screen.orientation as any)?.unlock?.();
        } catch {
          // ignore
        }
      }
    };
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setStageFullscreen(false);
        try {
          (screen.orientation as any)?.unlock?.();
        } catch {
          // ignore
        }
      }
      updateOrientation();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [stageFullscreen]);

  const toggleStageFullscreen = useCallback(async () => {
    if (!stageFullscreen) {
      setStageFullscreen(true);
      const isPortraitMobile = window.innerWidth < window.innerHeight && window.innerWidth <= 900;
      if (isPortraitMobile) {
        // Call requestFullscreen on <html> (never on .stage-card) so Chrome's :fullscreen UA rules never block CSS 90deg landscape rotation!
        let nativeRotated = false;
        try {
          if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
          }
          if ((screen.orientation as any)?.lock) {
            await (screen.orientation as any).lock('landscape');
            // Only disable CSS fallback if the viewport actually flipped to landscape width > height
            nativeRotated = window.innerWidth > window.innerHeight;
          }
        } catch {
          // iOS Safari / browsers without orientation lock cleanly use CSS 90deg landscape rotation!
        }
        setMobileLandscapeFallback(!nativeRotated && window.innerWidth < window.innerHeight);
      } else {
        setMobileLandscapeFallback(false);
        try {
          const el = stageCardRef.current;
          if (el && el.requestFullscreen && !document.fullscreenElement) {
            await el.requestFullscreen();
          }
        } catch {
          // Fallback to full-viewport CSS fullscreen cleanly
        }
      }
    } else {
      setStageFullscreen(false);
      setMobileLandscapeFallback(false);
      try {
        (screen.orientation as any)?.unlock?.();
      } catch {
        // ignore
      }
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  }, [stageFullscreen]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res =
        authMode === 'register'
          ? await apiFetch('/api/auth/register', {
              method: 'POST',
              token: null,
              body: { email, password, displayName: displayName || 'Caretaker', acceptedPrivacyTerms: true },
            })
          : await apiFetch('/api/auth/login', {
              method: 'POST',
              token: null,
              body: { email, password },
            });
      setStoredToken(res.token);
      setToken(res.token);
      setAuthModalOpen(false);
      setShowMeadowPreview(false);
      showNotice(
        authMode === 'register'
          ? 'Welcome to PIKU! A mystery egg just arrived in your nest!'
          : 'Welcome back to your Sanctuary!',
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Auth failed', true);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setToken(null);
    setEgg(null);
    setCompanion(null);
    setAuthModalOpen(false);
    setShowMeadowPreview(false);
  }

  async function runAction(fn: () => Promise<void>, successMsg?: string, label = '') {
    setBusy(true);
    setBusyLabel(label);
    try {
      await fn();
      await loadAll();
      if (successMsg) showNotice(successMsg);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Action failed', true);
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  }

  // =========================================================================
  // 1. FIRST SCREEN: LIVE 3D FANTASY MEADOW + AUTH SHEET
  // =========================================================================
  if (!token || showMeadowPreview) {
    return (
      <AuthScreen
        token={token}
        notice={notice}
        authModalOpen={authModalOpen}
        authMode={authMode}
        displayName={displayName}
        email={email}
        password={password}
        busy={busy}
        workosAuthKitUrl={workosAuthKitUrl}
        onWorkosSignIn={() => {
          if (workosAuthKitUrl) {
            window.location.href = workosAuthKitUrl;
          } else {
            showNotice('Set WORKOS_CLIENT_ID and WORKOS_API_KEY in .env to enable live WorkOS AuthKit SSO & Passkey sign-in!');
          }
        }}
        onShowNotice={showNotice}
        onCloseMeadowPreview={() => setShowMeadowPreview(false)}
        onOpenAuthModal={(mode) => {
          setAuthMode(mode);
          setAuthModalOpen(true);
        }}
        onCloseAuthModal={() => setAuthModalOpen(false)}
        onChangeAuthMode={setAuthMode}
        onChangeDisplayName={setDisplayName}
        onChangeEmail={setEmail}
        onChangePassword={setPassword}
        onSubmitAuth={handleAuth}
      />
    );
  }

  // =========================================================================
  // 2. LIVE 3D EGG INCUBATION & ANIMATED HATCHING REVEAL SCREEN
  // =========================================================================
  if (!companion || hatchSequence !== 'idle') {
    return (
      <EggIncubatorScreen
        egg={egg}
        companion={companion}
        notice={notice}
        selectedSpecies={selectedSpecies}
        speciesInfo={speciesInfo}
        hatchSequence={hatchSequence}
        hatchedPetName={hatchedPetName}
        companionNameInput={companionNameInput}
        wobbleKey={wobbleKey}
        busy={busy}
        onLogout={handleLogout}
        onTapEgg={(progress) => {
          setWobbleKey((k) => k + 1);
          showNotice(
            progress >= 70
              ? 'The mystery egg glowed warmly and wiggled!'
              : 'The mystery egg gave a gentle wiggle!',
          );
        }}
        onEggAction={(action) => {
          setWobbleKey((k) => k + 1);
          runAction(
            () => apiFetch('/api/egg/interact', { method: 'POST', body: { action } }),
            'The egg wobbled warmly in its nest!',
          );
        }}
        onChangeCompanionName={setCompanionNameInput}
        onHatchEgg={async () => {
          const nameClean = companionNameInput.trim();
          if (!nameClean) return;
          setHatchedPetName(nameClean);
          localStorage.setItem(OUTFIT_KEY_PREFIX + selectedSpecies, 'bare');
          setOutfitState('bare');
          pikuSfx.eggCrack();
          window.setTimeout(() => pikuSfx.eggCrack(), 520);
          setHatchSequence('hatching');
          setBusy(true);
          try {
            const hatched = await apiFetch('/api/egg/hatch', {
              method: 'POST',
              token,
              body: { companionName: nameClean, speciesId: selectedSpecies },
            });
            const hatchedSpecies = hatched?.companion?.profile?.speciesId || selectedSpecies;
            if (hatched?.companion?.profile?.id) {
              localStorage.setItem(`piku_companion_species_${hatched.companion.profile.id}`, hatchedSpecies);
            }
            if (SPECIES_CATALOGUE.some((s) => s.slug === hatchedSpecies)) {
              setSelectedSpecies(hatchedSpecies);
            }
            await loadAll();
          } catch (err) {
            setHatchSequence('idle');
            showNotice(err instanceof Error ? err.message : 'Hatching failed', true);
          } finally {
            setBusy(false);
          }
        }}
        onHatchRevealComplete={() => {
          setHatchSequence('revealed');
          showNotice(`✨ ${hatchedPetName || speciesInfo.name} hatched right out of the shell!`);
        }}
        onEnterRoom={() => {
          setHatchSequence('idle');
          triggerChoreo('wave', speciesInfo.defaultLines.greeting);
          void loadAll();
        }}
      />
    );
  }

  // =========================================================================
  // 3. LIVING 3D COMPANION SANCTUARY (PIKU V2 PLAYFUL MINIMALISM)
  // =========================================================================
  const activeStageDest = stageDestOverride ?? companion.currentDestination ?? 'home';
  const isExploring = activeStageDest !== 'home' || Boolean(companion.activeAdventure);
  const destInfo = DEST_THEME[activeStageDest] ?? DEST_THEME.home;
  const activeSession = activeStageDest !== 'home' ? worldSessions[activeStageDest] : undefined;
  const worldTotalPickups = activeSession?.pickups.length ?? 0;
  const worldFoundPickups = foundPickups.filter((p) => p.destId === activeStageDest);
  const worldMetFriends = metFriends.filter((f) => f.destId === activeStageDest);
  const homeRoomCfg = getHomeRoomConfig(selectedSpecies);

  // Enter an explore destination: auto-equip the exact right kit for that destination + spawn live companions, 12 pickups & 5 buried dig mounds!
  const enterExploreDestination = (destId: string) => {
    setAdvDest(destId);
    setStageDestOverride(destId);
    setAutoExplore(Boolean(companion?.activeAdventure));
    setDpadVec({ x: 0, y: 0 });
    setKitLanternActive(false);
    setKitDeployedCount(0);
    setAdvKit(getRecommendedKitForDestination(destId));
    const presentHere = presence.filter((p) => p.destinationId === destId);
    setWorldSessions((prev) => ({
      ...prev,
      [destId]: generateRandomWorldSession(destId, selectedSpecies, presentHere),
    }));
  };
  const roomDisplayTitle =
    activeStageDest === 'home'
      ? visitingHome
        ? `🏡 ${visitingHome.companionName}'s Home`
        : homeZone === 'yard'
          ? `🌿 ${homeRoomCfg.roomName} · Garden Yard`
          : `🏡 ${homeRoomCfg.roomName}`
      : `${destInfo.emoji} ${destInfo.label}`;
  const activeKitLoadout = getAdventureKitLoadout(
    advKit || companion.activeAdventure?.kitId || getRecommendedKitForDestination(activeStageDest),
  );

  const handleUseKitTool = (tool: AdventureKitToolSpec) => {
    if (tool.actionType === 'field_camera') {
      const currentCoins = Number(
        inventory.items.find((i: any) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
      );
      if (currentCoins < 5) {
        setSpeechOverride('Aww, we need 5 Star Coins for camera film! Let us explore or play a mini-game first!');
        window.clearTimeout((window as any).__pikuSpeech);
        (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
        showNotice(`🪙 Need 5 Star Coins to take a Field Camera photo (you have ${currentCoins}).`, true);
        return;
      }
      setCameraFlashKey((k) => k + 1);
    }
    setKitToolTrigger({
      key: Date.now(),
      toolId: tool.id,
      toolName: tool.name,
      modelUrl: tool.modelUrl,
      actionType: tool.actionType,
    });
  };

  const handleReturnHome = (switchToHomeTab = true) => {
    const wasExploring = activeStageDest !== 'home' || Boolean(companion.activeAdventure) || companion.currentDestination !== 'home';
    // If treasures were collected into the on-screen Adventure Bag during this outing, play the animated Bag-Emptying celebration!
    if (outingBag.length > 0) {
      setUnpackModalItems(outingBag.slice());
      setOutingBag([]);
      setLastBagAdded(null);
    }
    setKitLanternActive(false);
    setKitDeployedCount(0);
    setStageDestOverride('home');
    if (wasExploring) pikuSfx.doorOpen();
    setAutoExplore(false);
    setDpadVec({ x: 0, y: 0 });
    if (switchToHomeTab) setTab('home');
    triggerChoreo('idle', `Back home in ${homeRoomCfg.roomName}!`);
    if (companion.currentDestination !== 'home' || companion.activeAdventure) {
      runAction(
        () => apiFetch('/api/companion/return-home', { method: 'POST' }),
        `${companion.profile.name} finished exploring and returned to ${homeRoomCfg.roomName}!`,
      );
    } else if (wasExploring) {
      showNotice(`${companion.profile.name} returned to ${homeRoomCfg.roomName}!`);
    }
  };
  const equipped = inventory.items.filter((i) => i.equipped_slot);
  const starCoins = Number(
    inventory.items.find((i) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
  );
  // Map EVERY collectible/keepsake in inventory (both open-world `world_*` finds AND offline adventure `item_*` collectibles!) to real 3D Trophy Shelf models!
  const LEGACY_COLLECTIBLE_TO_3D: Record<string, string> = {
    item_sea_glass: 'diamond',
    item_spiral_shell: 'seashell',
    item_pressed_clover: 'bell',
    item_striped_feather: 'fountain_pen',
    item_cafe_coaster: 'mug',
    item_pinecone_charm: 'lantern',
    item_glow_pebble: 'potion',
    item_brass_button: 'gold_coin',
    item_star_token: 'mini_crown',
    item_ribbon_spool: 'gift_box',
    item_trail_pack: 'backpack',
    item_berry_tart: 'croissant',
  };
  const resolveTrophy3dSlug = (defId: string): string | null => {
    if (defId.startsWith('world_')) return defId.replace(/^world_/, '');
    if (defId.startsWith('partner_logo_') || defId.startsWith('keep_')) return defId;
    return LEGACY_COLLECTIBLE_TO_3D[defId] ?? null;
  };
  const savedWorldTreasures = inventory.items.filter((i) => {
    const defId = String(i.item_definition_id || '');
    if (defId === 'currency_star_coin' || Number(i.quantity) <= 0) return false;
    return Boolean(resolveTrophy3dSlug(defId));
  });
  const trophyItemIds = savedWorldTreasures
    .slice(0, 10)
    .map((i) => resolveTrophy3dSlug(String(i.item_definition_id))!)
    .filter(Boolean);
  const ownedSnacks = inventory.items.filter((i) => {
    const def = inventory.catalogue?.[i.item_definition_id];
    return def?.category === 'consumable' && Number(i.quantity) > 0;
  });
  const ownedDiningFoods: OwnedDiningFood[] = ownedSnacks
    .map((sn: any) => {
      const def = inventory.catalogue?.[sn.item_definition_id];
      const url = resolveFoodAssetUrl(String(sn.item_definition_id), def?.assetId);
      if (!url) return null;
      return {
        instanceId: String(sn.instance_id),
        itemDefinitionId: String(sn.item_definition_id),
        name: String(def?.name ?? sn.item_definition_id),
        assetUrl: url,
        quantity: Number(sn.quantity),
      };
    })
    .filter((x): x is OwnedDiningFood => Boolean(x));

  const handleFeedSnack = async (itemInstanceId?: string, snackName?: string, assetId?: string, itemDefId?: string) => {
    // Only set activeFoodAssetUrl for specific 3D meals/treats; null uses the classic Berry Feed Bowl!
    const assetUrl = itemInstanceId ? resolveFoodAssetUrl(itemDefId, assetId) : null;
    setActiveFoodAssetUrl(assetUrl);
    setBusy(true);
    try {
      const res: any = await apiFetch('/api/companion/interact', {
        method: 'POST',
        token,
        body: { type: 'feed', ...(itemInstanceId ? { itemInstanceId } : {}) },
      });
      if (res?.accepted === false) {
        setActiveFoodAssetUrl(null);
        const line = res.companionLine || "I'm too full right now!";
        setSuggestedCare(res.suggestedAction ?? null);
        triggerChoreo('wave', line);
        showNotice(`💬 ${companion.profile.name}: "${line}"`);
      } else {
        setSuggestedCare(null);
        const perkText = formatFoodPerks(res?.appliedBoost);
        const hasDiningTablePlaced = placements.some((p: any) => p.item_definition_id === 'item_dining_table');
        triggerChoreo('eat', snackName ? `Yum!! My favorite ${snackName}!` : speciesInfo.defaultLines.feed);
        showNotice(
          snackName
            ? `${companion.profile.name} ${hasDiningTablePlaced ? 'walked to the dining table and ' : ''}enjoyed ${snackName}!${perkText}`
            : `${companion.profile.name} nibbled light honey berries from the bowl!${perkText}`,
        );
      }
      await loadAll();
    } catch (err) {
      setActiveFoodAssetUrl(null);
      showNotice(err instanceof Error ? err.message : 'Could not feed right now', true);
    } finally {
      setBusy(false);
    }
  };

  const handleTossBall = async () => {
    if (activeStageDest !== 'home') return;
    setBallTossKey((k) => k + 1);
    setSpeechOverride('Ooh!! The bouncy ball - I got it!!');
    window.clearTimeout((window as any).__pikuSpeech);
    (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
    showNotice(`🏐 Tossed the Starlight Bouncy Ball for ${companion.profile.name}!`);
    apiFetch('/api/companion/interact', { method: 'POST', token, body: { type: 'play' } })
      .then(() => loadAll())
      .catch(() => {});
  };

  const savePhotoToHomeWall = async (payload: {
    source: 'player_camera' | 'player_photobooth';
    destinationId: string;
    caption: string;
    imageDataUrl?: string;
  }): Promise<{ ok: boolean; costCoins: number; errorMessage?: string }> => {
    if (!token) return { ok: false, costCoins: 0, errorMessage: 'Sign in required' };
    try {
      const res: any = await apiFetch('/api/photos', {
        method: 'POST',
        token,
        body: {
          source: payload.source,
          destinationId: payload.destinationId,
          caption: payload.caption,
          imageDataUrl: payload.imageDataUrl ?? null,
          hungOnWall: true,
        },
      });
      if (Array.isArray(res?.photos)) setWallPhotos(res.photos);
      if (Array.isArray(res?.items)) setInventory((prev) => ({ ...prev, items: res.items }));
      return { ok: true, costCoins: Number(res?.costCoins ?? 0) };
    } catch (err) {
      return {
        ok: false,
        costCoins: 0,
        errorMessage: err instanceof Error ? err.message : 'Not enough Star Coins to take this photo',
      };
    }
  };

  const handleEatInventoryFood = async (itemDefinitionId: string, itemName: string) => {
    setBusy(true);
    try {
      const colItem = MASTER_COLLECTION.find((m) => m.id === itemDefinitionId);
      if (colItem?.modelUrl) setActiveFoodAssetUrl(colItem.modelUrl);
      const res: any = await apiFetch('/api/companion/eat-item', {
        method: 'POST',
        token,
        body: { itemDefinitionId },
      });
      if (Array.isArray(res?.items)) setInventory((prev) => ({ ...prev, items: res.items }));
      if (res?.companion) setCompanion(res.companion);
      pikuSfx.snack();
      triggerChoreo('eat', `Mmm!! Eating my ${itemName}!`);
      showNotice(`🍽️ ${companion.profile.name} enjoyed ${itemName} from the pantry!`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not eat item right now', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSwapFurnitureSlot = async (slotId: string, itemDefinitionId: string | 'base', label: string) => {
    setBusy(true);
    try {
      const res: any = await apiFetch('/api/home/swap-slot', {
        method: 'POST',
        token,
        body: { slotId, itemDefinitionId },
      });
      if (Array.isArray(res?.placements)) setPlacements(res.placements);
      pikuSfx.sparkle();
      showNotice(
        itemDefinitionId === 'none'
          ? `📦 Stored ${label} away in your Furniture Inventory!`
          : itemDefinitionId === 'base'
            ? `↩️ Restored your starter room furniture!`
            : `🏡 Placed ${label} right into ${homeRoomCfg.roomName}!`,
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not swap furniture', true);
    } finally {
      setBusy(false);
    }
  };

  const handleStopCompanionVoice = () => {
    stopCompanionSpeech();
    setSpeakingKey(null);
  };

  const handleSpeakCompanionText = async (key: string, text: string, speciesSlugOverride?: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (speakingKey === key) {
      handleStopCompanionVoice();
      return;
    }
    stopCompanionSpeech();
    setSpeakingKey(key);
    try {
      const res: SpeakResponsePayload = await apiFetch('/api/voice/speak', {
        method: 'POST',
        token,
        body: {
          text: clean,
          speciesSlug: speciesSlugOverride || speciesInfo.slug,
          emotion: companion?.emotion?.primary ?? 'happy',
        },
      });
      await playModeledCompanionSpeech(
        res,
        clean,
        () => {
          setSpeakingKey((cur) => (cur === key ? null : cur));
        },
        companion?.profile?.name ?? 'Companion',
      );
      void loadAll();
    } catch (err) {
      setSpeakingKey(null);
      showNotice(err instanceof Error ? err.message : 'Could not play companion voice', true);
    }
  };

  const handleTranscribeVoiceClip = async (audioBase64: string, mimeType: string): Promise<string | null> => {
    const res: any = await apiFetch('/api/voice/transcribe', {
      method: 'POST',
      token,
      body: { audioBase64, mimeType, language: voiceLanguage },
    });
    void loadAll();
    return res?.transcript ? String(res.transcript) : null;
  };

  const handleExecuteVoiceCommand = async (action: VoiceCommandAction, transcript: string) => {
    const petName = companion?.profile?.name ?? 'Companion';
    const closeOpenOverlays = () => {
      setActivePartnerPlace(null);
      setNoticeboardOpen(null);
      setOwnerChatOpen(false);
      setInspectedWorldPeer(null);
    };

    if (action.type === 'care_feed') {
      closeOpenOverlays();
      if (visitingHome) leaveFriendHome(true);
      if (activeStageDest !== 'home') handleReturnHome(true);
      await handleCareAction('feed', 'eat', 'Mmm, delicious! Thank you!', `${petName} walked over to grab a snack`);
      return;
    }
    if (action.type === 'care_sleep') {
      closeOpenOverlays();
      if (visitingHome) leaveFriendHome(true);
      if (activeStageDest !== 'home') handleReturnHome(true);
      await handleCareAction('rest', 'nap', 'Zzz... cozy nap time!', `${petName} curled up for a cozy nap`);
      return;
    }
    if (action.type === 'care_play') {
      closeOpenOverlays();
      if (visitingHome) leaveFriendHome(true);
      if (activeStageDest !== 'home') handleReturnHome(true);
      await handleCareAction('play', 'play', 'Woohoo! That was so fun!', `Played with ${petName}`);
      return;
    }
    if (action.type === 'care_clean') {
      closeOpenOverlays();
      if (visitingHome) leaveFriendHome(true);
      if (activeStageDest !== 'home') handleReturnHome(true);
      await handleCareAction('comfort', 'comfort', 'Sparkly fresh and happy!', `Freshened up ${petName}`);
      return;
    }
    if (action.type === 'travel' && action.target) {
      closeOpenOverlays();
      if (visitingHome) leaveFriendHome(action.target === 'home');
      if (action.target === 'home') {
        setStageFullscreen(false);
        handleReturnHome(true);
        showNotice(`${petName} returned home to the sanctuary.`);
      } else {
        setTab('explore');
        enterExploreDestination(action.target);
        showNotice(`${petName} headed over to explore ${action.label.replace(/^Travel to\s+/i, '')}!`);
      }
      return;
    }
    if (action.type === 'read_diary') {
      closeOpenOverlays();
      setStageFullscreen(false);
      setTab('diary');
      const latest = diaries[0];
      if (latest?.body) {
        void handleSpeakCompanionText(`diary_voice_${latest.id}`, `${latest.title}. ${latest.body}`);
      } else {
        showNotice(`${petName} has not written a diary page yet.`);
      }
      return;
    }
    if (action.type === 'take_photo') {
      closeOpenOverlays();
      handleUseKitTool({
        id: 'kit_field_camera',
        name: 'Retro Field Camera',
        shortLabel: 'Camera',
        modelUrl: '/models/PIKU_KIT_CAMERA_V01.glb',
        iconUrl: '/icons/kit_camera.png',
        actionType: 'field_camera',
        description: 'Snap a photo of your companion',
      });
      return;
    }
    if (action.type === 'check_friends') {
      closeOpenOverlays();
      setStageFullscreen(false);
      setTab('friends');
      return;
    }
    if (action.type === 'open_tab' && action.target) {
      closeOpenOverlays();
      setStageFullscreen(false);
      const nextTab = action.target as Tab;
      if (nextTab === 'home') {
        if (visitingHome) leaveFriendHome(true);
        handleReturnHome(true);
      } else {
        setTab(nextTab);
      }
      return;
    }
    if (action.type === 'chat' && transcript.trim()) {
      try {
        const res: any = await apiFetch('/api/conversation', {
          method: 'POST',
          token,
          body: { message: transcript.trim() },
        });
        const reply = String(res?.reply ?? '').trim();
        if (reply) {
          triggerChoreo('wave', reply);
          void handleSpeakCompanionText(`voice_chat_${Date.now()}`, reply);
          void loadAll();
        }
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not chat right now', true);
      }
    }
  };

  const handleBuyShopItem = async (itemDefinitionId: string) => {
    setBusy(true);
    try {
      const res: any = await apiFetch('/api/shop/buy', {
        method: 'POST',
        token,
        body: { itemDefinitionId },
      });
      if (Array.isArray(res?.items)) {
        setInventory((prev) => ({ ...prev, items: res.items }));
      }
      if (Array.isArray(res?.placements)) {
        setPlacements(res.placements);
      }
      pikuSfx.sparkle();
      const hasDiningTableNow =
        (Array.isArray(res?.placements) ? res.placements : placements).some(
          (p: any) => p.item_definition_id === 'item_dining_table',
        );
      const destMsg =
        res?.category === 'consumable'
          ? hasDiningTableNow
            ? 'Plated right on your Dining Table (tap it in your room to eat)!'
            : 'Added to your Pantry (buy the Cozy Dining Table to plate meals in your room)!'
          : res?.autoPlaced
            ? 'Placed straight into your Home Sanctuary!'
            : 'Added to your Furniture Inventory (swap anytime)!';
      showNotice(`🛍️ Bought ${res?.purchased ?? 'item'}! ${destMsg} (${res?.remainingCoins ?? 0} 🪙 left)`);
      await loadAll();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Purchase failed', true);
    } finally {
      setBusy(false);
    }
  };
  const avgNeed = Math.round(
    Object.values((companion.needs ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0) /
      Math.max(1, Object.keys(companion.needs ?? {}).length),
  );
  const sparkCount = Math.max(1, Math.min(6, Math.round((avgNeed / 100) * 6)));
  const bubbleText = speechOverride ?? companion.emotion?.context ?? speciesInfo.defaultLines.greeting;

  const handleCareAction = async (
    type: 'feed' | 'play' | 'rest' | 'comfort',
    choreoOnAccept: SanctuaryChoreography,
    acceptSpeech: string,
    acceptNotice: string,
  ) => {
    setBusy(true);
    try {
      const res: any = await apiFetch('/api/companion/interact', {
        method: 'POST',
        token,
        body: { type },
      });
      if (res?.accepted === false) {
        // Mood-aware companion agency: pet politely expresses what it wants right now!
        const line = res.companionLine || "Hmm, I'm not quite in the mood for that right now!";
        setSuggestedCare(res.suggestedAction ?? null);
        triggerChoreo(res.suggestedAction === 'rest' ? 'idle' : 'wave', line);
        showNotice(`💬 ${companion.profile.name}: "${line}"`);
      } else {
        setSuggestedCare(null);
        triggerChoreo(choreoOnAccept, acceptSpeech);
        showNotice(acceptNotice);
      }
      await loadAll();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Something went wrong', true);
    } finally {
      setBusy(false);
    }
  };

  const dismissCatchUp = () => {
    setCatchUpOpen(false);
    apiFetch('/api/companion/catchup/ack', { method: 'POST', token }).catch(() => {});
  };

  return (
    <div className="app-shell">
      {notice && !stageFullscreen && (
        <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
          <span className="dot" />
          <span>{notice.text}</span>
        </div>
      )}

      {catchUpOpen && catchUpData && (
        <CatchUpModal
          companionName={companion.profile.name}
          emotionLabel={companion.emotion?.primary ?? 'happy'}
          accentBg={speciesInfo.accentBg}
          accentText={speciesInfo.accentText}
          data={catchUpData}
          isListeningRecap={speakingKey === 'catchup_recap'}
          onListenRecap={(summaryText) => void handleSpeakCompanionText('catchup_recap', summaryText)}
          onStopRecap={handleStopCompanionVoice}
          onDismiss={dismissCatchUp}
          onOpenDiary={() => {
            dismissCatchUp();
            setTab('diary');
          }}
          onComfortPet={() => {
            dismissCatchUp();
            void handleCareAction(
              'comfort',
              'comfort',
              'Aww, thank you! I missed you so much!',
              `Comforted ${companion.profile.name} after your time away`,
            );
          }}
        />
      )}

      {ownerChatOpen && token && (
        <OwnerChatModal
          token={token}
          initialOtherUser={ownerChatTarget}
          initialMode={ownerChatInitialMode}
          currentDestination={activeStageDest}
          contacts={[
            ...relationships
              .filter((r) => r.otherOwnerUserId)
              .map((r) => ({
                userId: String(r.otherOwnerUserId),
                ownerName: String(r.otherOwnerName ?? 'Owner'),
                petName: String(r.otherCompanionName),
                petHandle: String(r.otherPetHandle ?? r.otherCompanionName),
                isOnline: Boolean(r.otherIsOnline),
              })),
            ...presence
              .filter((p) => p.ownerUserId)
              .map((p) => ({
                userId: String(p.ownerUserId),
                ownerName: String(p.ownerName ?? 'Owner'),
                petName: String(p.companionName),
                petHandle: String(p.petHandle ?? p.companionName),
                isOnline: Boolean(p.isOnline),
              })),
          ]}
          onUnreadChange={setOwnerUnreadCount}
          onClose={() => {
            setOwnerChatOpen(false);
            setOwnerChatTarget(null);
          }}
        />
      )}

      {inspectedWorldPeer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10030,
              background: 'rgba(17, 20, 24, 0.52)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => setInspectedWorldPeer(null)}
          >
            <div
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: 400,
                width: '100%',
                padding: 20,
                borderRadius: 24,
                background: '#ffffff',
                color: '#111114',
                boxShadow: '0 24px 64px rgba(0, 0, 0, 0.3)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
                <div>
                  <div
                    className="section-kicker"
                    style={{ color: inspectedWorldPeer.isOnline ? '#157347' : '#6b7280' }}
                  >
                    {inspectedWorldPeer.isOnline ? '● Online Real Player' : 'Offline Player'}
                  </div>
                  <h3 className="section-heading" style={{ margin: '2px 0 0', color: '#111114', fontSize: 20 }}>
                    🐾 {inspectedWorldPeer.name}
                  </h3>
                  <div style={{ fontSize: 12.5, color: '#4b5563', fontWeight: 600, marginTop: 3 }}>
                    Owner: {inspectedWorldPeer.ownerName ?? 'Player'}
                    {inspectedWorldPeer.petHandle && inspectedWorldPeer.petHandle !== inspectedWorldPeer.name
                      ? ` · ${inspectedWorldPeer.petHandle}`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-circle"
                  onClick={() => setInspectedWorldPeer(null)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {inspectedWorldPeer.companionId && !inspectedWorldPeer.isFriend && (
                  <button
                    type="button"
                    className="btn-black"
                    style={{ flex: '1 1 130px', padding: '10px 12px', fontSize: 12.5 }}
                    disabled={busy}
                    onClick={() => {
                      const targetId = inspectedWorldPeer.companionId!;
                      const targetName = inspectedWorldPeer.name;
                      setInspectedWorldPeer(null);
                      void runAction(
                        () =>
                          apiFetch('/api/friends/requests', {
                            method: 'POST',
                            token,
                            body: { targetCompanionId: targetId },
                          }),
                        `Sent a friend request to ${targetName}!`,
                      );
                    }}
                  >
                    + Add Friend
                  </button>
                )}
                {inspectedWorldPeer.ownerUserId && (
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ flex: '1 1 130px', padding: '10px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      setOwnerChatTarget({
                        userId: inspectedWorldPeer.ownerUserId!,
                        ownerName: inspectedWorldPeer.ownerName ?? 'Owner',
                        petName: inspectedWorldPeer.name,
                        petHandle: inspectedWorldPeer.petHandle ?? inspectedWorldPeer.name,
                        isOnline: Boolean(inspectedWorldPeer.isOnline),
                      });
                      setOwnerChatInitialMode('dm');
                      setInspectedWorldPeer(null);
                      setOwnerChatOpen(true);
                    }}
                  >
                    💬 Message Owner
                  </button>
                )}
                {inspectedWorldPeer.companionId && (
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ flex: '1 1 120px', padding: '10px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      const cid = inspectedWorldPeer.companionId!;
                      const nm = inspectedWorldPeer.name;
                      setInspectedWorldPeer(null);
                      setGiftTarget({ companionId: cid, companionName: nm });
                    }}
                  >
                    🎁 Send Gift
                  </button>
                )}
                {inspectedWorldPeer.companionId && (
                  <button
                    type="button"
                    className="btn-mist"
                    style={{
                      flex: '1 1 120px',
                      padding: '10px 12px',
                      fontSize: 12.5,
                      opacity: inspectedWorldPeer.isOnline ? 1 : 0.55,
                    }}
                    disabled={!inspectedWorldPeer.isOnline}
                    title={inspectedWorldPeer.isOnline ? 'Visit their home' : 'You can only visit a player while they are online'}
                    onClick={() => {
                      const cid = inspectedWorldPeer.companionId!;
                      setInspectedWorldPeer(null);
                      void handleVisitFriendHome(cid);
                    }}
                  >
                    {inspectedWorldPeer.isOnline ? '🏡 Visit Home' : '🌙 Host Offline'}
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {reportTarget && (
        <div className="modal-backdrop" onClick={() => setReportTarget(null)}>
          <div className="modal-sheet catchup-sheet" onClick={(e) => e.stopPropagation()}>
            <button className="icon-circle modal-close" onClick={() => setReportTarget(null)} aria-label="Close">
              ✕
            </button>
            <div className="section-kicker">Community Safety</div>
            <h2 className="section-heading" style={{ fontSize: 20, marginBottom: 6 }}>
              Report {reportTarget.companionName}
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)' }}>
              Let our moderators know if something felt off in the shared world.
            </p>
            <textarea
              className="piku-input"
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe what happened..."
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button className="btn-mist" style={{ flex: 1 }} onClick={() => setReportTarget(null)}>
                Cancel
              </button>
              <button
                className="btn-black"
                style={{ flex: 1 }}
                disabled={busy || !reportReason.trim()}
                onClick={async () => {
                  const target = reportTarget;
                  setReportTarget(null);
                  await runAction(
                    () =>
                      apiFetch('/api/social/report', {
                        method: 'POST',
                        body: { targetCompanionId: target.companionId, reason: reportReason.trim() },
                      }),
                    `Submitted safety report for ${target.companionName}. Thank you!`,
                  );
                }}
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 10,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10500,
            background: '#1E293B',
            color: '#F8FAFC',
            padding: '7px 14px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 800,
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          Offline Mode · Multiplayer, Bazaar, Visits &amp; Cloud Features Paused
        </div>
      )}

      {notifOpen && (
        <NotificationDrawerModal
          companionName={companion.profile.name}
          notifications={notifications}
          unreadCount={unreadNotifs}
          onClose={() => {
            setNotifOpen(false);
            if (unreadNotifs > 0) {
              void markAllNotificationsRead();
            }
          }}
          onMarkRead={(id) => void markNotificationRead(id)}
          onMarkAllRead={() => void markAllNotificationsRead()}
          onClearRead={() => void clearReadNotifications()}
          onNavigateTab={(nextTab) => setTab(nextTab)}
        />
      )}

      {giftTarget && (
        <GiftExchangeModal
          targetCompanionId={giftTarget.companionId}
          targetCompanionName={giftTarget.companionName}
          starCoins={starCoins}
          inventoryItems={inventory.items}
          catalogue={inventory.catalogue}
          busy={busy}
          onClose={() => setGiftTarget(null)}
          onSendGift={(payload) => void handleSendFriendGift(payload)}
        />
      )}

      {tradeTarget && (
        <TradeOfferModal
          target={tradeTarget}
          starCoins={starCoins}
          inventoryItems={inventory.items}
          inventoryCatalogue={inventory.catalogue ?? {}}
          busy={busy}
          onClose={() => setTradeTarget(null)}
          onSubmitTrade={(payload) => void handleCreateTrade(payload)}
        />
      )}

      {/* Clean Airy Top Bar - NO pet switcher once picked, NO clutter labels */}
      <div className="app-topbar">
        <div>
          <div className="topbar-title-sub">{roomDisplayTitle}</div>
          <h1 className="topbar-title">{companion.profile.name}</h1>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="star-coins-pill"
            style={{ cursor: 'pointer', border: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setTab('closet')}
            title="Open Star Coin Shop & Closet"
          >
            <CoinIcon size={16} />
            <span>{starCoins}</span>
          </button>
          {catchUpData && (catchUpData.latestDiary || catchUpData.highlights.length > 0) && (
            <button
              className="icon-circle"
              onClick={() => setCatchUpOpen(true)}
              title="While You Were Away Catch-Up"
              aria-label="Open While You Were Away Catch-Up"
            >
              <MailInboxIcon size={18} />
            </button>
          )}
          {isExploring && (
            <button
              className="btn-mist"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              disabled={busy}
              onClick={() => handleReturnHome(true)}
            >
              <HomeReturnIcon size={16} />
              <span>Return Home</span>
            </button>
          )}
          <button
            className="icon-circle"
            style={{ position: 'relative' }}
            onClick={() => {
              pikuSfx.tap();
              setNotifOpen(true);
            }}
            title={unreadNotifs > 0 ? `Notifications (${unreadNotifs} unread)` : 'Notifications'}
            aria-label={unreadNotifs > 0 ? `Open notifications (${unreadNotifs} unread)` : 'Open notifications'}
          >
            <BellIcon size={18} />
            {unreadNotifs > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -3,
                  right: -3,
                  minWidth: 17,
                  height: 17,
                  padding: '0 4px',
                  borderRadius: 999,
                  background: '#e53935',
                  color: '#ffffff',
                  fontSize: 10,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(229,57,53,0.4)',
                }}
              >
                {unreadNotifs > 9 ? '9+' : unreadNotifs}
              </span>
            )}
          </button>
          <button
            className={`icon-circle ${tab === 'settings' ? 'active' : ''}`}
            style={{ position: 'relative' }}
            onClick={() => {
              pikuSfx.tap();
              setTab(tab === 'settings' ? 'home' : 'settings');
            }}
            title="Settings"
            aria-label="Open Settings"
          >
            <SettingsGearIcon size={18} />
            {ownerUnreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#16a34a',
                  border: '2px solid #ffffff',
                }}
              />
            )}
          </button>
        </div>
      </div>

      {/* Main Responsive Two-Column Sanctuary (Diary & Settings use full page without the sticky pet stage) */}
      <div className={`sanctuary-grid ${(tab === 'diary' || tab === 'settings') && !stageFullscreen ? 'diary-only-page' : ''}`}>
        {/* LEFT COLUMN: PERSISTENT LIVE 3D COMPANION STAGE (Hidden on full-page Diary & Settings screens) */}
        {!((tab === 'diary' || tab === 'settings') && !stageFullscreen) && (
        <div
          className={`stage-sticky-col ${stageFullscreen ? 'is-fullscreen' : ''} ${
            !stageFullscreen &&
            Boolean(
              activeMiniGame ||
                noticeboardOpen ||
                exploreModalOpen ||
                chatModalOpen ||
                closetModalOpen ||
                bookshelfModalOpen ||
                collectionModalOpen ||
                viewedWallPhoto ||
                shelfShowcaseOpen ||
                (unpackModalItems && unpackModalItems.length > 0) ||
                postcardDataUrl,
            )
              ? 'has-modal'
              : ''
          }`}
        >
          <div className="stage-sticky-shield" aria-hidden="true" />
          <div
            ref={stageCardRef}
            className={`stage-card ${stageFullscreen ? 'fullscreen' : ''} ${mobileLandscapeFallback ? 'mobile-landscape' : ''}`}
          >
          <div className="stage-fs-controls">
            {stageFullscreen ? (
              <>
                <span className="stage-glass-pill">{roomDisplayTitle}</span>
                {activeStageDest !== 'home' && worldTotalPickups > 0 && (
                  <span className="stage-glass-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>✦ {worldFoundPickups.length}/{worldTotalPickups} Found ·</span>
                    <CoinValue amount={starCoins} size={13} />
                  </span>
                )}
                {!INDOOR_DESTINATIONS.has(activeStageDest) && (() => {
                  const curW = WEATHER_OPTIONS.find((w) => w.id === weatherMode) ?? WEATHER_OPTIONS[0];
                  return (
                    <span
                      className="stage-glass-pill"
                      title={`Current sky: ${curW.label} (changes naturally as you explore)`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      <span>{curW.emoji}</span>
                      <span>{curW.label}</span>
                    </span>
                  );
                })()}
                <button
                  className="stage-glass-btn"
                  title="Switch Camera Angle & Re-center (Drag to Orbit/Tilt · Scroll/Pinch to Zoom)"
                  onClick={() => {
                    const next: ExploreCameraPreset =
                      cameraPreset === 'scenic' ? 'explorer' : cameraPreset === 'explorer' ? 'closeup' : 'scenic';
                    setCameraPreset(next);
                    setCameraPresetKey((k) => k + 1);
                  }}
                >
                  <span>🎥</span>
                  <span>{cameraPreset === 'scenic' ? 'Wide' : cameraPreset === 'explorer' ? 'Follow' : 'Close'}</span>
                </button>
                {visitingHome ? (
                  <>
                    <button
                      className="stage-glass-btn"
                      title={`Watch ${companion.profile.name} and ${visitingHome.companionName} chat`}
                      onClick={() => void startHomeVisitChat(visitingHome.companionId)}
                    >
                      <span>💬</span>
                      <span>Chat Together</span>
                    </button>
                    <button
                      className="stage-glass-btn"
                      title={`Send a gift to ${visitingHome.companionName}`}
                      onClick={() =>
                        setGiftTarget({
                          companionId: visitingHome.companionId,
                          companionName: visitingHome.companionName,
                        })
                      }
                    >
                      <span>🎁</span>
                      <span>Gift</span>
                    </button>
                    <button
                      className="stage-glass-btn dark"
                      onClick={() => leaveFriendHome(false)}
                    >
                      ↩ Leave Home
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="stage-glass-btn"
                      title="Open Wardrobe, Outfits, Room Style & Shop"
                      onClick={() => setClosetModalOpen(true)}
                    >
                      <span>🚪</span>
                      <span>Closet</span>
                    </button>
                    {activeStageDest === 'home' && (
                      <>
                        <button
                          className="stage-glass-btn"
                          title="Open Trophy Shelf & Inventory"
                          onClick={() => setShelfShowcaseOpen(true)}
                        >
                          <span>🏆</span>
                          <span>Shelf</span>
                        </button>
                        <button
                          className="stage-glass-btn"
                          title="Open Complete Game Collection & 3D Inspector"
                          onClick={() => setCollectionModalOpen(true)}
                        >
                          <span>🎒</span>
                          <span>Items</span>
                        </button>
                        <button
                          className="stage-glass-btn"
                          title="Open Storybook Diary & Memories"
                          onClick={() => setBookshelfModalOpen(true)}
                        >
                          <span>📖</span>
                          <span>Diary</span>
                        </button>
                        <button
                          className="stage-glass-btn"
                          title="Explore Open Worlds"
                          onClick={() => setExploreModalOpen(true)}
                        >
                          <span>🗺️</span>
                          <span>Explore</span>
                        </button>
                      </>
                    )}
                    <button
                      className="stage-glass-btn"
                      title={`Talk with ${companion.profile.name}`}
                      onClick={() => setChatModalOpen(true)}
                    >
                      <span>💬</span>
                      <span>Chat</span>
                    </button>
                  </>
                )}
                {isExploring && (
                  <button
                    className="stage-glass-btn dark"
                    disabled={busy}
                    onClick={() => handleReturnHome(true)}
                  >
                    🏡 Go Home
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  className="stage-glass-btn"
                  onClick={toggleStageFullscreen}
                  title="Expand 3D View to Fullscreen"
                >
                  <span>⛶</span>
                  <span>Fullscreen</span>
                </button>
                {activeStageDest !== 'home' && worldTotalPickups > 0 && (
                  <span className="stage-glass-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>✦ {worldFoundPickups.length}/{worldTotalPickups} Found ·</span>
                    <CoinValue amount={starCoins} size={13} />
                  </span>
                )}
                {!INDOOR_DESTINATIONS.has(activeStageDest) && (() => {
                  const curW = WEATHER_OPTIONS.find((w) => w.id === weatherMode) ?? WEATHER_OPTIONS[0];
                  return (
                    <span
                      className="stage-glass-pill"
                      title={`Current sky: ${curW.label} (changes naturally as you explore)`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      <span>{curW.emoji}</span>
                      <span>{curW.label}</span>
                    </span>
                  );
                })()}
                <button
                  className="stage-glass-btn"
                  title="Switch Camera Angle & Re-center (Drag to Orbit/Tilt · Scroll/Pinch to Zoom)"
                  onClick={() => {
                    const next: ExploreCameraPreset =
                      cameraPreset === 'scenic' ? 'explorer' : cameraPreset === 'explorer' ? 'closeup' : 'scenic';
                    setCameraPreset(next);
                    setCameraPresetKey((k) => k + 1);
                    showNotice(
                      `🎥 Camera: ${next === 'scenic' ? 'Wide Room' : next === 'explorer' ? 'Follow' : 'Close-Up'} (drag to orbit/tilt, scroll/pinch to zoom)`,
                    );
                  }}
                >
                  <span>🎥</span>
                  <span>{cameraPreset === 'scenic' ? 'Wide' : cameraPreset === 'explorer' ? 'Follow' : 'Close'}</span>
                </button>
              </>
            )}
          </div>

          {stageFullscreen && (
            <div className="stage-fs-right">
              <button
                className="stage-glass-btn dark"
                onClick={toggleStageFullscreen}
                title="Exit Fullscreen (Esc)"
              >
                <span>✕</span>
                <span>Exit</span>
              </button>
            </div>
          )}

          <div
            className="speech-float"
            style={{ background: speciesInfo.accentBg, color: speciesInfo.accentText }}
          >
            “{bubbleText}”
          </div>

          {visitingHome && activeStageDest === 'home' && (
            <div className="visiting-home-banner">
              <span>🏡 Visiting {visitingHome.companionName}&apos;s Home</span>
              <button
                type="button"
                style={{ background: '#174632', color: '#ffffff' }}
                onClick={() => void startHomeVisitChat(visitingHome.companionId)}
              >
                💬 Chat
              </button>
              <button
                type="button"
                style={{ background: '#111114', color: '#ffffff' }}
                onClick={() =>
                  setGiftTarget({
                    companionId: visitingHome.companionId,
                    companionName: visitingHome.companionName,
                  })
                }
              >
                🎁 Gift
              </button>
              <button
                type="button"
                style={{ background: 'rgba(17,17,20,0.09)', color: '#111114' }}
                onClick={() => leaveFriendHome(false)}
              >
                ↩ Leave
              </button>
            </div>
          )}

          {activeRest.active && !visitingHome && (
            <div className="rest-recovery-pill" role="status" aria-live="polite">
              <span>{activeRest.kind === 'tent' ? '🏕️ Resting in Camping Tent' : '🛏️ Napping in Bed'}</span>
              <span>·</span>
              <span>⚡ {Math.min(100, Math.round((companion.needs?.energy ?? 70) + restPulseCount * 2))}%</span>
              <span>💛 {Math.min(100, Math.round((companion.needs?.comfort ?? 75) + restPulseCount * 2))}%</span>
              <span className="rest-delta">+Recovering</span>
            </div>
          )}

          {/* Floating Left-Side Cloud-Shaped Thought Bubble showing crisp 3D image of the inspected landmark! */}
          {activeStageDest !== 'home' && inspectedBubble && (
            <button
              type="button"
              className="inspect-cloud-wrap"
              onClick={() => setInspectedBubble(null)}
              title="Tap to dismiss preview"
              aria-label={`Inspecting ${inspectedBubble.title}`}
            >
              <div className="inspect-cloud-body">
                <div className="inspect-cloud-img-wrap">
                  <img
                    src={inspectedBubble.iconUrl}
                    alt={inspectedBubble.title}
                    className="inspect-cloud-img"
                  />
                </div>
                <div className="inspect-cloud-caption">
                  <span className="inspect-cloud-emoji">{inspectedBubble.emoji}</span>
                  <span className="inspect-cloud-title">{inspectedBubble.title}</span>
                </div>
              </div>
              <span className="inspect-cloud-puff p1" aria-hidden="true" />
              <span className="inspect-cloud-puff p2" aria-hidden="true" />
            </button>
          )}

          <div className="stage-viewport-wrap">
          <ThreeStage
            mode="companion"
            speciesSlug={selectedSpecies}
            modelUrl={currentOutfitOption.modelUrl}
            destinationId={visitingHome ? 'home' : activeStageDest}
            choreography={choreo}
            choreographyKey={choreoKey}
            trophyItemIds={visitingHome ? visitingHome.trophyItemIds : trophyItemIds}
            ballTossTriggerKey={ballTossKey}
            activeFoodAssetUrl={activeFoodAssetUrl}
            homeDecorThemeId={visitingHome ? visitingHome.homeDecorTheme : homeDecorThemeId}
            roomPlacements={visitingHome ? visitingHome.placements : placements}
            worldNpcs={activeSession?.npcs ?? []}
            worldPickups={activeSession?.pickups ?? []}
            worldDigSpots={activeSession?.digSpots ?? []}
            livePeers={livePeers}
            playerPoseRef={playerPoseRef}
            teleportSpot={teleportSpot}
            collectedPickupIds={foundPickups.map((p) => p.id)}
            dpadVector={dpadVec}
            autoExplore={autoExplore}
            interactTriggerKey={interactKey}
            cameraPreset={cameraPreset}
            cameraPresetKey={cameraPresetKey}
            kitToolTrigger={kitToolTrigger}
            rotatedLandscape={mobileLandscapeFallback}
            height={stageFullscreen ? '100%' : 440}
            onKitToolResult={(res) => {
              if (typeof res.lanternActive === 'boolean') {
                setKitLanternActive(res.lanternActive);
              }
              if (res.deployedName) {
                setKitDeployedCount((c) => c + 1);
              }
              if (res.snapshotDataUrl) {
                const snapUrl = res.snapshotDataUrl;
                void savePhotoToHomeWall({
                  source: 'player_camera',
                  destinationId: activeStageDest,
                  caption: `${companion.profile.name}'s Field Snap at ${destInfo.label}`,
                  imageDataUrl: snapUrl,
                }).then((saved) => {
                  if (saved.ok) {
                    setPostcardDataUrl(snapUrl);
                    setSpeechOverride(res.message);
                    window.clearTimeout((window as any).__pikuSpeech);
                    (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                    showNotice(
                      `📸 ${res.message}${saved.costCoins > 0 ? ` (-${saved.costCoins} 🪙)` : ''}`,
                    );
                  } else {
                    showNotice(`🪙 ${saved.errorMessage ?? 'Need 5 Star Coins to take a photo!'}`, true);
                  }
                });
                return;
              }
              setSpeechOverride(res.message);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
              showNotice(`🎒 ${res.message}`);

              if (res.bonusPickup) {
                const bp = res.bonusPickup;
                setFoundPickups((prev) =>
                  prev.some((p) => p.id === bp.id) ? prev : [...prev, { ...bp, destId: activeStageDest }],
                );
                const bagEntry: OutingBagItem = {
                  id: bp.id,
                  itemId: bp.itemId,
                  name: bp.name,
                  emoji: bp.emoji,
                  destId: activeStageDest,
                  coins: 12,
                };
                setOutingBag((prev) => [...prev, bagEntry]);
                setLastBagAdded(bagEntry);
                setInspectedBubble({
                  title: `Dug Up ${bp.name}!`,
                  iconUrl: `/item-icons/${bp.itemId}.png`,
                  emoji: bp.emoji,
                  badge: activeKitLoadout.container.shortLabel,
                });
                window.clearTimeout((window as any).__pikuInspectCloud);
                (window as any).__pikuInspectCloud = window.setTimeout(() => setInspectedBubble(null), 5000);
                apiFetch('/api/world/collect', {
                  method: 'POST',
                  body: {
                    itemId: bp.itemId,
                    itemName: bp.name,
                    destinationId: activeStageDest,
                    emoji: bp.emoji,
                  },
                })
                  .then((apiRes: any) => {
                    if (Array.isArray(apiRes?.items)) {
                      setInventory((prev) => ({ ...prev, items: apiRes.items }));
                    }
                  })
                  .catch(() => {});
              } else if (res.bonusCoins && res.bonusCoins > 0) {
                apiFetch('/api/world/activity', {
                  method: 'POST',
                  body: {
                    destinationId: activeStageDest,
                    activityTitle: `Used ${activeKitLoadout.name}`,
                    summary: res.message,
                    weather: weatherMode === 'auto' ? 'breezy' : weatherMode,
                    emoji: '🎒',
                    coins: res.bonusCoins,
                  },
                })
                  .then((apiRes: any) => {
                    if (Array.isArray(apiRes?.items)) {
                      setInventory((prev) => ({ ...prev, items: apiRes.items }));
                    }
                  })
                  .catch(() => {});
              }
            }}
            onTapModel={() => {
              const cycles: Record<string, Array<{ choreo: SanctuaryChoreography; line: string }>> = {
                home: [
                  { choreo: 'wave', line: 'Hehe, hi there!' },
                  { choreo: 'hop', line: 'Boing!! Watch my jump!' },
                  { choreo: 'stretch', line: 'Biiig cozy stretch~' },
                  { choreo: 'celebrate', line: 'Yay!! So happy at home!' },
                  { choreo: 'roll', line: 'Wheee! Tumble roll!' },
                  { choreo: 'shake', line: 'Brbrbr! Fluffing my fur!' },
                  { choreo: 'glide', line: 'Look, I am floating!' },
                  { choreo: 'shy', line: 'Aww, you are making me blush~' },
                  { choreo: 'surprised', line: 'Whoa! You tickled me!' },
                ],
                beach: [
                  { choreo: 'wave', line: 'The ocean breeze feels amazing!' },
                  { choreo: 'hop', line: 'Hopping across the warm sand!' },
                  { choreo: 'swim', line: 'Splish splash! Beach paddle!' },
                  { choreo: 'celebrate', line: 'Best beach day ever!' },
                  { choreo: 'shake', line: 'Shaking the sand off my paws!' },
                  { choreo: 'roll', line: 'Rolling in the sunny sand!' },
                  { choreo: 'glide', line: 'Gliding on the ocean breeze!' },
                ],
                forest: [
                  { choreo: 'wave', line: 'Listen to the whispering pines!' },
                  { choreo: 'hop', line: 'Leaping over mossy roots!' },
                  { choreo: 'glide', line: 'Gliding through the forest mist!' },
                  { choreo: 'celebrate', line: 'I love exploring these woods!' },
                  { choreo: 'shake', line: 'Shaking off pine needles!' },
                  { choreo: 'surprised', line: 'Ooh! Did a firefly just zip by?' },
                  { choreo: 'shy', line: 'Peek-a-boo behind the ferns~' },
                ],
                park: [
                  { choreo: 'wave', line: 'Such a sunny meadow day!' },
                  { choreo: 'hop', line: 'Boing! High meadow jump!' },
                  { choreo: 'roll', line: 'Tumbling on the soft grass!' },
                  { choreo: 'celebrate', line: 'Hooray for Sunbeam Park!' },
                  { choreo: 'glide', line: 'Catching a sunny park breeze!' },
                  { choreo: 'stretch', line: 'Stretching under the warm sun~' },
                ],
                cafe: [
                  { choreo: 'wave', line: 'Smells like warm pastries here!' },
                  { choreo: 'stretch', line: 'Relaxing at Whisker Cafe~' },
                  { choreo: 'shy', line: 'Hehe, cozy cafe vibes~' },
                  { choreo: 'celebrate', line: 'Yum! Best cafe in town!' },
                  { choreo: 'hop', line: 'Happy little espresso hop!' },
                ],
                arcade: [
                  { choreo: 'celebrate', line: 'High-score energy!!' },
                  { choreo: 'hop', line: 'Power-up jump!!' },
                  { choreo: 'wave', line: 'Ready for the next cabinet!' },
                  { choreo: 'roll', line: 'Barrel roll!!' },
                  { choreo: 'surprised', line: 'Whoa! Neon combo!!' },
                ],
                city: [
                  { choreo: 'wave', line: 'Hi everyone in Lantern Plaza!' },
                  { choreo: 'celebrate', line: 'So many lanterns and music!' },
                  { choreo: 'hop', line: 'Skipping across the cobblestones!' },
                  { choreo: 'shy', line: 'Everyone is so friendly here~' },
                  { choreo: 'surprised', line: 'Ooh, look at that shiny stall!' },
                ],
                marketplace: [
                  { choreo: 'wave', line: 'So many cozy stalls to browse!' },
                  { choreo: 'celebrate', line: 'Look at all the handmade crafts!' },
                  { choreo: 'hop', line: 'Happy market hop!' },
                  { choreo: 'shy', line: 'Ooh, I wonder what is at that stall~' },
                  { choreo: 'surprised', line: 'Smells like fresh market croissants!' },
                ],
                hotsprings: [
                  { choreo: 'stretch', line: 'Ahh, the warm mineral mist feels wonderful~' },
                  { choreo: 'wave', line: 'Snowflakes and warm steam all around!' },
                  { choreo: 'celebrate', line: 'Best alpine hot springs day!!' },
                  { choreo: 'shy', line: 'So peaceful beneath the frosted pines~' },
                ],
                crystal_cave: [
                  { choreo: 'surprised', line: 'Whoa!! These amethyst crystals are glowing!' },
                  { choreo: 'wave', line: 'Listen to the echo inside the grotto!' },
                  { choreo: 'hop', line: 'Hopping past the glowing crystal clusters!' },
                  { choreo: 'celebrate', line: 'What a magical underground cavern!!' },
                ],
                floating_ruins: [
                  { choreo: 'glide', line: 'Floating right above the sunlit clouds!!' },
                  { choreo: 'surprised', line: 'Look at the ancient sky runes spinning!' },
                  { choreo: 'hop', line: 'Cloud-high skyward leap!!' },
                  { choreo: 'celebrate', line: 'I can see the whole valley from up here!' },
                ],
                bakery_interior: [
                  { choreo: 'celebrate', line: 'Smells like warm cinnamon rolls and honey glaze!!' },
                  { choreo: 'hop', line: 'Happy pastry hop!!' },
                  { choreo: 'wave', line: 'Ooh, let us peek inside the display case!' },
                  { choreo: 'shy', line: 'May I taste a tiny strawberry tart~?' },
                ],
                observatory: [
                  { choreo: 'surprised', line: 'Look at the brass telescope and spinning planets!!' },
                  { choreo: 'wave', line: 'So many star charts and ancient fossils!' },
                  { choreo: 'glide', line: 'Drifting among the hanging constellations~' },
                  { choreo: 'celebrate', line: 'Starlight Observatory is amazing!!' },
                ],
              };
              const list = cycles[activeStageDest] ?? cycles.home;
              const curIdx = petTapIdxRef.current[activeStageDest] ?? 0;
              const pick = list[curIdx % list.length];
              petTapIdxRef.current[activeStageDest] = (curIdx + 1) % list.length;
              triggerChoreo(pick.choreo, pick.line);
            }}
            onHomeObjectTap={(kind: HomeInteractKind, meta) => {
              // Guest etiquette in a friend's home: ONLY playful toys, seating & strolling allowed (no private modals!)
              if (visitingHome) {
                if (kind === 'ball') {
                  setSpeechOverride(`Ooh!! Catch this, ${visitingHome.companionName}!!`);
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4000);
                  showNotice(`🏐 Playing with ${visitingHome.companionName}'s bouncy ball!`);
                } else if (kind === 'teddy') {
                  setSpeechOverride(`Aww, ${visitingHome.companionName}'s teddy bear is so fluffy!`);
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 3800);
                  showNotice(`🧸 Cuddled ${visitingHome.companionName}'s plush teddy!`);
                } else if (kind === 'bubble_wand') {
                  setSpeechOverride('Pop, pop!! Look at all these bubbles floating around!');
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4000);
                  showNotice(`🫧 Blowing bubbles in ${visitingHome.companionName}'s home!`);
                } else if (kind === 'drum') {
                  setSpeechOverride('Boom-bap!! Listen to this beat!');
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4000);
                  showNotice(`🥁 Playing ${visitingHome.companionName}'s wooden drum!`);
                } else if (kind === 'cushion' || kind === 'armchair') {
                  showNotice(`🪑 Hanging out on ${visitingHome.companionName}'s cozy seat!`);
                }
                return;
              }
              if (kind === 'bed') {
                setSpeechOverride(speciesInfo.defaultLines.rest);
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🌙 ${companion.profile.name} headed to bed for a cozy nap!`);
              } else if (kind === 'bowl') {
                void handleFeedSnack();
              } else if (kind === 'pedestal') {
                const pedDef = displayPedestalItemId ? inventory.catalogue?.[displayPedestalItemId] : null;
                const pedName = pedDef?.name ?? (displayPedestalItemId ? displayPedestalItemId.replace(/^(world_|item_|food_)/, '').replace(/_/g, ' ') : null);
                setSpeechOverride(
                  pedName
                    ? `Look at my ${pedName} gleaming on the velvet pedestal!!`
                    : 'My carved oak Display Pedestal is ready for a crafted creation or treasure!',
                );
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                if (!stageFullscreen) {
                  setClosetSubTab('workshop');
                  setTab('closet');
                } else {
                  setShelfShowcaseOpen(true);
                }
                showNotice(
                  pedName
                    ? `🏛️ Admired ${pedName} on the Display Pedestal! Swap anytime in Workshop & Pedestal.`
                    : '🏛️ Opened Workshop & Pedestal to pick a creation or treasure to display!',
                );
              } else if (kind === 'trophy_shelf') {
                const count = savedWorldTreasures.length;
                setSpeechOverride(
                  count > 0
                    ? `Look at my ${count} open-world treasure${count === 1 ? '' : 's'} gleaming on the shelf!`
                    : 'My Trophy Shelf is ready for treasures from our adventures!',
                );
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                setShelfShowcaseOpen(true);
                showNotice(`🏆 Trophy Shelf: ${count} saved treasure${count === 1 ? '' : 's'} displayed!`);
              } else if (kind === 'ball') {
                setSpeechOverride('Ooh!! Kick it again, I got it!!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4200);
                showNotice(`🏐 ${companion.profile.name} bounded after the bouncy ball!`);
              } else if (kind === 'lamp') {
                showNotice(meta?.lampOn ? '💡 Switched the bedside lamp ON!' : '🌙 Switched the bedside lamp OFF!');
              } else if (kind === 'fern') {
                setSpeechOverride('The fern leaves tickled my nose~');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 3800);
                showNotice('🪴 Rustled the sunlit potted fern!');
              } else if (kind === 'cushion') {
                showNotice(`🛋️ ${companion.profile.name} trotted over to the floor cushion!`);
              } else if (kind === 'teddy') {
                setSpeechOverride('Hehe, my soft plush teddy bear!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4000);
                showNotice(`🧸 ${companion.profile.name} cuddled the plush teddy!`);
              } else if (kind === 'bubble_wand') {
                setSpeechOverride('Ooh!! Look at all the shiny soap bubbles floating up!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4200);
                showNotice('🫧 Blew iridescent soap bubbles across the sanctuary!');
              } else if (kind === 'drum') {
                setSpeechOverride('Boom-bap-ba-da!! Listen to my drumbeat!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4200);
                showNotice(`🥁 ${companion.profile.name} tapped a cheerful rhythm on the toy drum!`);
              } else if (kind === 'armchair') {
                setSpeechOverride('Ooh, my cozy reading armchair~');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4200);
                showNotice(`🪑 ${companion.profile.name} walked over and sat in the cozy armchair!`);
              } else if (kind === 'bookshelf') {
                setSpeechOverride('So many cozy adventure stories on my bookshelf!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4200);
                setBookshelfModalOpen(true);
                showNotice('📚 Opened Storybook Diary & Memories!');
              } else if (kind === 'wardrobe') {
                setClosetModalOpen(true);
                if (!stageFullscreen) setTab('closet');
                showNotice('🚪 Opened your Cottage Wardrobe & Closet!');
              } else if (kind === 'clock') {
                showNotice('🕰️ Ding-dong! The pendulum cottage clock chimed softly.');
              } else if (kind === 'hero_prop') {
                setSpeechOverride(homeRoomCfg.heroPropLine);
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`✨ ${companion.profile.name} admired the ${homeRoomCfg.heroPropName}!`);
              } else if (kind === 'dining_food') {
                const matchedFood =
                  (meta?.foodInstanceId
                    ? ownedSnacks.find((s: any) => String(s.instance_id) === String(meta.foodInstanceId))
                    : null) ??
                  (meta?.foodItemId
                    ? ownedSnacks.find((s: any) => String(s.item_definition_id) === String(meta.foodItemId))
                    : null) ??
                  ownedSnacks[0];
                if (matchedFood) {
                  const def = inventory.catalogue?.[matchedFood.item_definition_id];
                  void handleFeedSnack(matchedFood.instance_id, def?.name ?? meta?.foodName, def?.assetId, matchedFood.item_definition_id);
                } else {
                  setSpeechOverride('Looks like that dish is all gone! Let us pick up more tasty food from the Shop!');
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4400);
                  showNotice('🍽️ Buy fresh meals & treats in the Shop to plate them on your Dining Table!');
                }
              } else if (kind === 'meal_pancake' || kind === 'meal_ramen' || kind === 'meal_pie' || kind === 'dining_table') {
                const targetFoodId =
                  kind === 'meal_pancake'
                    ? 'food_pancake_stack'
                    : kind === 'meal_ramen'
                      ? 'food_ramen_bowl'
                      : kind === 'meal_pie'
                        ? 'food_berry_pie'
                        : null;
                const matchedFood = targetFoodId
                  ? ownedSnacks.find((s: any) => s.item_definition_id === targetFoodId)
                  : ownedSnacks[0];
                if (matchedFood) {
                  const def = inventory.catalogue?.[matchedFood.item_definition_id];
                  void handleFeedSnack(matchedFood.instance_id, def?.name, def?.assetId, matchedFood.item_definition_id);
                } else {
                  setSpeechOverride('My dining table is all set and ready for delicious meals from the Shop!');
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4400);
                  showNotice('🍽️ Buy foods in the Shop or bake in the Kitchen to plate them right on your Dining Table!');
                }
              }
            }}
            onManualMove={() => setAutoExplore(false)}
            onNearbyTargetChange={(t) => setNearbyTarget(t)}
            weatherMode={weatherMode}
            wallPhotos={visitingHome ? (visitingHome.wallPhotos as CompanionPhotoRecord[]) : wallPhotos}
            companionName={visitingHome ? visitingHome.companionName : companion.profile.name}
            roomSpeciesSlug={visitingHostSpec ? visitingHostSpec.speciesSlug : selectedSpecies}
            visitingHost={visitingHostSpec}
            homeVisitors={homeVisitorSpecs}
            homeZone={visitingHome ? 'room' : homeZone}
            displayPedestalItemId={visitingHome ? null : displayPedestalItemId}
            ownedItemIds={
              visitingHome
                ? visitingHome.placements.map((p: any) => p.item_definition_id)
                : inventory.items
                    .filter((i: any) => Number(i.quantity) > 0)
                    .map((i: any) => String(i.item_definition_id))
            }
            ownedDiningFoods={visitingHome ? [] : ownedDiningFoods}
            activeSeason={activeSeason}
            growthStage={growth.stage}
            emotionPrimary={companion.emotion?.primary}
            onWallPhotoTap={(pic) => setViewedWallPhoto(pic)}
            onRestStateChange={(rest) => setActiveRest(rest)}
            onPartnerPlaceInteract={(place) => {
              setActivePartnerPlace(place);
              setPartnerFirstVisitAward(null);
              setSpeechOverride(place.petWelcomeLine);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5400);
              void apiFetch<any>('/api/world/partner-visit', {
                method: 'POST',
                token,
                body: {
                  placeId: place.id,
                  placeName: place.placeName,
                  keepsakeItemId: place.keepsakeItemId,
                  destinationId: place.destinationId,
                },
              })
                .then((res) => {
                  if (res?.firstVisit && res?.awardedKeepsake) {
                    setPartnerFirstVisitAward({
                      id: String(res.awardedKeepsake.id),
                      name: String(res.awardedKeepsake.name),
                      earnedCoins: Number(res.earnedCoins ?? 15),
                    });
                    showNotice(
                      `🎁 ${companion.profile.name} received the ${res.awardedKeepsake.name} (+${res.earnedCoins ?? 15} coins)!`,
                    );
                    void loadAll();
                  }
                })
                .catch(() => {});
            }}
            onSocialPropInteract={({ spec, snapshotDataUrl }) => {
              if (spec.kind === 'photobooth') {
                if (starCoins < 10) {
                  setSpeechOverride('Aww, the Photo Booth costs 10 Star Coins! Let us collect treasures or play a game first!');
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4800);
                  showNotice(`🪙 Photo Booth costs 10 Star Coins (you have ${starCoins}).`, true);
                  return;
                }
                if (snapshotDataUrl) {
                  void savePhotoToHomeWall({
                    source: 'player_photobooth',
                    destinationId: activeStageDest,
                    caption: `${companion.profile.name} at ${destInfo.label} Photo Booth`,
                    imageDataUrl: snapshotDataUrl,
                  }).then((saved) => {
                    if (saved.ok) {
                      setCameraFlashKey((k) => k + 1);
                      setPostcardDataUrl(snapshotDataUrl);
                      setSpeechOverride('Cheese!! I hung our Photo Booth keepsake right on our home wall!!');
                      window.clearTimeout((window as any).__pikuSpeech);
                      (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                      showNotice(
                        `📸 Snapped & hung Photo Booth keepsake on ${companion.profile.name}'s home wall (-${saved.costCoins || 10} 🪙)!`,
                      );
                    } else {
                      showNotice(`🪙 ${saved.errorMessage ?? 'Need 10 Star Coins for the Photo Booth!'}`, true);
                    }
                  });
                }
              } else if (spec.kind === 'campfire') {
                setSpeechOverride('Mmm~ Toasting a golden marshmallow by the crackling campfire!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5400);
                showNotice(`🔥 ${companion.profile.name} warmed up & roasted marshmallows by the Campfire Ring!`);
              } else if (spec.kind === 'noticeboard') {
                setNoticeboardOpen(spec);
                setSpeechOverride('Ooh, let us read all the community notes pinned here!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`📌 Opened ${spec.name}!`);
              }
            }}
            vehicleAltitudeDelta={vehicleAltDelta}
            onVehicleStateChange={(nextVeh) => {
              setActiveVehicle((prev) => {
                if (nextVeh && (!prev || prev.id !== nextVeh.id)) {
                  const line =
                    nextVeh.kind === 'balloon'
                      ? 'Whoa!! Up, up, and away in the Storybook Hot-Air Balloon!!'
                      : nextVeh.kind === 'rowboat'
                        ? 'Row, row, row out across the sparkling turquoise sea~'
                        : 'Wheee!! Cruising around on the Pastel Mint Scooter!!';
                  setSpeechOverride(line);
                  window.clearTimeout((window as any).__pikuSpeech);
                  (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                  showNotice(`${nextVeh.emoji} Boarded ${nextVeh.name}! Use the joystick or WASD to steer.`);
                } else if (!nextVeh && prev) {
                  setVehicleAltDelta(0);
                  showNotice(`🐾 ${companion.profile.name} hopped out of ${prev.name}!`);
                }
                return nextVeh;
              });
            }}
            onLandmarkInteract={(spec) => {
              setSpeechOverride(spec.text);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 6200);
              const cleanTitle = spec.label
                .replace(/^(Inspect|Check|Read|Play|Try|Admire|Visit|Browse|Sit on|Sit in|Sit at|Relax on|Order)\s+/i, '')
                .replace(/\s+Door$/i, ' (Locked)');
              const iconKey = spec.iconKey ?? 'signpost';
              setInspectedBubble({
                title: cleanTitle,
                iconUrl: `/inspect-icons/${iconKey}.png`,
                emoji: spec.emoji,
                badge: spec.kind === 'locked_house' ? 'Locked' : spec.kind === 'coffee_shop' ? 'Treat' : 'Inspect',
              });
              window.clearTimeout((window as any).__pikuInspectCloud);
              (window as any).__pikuInspectCloud = window.setTimeout(() => setInspectedBubble(null), 6500);
              if (spec.kind === 'coffee_shop') {
                showNotice(`${spec.emoji} ${spec.baristaName ?? 'Attendant'} served ${companion.profile.name} a fresh ${spec.drinkName ?? 'treat'}! Taking a seat to enjoy it~`);
              } else if (spec.kind === 'seat') {
                showNotice(`${spec.emoji} ${companion.profile.name} sat down to relax!`);
              } else if (spec.kind === 'locked_house') {
                triggerChoreo('surprised');
                showNotice(`🔒 ${spec.label} - Locked!`);
              } else {
                showNotice(`${spec.emoji} ${spec.label}`);
              }
              if (isInteractiveActivity(spec)) {
                setActiveMiniGame(spec);
              }
            }}
            onPickupCollect={(pickup) => {
              setFoundPickups((prev) =>
                prev.some((p) => p.id === pickup.id) ? prev : [...prev, { ...pickup, destId: activeStageDest }],
              );
              const bagEntry: OutingBagItem = {
                id: pickup.id,
                itemId: pickup.itemId,
                name: pickup.name,
                emoji: pickup.emoji,
                destId: activeStageDest,
                coins: 10,
              };
              setOutingBag((prev) => (prev.some((b) => b.id === bagEntry.id) ? prev : [...prev, bagEntry]));
              setLastBagAdded(bagEntry);
              setSpeechOverride(`Yay!! Tucked ${pickup.emoji} ${pickup.name} into my ${activeKitLoadout.container.shortLabel}! (+10 🪙)`);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
              setInspectedBubble({
                title: `+1 ${pickup.name}`,
                iconUrl: `/item-icons/${pickup.itemId}.png`,
                emoji: pickup.emoji,
                badge: `In ${activeKitLoadout.container.shortLabel}!`,
              });
              window.clearTimeout((window as any).__pikuInspectCloud);
              (window as any).__pikuInspectCloud = window.setTimeout(() => setInspectedBubble(null), 5500);
              showNotice(`✦ Tucked ${pickup.emoji} ${pickup.name} into ${activeKitLoadout.container.name} (+10 🪙)!`);
              apiFetch('/api/world/collect', {
                method: 'POST',
                body: {
                  itemId: pickup.itemId,
                  itemName: pickup.name,
                  destinationId: activeStageDest,
                  emoji: pickup.emoji,
                },
              })
                .then((res: any) => {
                  if (Array.isArray(res?.items)) {
                    setInventory((prev) => ({ ...prev, items: res.items }));
                  }
                })
                .catch(() => {
                  // non-blocking persistence sync
                });
            }}
            onNpcEncounter={(npc, meta) => {
              if (visitingHome && npc.id.startsWith('host_')) {
                void startHomeVisitChat(visitingHome.companionId);
                return;
              }
              setSpeechOverride(`${npc.name}: “${npc.greeting}”`);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5200);
              setMetFriends((prev) =>
                prev.some((f) => f.id === npc.id) ? prev : [...prev, { ...npc, destId: activeStageDest }],
              );
              showNotice(`🐾 Waved at ${npc.name} in ${destInfo.label}!`);
              // ONLY open the Player Action Modal when the user explicitly clicks/taps another player's pet (never on proximity!)
              if (npc.companionId) {
                if (meta?.explicitClick) {
                  setInspectedWorldPeer(npc);
                }
                apiFetch('/api/social/interact', {
                  method: 'POST',
                  body: { targetCompanionId: npc.companionId, destinationId: activeStageDest },
                }).catch(() => {
                  // non-blocking encounter sync
                });
              }
            }}
          />

          {/* Interactive Playable Mini-Game & Live Market Stall Overlay (works inside normal & fullscreen view!) */}
          {activeMiniGame && (
            <WorldMiniGameModal
              spec={activeMiniGame}
              companionName={companion.profile.name}
              cooldownRemainingSec={Math.max(
                0,
                Math.ceil(
                  ((activityCooldownsRef.current[`${activeStageDest}:${activeMiniGame.label}`] ?? 0) - Date.now()) /
                    1000,
                ),
              )}
              onClose={() => setActiveMiniGame(null)}
              onComplete={(reward) => {
                const destNow = activeStageDest;
                const key = `${destNow}:${reward.title}`;
                setActiveMiniGame(null);
                triggerChoreo('celebrate');
                pikuSfx.sparkle();
                apiFetch('/api/world/activity', {
                  method: 'POST',
                  body: {
                    destinationId: destNow,
                    activityTitle: reward.title,
                    summary: reward.summary,
                    weather: weatherMode === 'auto' ? 'breezy' : weatherMode,
                    emoji: reward.emoji,
                    coins: reward.coins,
                  },
                })
                  .then((res: any) => {
                    if (Array.isArray(res?.items)) {
                      setInventory((prev) => ({ ...prev, items: res.items }));
                    }
                    const earned = Number(res?.earnedCoins ?? 0);
                    const cdSec = Number(res?.cooldownRemainingSeconds ?? 0);
                    if (res?.cooldownActive) {
                      activityCooldownsRef.current[key] = Date.now() + Math.max(60, cdSec) * 1000;
                      const mins = Math.max(1, Math.ceil(cdSec / 60));
                      setSpeechOverride(`That was fun! Coin rewards for ${reward.title} recharge in ${mins}m.`);
                      showNotice(`Fun replay! Next Star Coin reward for ${reward.title} unlocks in ${mins}m.`);
                    } else if (res?.dailyCapReached) {
                      setSpeechOverride(`That was so much fun! We hit today's arcade coin limit, back tomorrow!`);
                      showNotice(`Fun replay! Daily Star Coin activity cap reached for today.`);
                    } else {
                      activityCooldownsRef.current[key] = Date.now() + 10 * 60_000;
                      setSpeechOverride(reward.summary);
                      showNotice(
                        earned > 0
                          ? `Completed ${reward.title} (+${earned} Star Coins)!`
                          : `Enjoyed ${reward.title}!`,
                      );
                    }
                    window.clearTimeout((window as any).__pikuSpeech);
                    (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5400);
                  })
                  .catch(() => {
                    setSpeechOverride(`Enjoyed ${reward.title}!`);
                  });
              }}
            />
          )}

          {/* Smooth 360° Round Analog Joystick in BOTH Grand 3D Home Sanctuary & Explore Open Worlds! */}
          <div className="explore-joystick-slot">
            <VirtualJoystick
              size={stageFullscreen ? 116 : 96}
              knobSize={stageFullscreen ? 48 : 38}
              rotatedLandscape={mobileLandscapeFallback}
              ariaLabel="Move companion"
              onChange={(v) => {
                if (activeStageDest !== 'home' && (Math.abs(v.x) > 0.05 || Math.abs(v.y) > 0.05)) {
                  setAutoExplore(false);
                }
                setDpadVec(v);
              }}
            />
          </div>

          {/* Camera Shutter Flash FX */}
          {cameraFlashKey > 0 && <div key={cameraFlashKey} className="camera-shutter-flash" aria-hidden="true" />}

          {/* On-Screen Interactive 2.5D Adventure Kit Dock (Floating translucent right inside the 3D viewport - zero white background strip!) */}
          {activeStageDest !== 'home' && advKit && (
            <AdventureKitDock
              loadout={activeKitLoadout}
              bagItems={outingBag}
              lastAddedItem={lastBagAdded}
              lanternActive={kitLanternActive}
              deployedCount={kitDeployedCount}
              onUseTool={handleUseKitTool}
              onSwitchKit={(nextKitId) => {
                setAdvKit(nextKitId);
                setKitLanternActive(false);
                showNotice(`🎒 Switched to ${getAdventureKitLoadout(nextKitId).name}!`);
              }}
              onRequestUnpack={() => {
                if (outingBag.length === 0) return;
                setUnpackModalItems(outingBag.slice());
                setOutingBag([]);
                setLastBagAdded(null);
              }}
            />
          )}

          {activeStageDest !== 'home' && (
            <div className="explore-actions-right">
                {activeVehicle?.kind === 'balloon' && !activeVehicle.landing && (
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="auto-explore-btn active"
                      onPointerDown={() => setVehicleAltDelta(1)}
                      onPointerUp={() => setVehicleAltDelta(0)}
                      onPointerLeave={() => setVehicleAltDelta(0)}
                      onPointerCancel={() => setVehicleAltDelta(0)}
                      title="Hold to climb higher (or press E)"
                    >
                      <span>🔥</span>
                      <span>Climb ({activeVehicle.altitude.toFixed(1)}m)</span>
                    </button>
                    <button
                      type="button"
                      className="auto-explore-btn"
                      onPointerDown={() => setVehicleAltDelta(-1)}
                      onPointerUp={() => setVehicleAltDelta(0)}
                      onPointerLeave={() => setVehicleAltDelta(0)}
                      onPointerCancel={() => setVehicleAltDelta(0)}
                      title="Hold to lower altitude (or press Q)"
                    >
                      <span>⬇️</span>
                      <span>Lower</span>
                    </button>
                  </div>
                )}
                {companion.activeAdventure && !activeVehicle && (
                  <button
                    type="button"
                    className={`auto-explore-btn ${autoExplore ? 'active' : ''}`}
                    onClick={() => setAutoExplore((v) => !v)}
                  >
                    <span>🧭</span>
                    <span>{autoExplore ? 'Auto-Explore: ON' : 'Auto-Explore: OFF'}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`interact-action-btn ${nearbyTarget.kind ? 'hot' : ''}`}
                  onClick={() => setInteractKey((k) => k + 1)}
                >
                  <span>{nearbyTarget.emoji}</span>
                  <span>{nearbyTarget.label}</span>
                </button>
            </div>
          )}

          {/* Fullscreen-Safe Toast (renders in Top Layer during native Fullscreen & Mobile Landscape!) */}
          {stageFullscreen && notice && (
            <div className={`dynamic-toast stage-fs-toast ${notice.error ? 'error' : ''}`}>
              <span className="dot" />
              <span>{notice.text}</span>
            </div>
          )}

          {/* Fullscreen-Safe Interactive Modals (rendered inside stageCardRef so native Fullscreen & Mobile Landscape ALWAYS show them on top!) */}
          {noticeboardOpen && (
            <div className="modal-backdrop" onClick={() => setNoticeboardOpen(null)}>
              <div className="fs-interactive-modal" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div className="section-kicker">Shared World Community Board</div>
                    <h2 className="section-heading">📌 {noticeboardOpen.name}</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setNoticeboardOpen(null)} aria-label="Close noticeboard">
                    ✕
                  </button>
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                  Who Is Visiting Right Now ({presence.length})
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                  {presence.length === 0 ? (
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Quiet morning in the valley, more friends visit soon!</span>
                  ) : (
                    presence.slice(0, 8).map((p) => {
                      const dTheme = DEST_THEME[p.destinationId] ?? DEST_THEME.park;
                      return (
                        <span
                          key={p.companionId}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            background: '#f3efe6',
                            fontSize: 12,
                            fontWeight: 800,
                            color: '#1b1a20',
                          }}
                        >
                          🐾 {p.companionName} · {dTheme.emoji} {dTheme.label}
                        </span>
                      );
                    })
                  )}
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                  Pinned Community Notes ({boardNotes.length})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 9, maxHeight: 215, overflowY: 'auto', marginBottom: 12 }}>
                  {boardLoading ? (
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Loading pinned notes...</div>
                  ) : boardNotes.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      No notes pinned here yet. Be the first owner to leave a note for everyone exploring {destInfo.label}!
                    </div>
                  ) : (
                    boardNotes.map((note) => (
                      <div
                        key={note.id}
                        style={{
                          background: note.color,
                          borderRadius: 16,
                          padding: '11px 12px',
                          boxShadow: '0 4px 12px rgba(24, 18, 12, 0.08)',
                          border: '1px solid rgba(17, 17, 20, 0.06)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 900, opacity: 0.78, marginBottom: 4 }}>
                            📌 {note.authorPetName} ({note.authorOwnerName})
                          </div>
                          <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.4, color: '#1e1c24' }}>{note.text}</div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <button
                            type="button"
                            style={{
                              border: 'none',
                              background: 'rgba(255,255,255,0.72)',
                              borderRadius: 999,
                              padding: '3px 8px',
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: 'pointer',
                              color: note.likedByMe ? '#be123c' : '#374151',
                            }}
                            onClick={() => {
                              pikuSfx.tap();
                              apiFetch(`/api/world/noticeboard/${encodeURIComponent(note.id)}/like`, {
                                method: 'POST',
                                token,
                              })
                                .then((res: any) => {
                                  setBoardNotes((prev) =>
                                    prev.map((n) =>
                                      n.id === note.id
                                        ? { ...n, likedByMe: Boolean(res?.liked), likesCount: Number(res?.likesCount ?? n.likesCount) }
                                        : n,
                                    ),
                                  );
                                })
                                .catch(() => {});
                            }}
                          >
                            {note.likedByMe ? '❤️' : '🤍'} {note.likesCount}
                          </button>
                          {note.isMine && (
                            <button
                              type="button"
                              style={{
                                border: 'none',
                                background: 'transparent',
                                fontSize: 11,
                                fontWeight: 800,
                                color: '#991b1b',
                                cursor: 'pointer',
                              }}
                              onClick={() => {
                                apiFetch(`/api/world/noticeboard/${encodeURIComponent(note.id)}`, {
                                  method: 'DELETE',
                                  token,
                                })
                                  .then(() => {
                                    setBoardNotes((prev) => prev.filter((n) => n.id !== note.id));
                                  })
                                  .catch(() => {});
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  className="chat-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = noticeNoteInput.trim();
                    if (!trimmed) return;
                    apiFetch('/api/world/noticeboard', {
                      method: 'POST',
                      token,
                      body: { destinationId: activeStageDest, text: trimmed },
                    })
                      .then((res: any) => {
                        if (res?.note) {
                          setBoardNotes((prev) => [res.note, ...prev]);
                        }
                        setNoticeNoteInput('');
                        pikuSfx.sparkle();
                        showNotice(`📌 Pinned ${companion.profile.name}'s note onto ${noticeboardOpen.name}!`);
                      })
                      .catch((err) => {
                        showNotice(err instanceof Error ? err.message : 'Could not pin note', true);
                      });
                  }}
                >
                  <input
                    placeholder={`Pin a real note for all players in ${destInfo.label}...`}
                    maxLength={220}
                    value={noticeNoteInput}
                    onChange={(e) => setNoticeNoteInput(e.target.value)}
                  />
                  <button className="chat-send-btn" type="submit" aria-label="Pin note">
                    📌
                  </button>
                </form>
              </div>
            </div>
          )}

          {exploreModalOpen && (
            <div className="modal-backdrop" onClick={() => setExploreModalOpen(false)}>
              <div className="fs-interactive-modal" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div className="section-kicker">Fantasy World Outings</div>
                    <h2 className="section-heading">Where should {companion.profile.name} explore?</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setExploreModalOpen(false)} aria-label="Close explore picker">
                    ✕
                  </button>
                </div>
                <div className="dest-stack" style={{ maxHeight: 320, overflowY: 'auto', paddingRight: 2 }}>
                  {destinations
                    .filter((d) => d.id !== 'home')
                    .map((d) => {
                      const theme = DEST_THEME[d.id] ?? DEST_THEME.park;
                      const hereNow = presence.filter((p) => p.destinationId === d.id);
                      return (
                        <div
                          key={d.id}
                          className={`dest-stack-card ${advDest === d.id ? 'selected' : ''}`}
                          style={{ background: theme.cardBg, color: theme.cardText }}
                          onClick={() => {
                            enterExploreDestination(d.id);
                            triggerChoreo('wave', `Ooh! Off to ${theme.label}!`);
                            setExploreModalOpen(false);
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 14.5, fontWeight: 900 }}>
                                {theme.emoji} {d.name}
                              </span>
                              {hereNow.length > 0 && (
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 800,
                                    padding: '2px 8px',
                                    borderRadius: 999,
                                    background: 'rgba(255,255,255,0.22)',
                                  }}
                                >
                                  🐾 {hereNow.map((p) => p.companionName).join(', ')} here
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, opacity: 0.88, marginTop: 2 }}>{d.description}</div>
                          </div>
                          <span style={{ fontSize: 16, fontWeight: 900 }}>→</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {chatModalOpen && (
            <div className="modal-backdrop" onClick={() => setChatModalOpen(false)}>
              <div className="fs-interactive-modal" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Direct Companion Chat</div>
                    <h2 className="section-heading">Talk with {companion.profile.name}</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setChatModalOpen(false)} aria-label="Close chat">
                    ✕
                  </button>
                </div>
                <div className="chat-feed" style={{ maxHeight: 260, minHeight: 140, marginBottom: 10 }}>
                  {messages.length === 0 && (
                    <div className="chat-row companion">
                      <div className="chat-avatar" style={{ background: speciesInfo.accentBg }}>
                        <img src={`/pet-avatars/${speciesInfo.slug}.png`} alt={companion.profile.name} />
                      </div>
                      <div className="chat-bubble companion">
                        Hi!! Say hello or ask me about my day, my outfit, or where I want to explore next!
                      </div>
                    </div>
                  )}
                  {messages.slice(-8).map((m) => {
                    const isComp = m.role === 'companion';
                    return (
                      <div key={m.id} className={`chat-row ${isComp ? 'companion' : 'player'}`}>
                        {isComp && (
                          <div className="chat-avatar" style={{ background: speciesInfo.accentBg }}>
                            <img src={`/pet-avatars/${speciesInfo.slug}.png`} alt={companion.profile.name} />
                          </div>
                        )}
                        <div className={`chat-bubble ${isComp ? 'companion' : 'player'}`}>
                          <div>{m.content}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  className="chat-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatInput.trim()) return;
                    const msg = chatInput.trim();
                    setChatInput('');
                    triggerChoreo('wave');
                    runAction(
                      () => apiFetch('/api/conversation', { method: 'POST', body: { message: msg } }),
                      undefined,
                      `${companion.profile.name} is thinking...`,
                    );
                  }}
                >
                  <input
                    placeholder={`Message ${companion.profile.name}...`}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                  />
                  <button className="chat-send-btn" disabled={busy} type="submit" aria-label="Send">
                    ↑
                  </button>
                </form>
              </div>
            </div>
          )}

          {closetModalOpen && (
            <div className="modal-backdrop" onClick={() => setClosetModalOpen(false)}>
              <div className="fs-interactive-modal" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div className="section-kicker">Cottage Wardrobe & Room Style</div>
                    <h2 className="section-heading">Dress {companion.profile.name}</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setClosetModalOpen(false)} aria-label="Close closet">
                    ✕
                  </button>
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                  {speciesInfo.outfitThemeName ?? 'Outfits'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 14 }}>
                  {speciesInfo.outfitStates.map((opt) => {
                    const active = outfitState === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={active ? 'btn-black' : 'btn-mist'}
                        style={{ padding: '8px 13px', fontSize: 12.5 }}
                        onClick={() => selectOutfitState(opt.id)}
                      >
                        {opt.shortLabel} {active ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                  Home Wallpaper & Floor Style
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  {HOME_DECOR_THEMES.map((theme) => {
                    const active = homeDecorThemeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => selectHomeDecorTheme(theme.id, theme.label)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 11px',
                          borderRadius: 999,
                          border: active ? '2px solid #111114' : '1.5px solid rgba(17,17,20,0.12)',
                          background: active ? '#111114' : '#f4f5f7',
                          color: active ? '#ffffff' : '#111114',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            background: theme.swatch,
                            border: '1px solid rgba(0,0,0,0.18)',
                          }}
                        />
                        {theme.label}
                      </button>
                    );
                  })}
                </div>

                {shopItems.length > 0 && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Star Coin Shop
                      </div>
                      <span className="star-coins-pill">
                        <CoinValue amount={starCoins} size={14} />
                      </span>
                    </div>
                    <div className="shop-grid" style={{ maxHeight: 240, overflowY: 'auto', paddingBottom: 4 }}>
                      {shopItems.map((entry: any) => {
                        const def = entry.definition;
                        const alreadyOwned =
                          entry.tag !== 'Treat' &&
                          inventory.items.some(
                            (it: any) => it.item_definition_id === entry.itemDefinitionId && Number(it.quantity) > 0,
                          );
                        const canAfford = starCoins >= entry.priceCoins;
                        return (
                          <div key={entry.itemDefinitionId} className="shop-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <img
                                src={getItemThumbnailUrl(entry.itemDefinitionId)}
                                alt=""
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 8,
                                  objectFit: 'contain',
                                  background: '#f5f6f8',
                                  padding: 2,
                                }}
                              />
                              <span className="shop-tag">{alreadyOwned ? 'Owned ✓' : entry.tag}</span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 900, marginTop: 2 }}>{def?.name ?? entry.itemDefinitionId}</div>
                            <button
                              type="button"
                              className={alreadyOwned ? 'btn-mist' : canAfford ? 'btn-black' : 'btn-mist'}
                              disabled={busy || alreadyOwned || !canAfford}
                              style={{
                                marginTop: 6,
                                padding: '6px 8px',
                                fontSize: 11.5,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                              onClick={() => void handleBuyShopItem(entry.itemDefinitionId)}
                            >
                              {alreadyOwned ? (
                                'Owned ✓'
                              ) : canAfford ? (
                                <>
                                  <span>Buy ·</span>
                                  <CoinValue amount={entry.priceCoins} size={12} />
                                </>
                              ) : (
                                <>
                                  <span>Need</span>
                                  <CoinValue amount={entry.priceCoins} size={12} />
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                <button type="button" className="btn-black" style={{ width: '100%', marginTop: 14 }} onClick={() => setClosetModalOpen(false)}>
                  Done Dressing
                </button>
              </div>
            </div>
          )}

          {bookshelfModalOpen && (
            <div className="modal-backdrop" onClick={() => setBookshelfModalOpen(false)}>
              <div className="fs-interactive-modal fantasy-diary-modal" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Fantasy Storybook Journal</div>
                    <h2 className="section-heading">{companion.profile.name}&apos;s Diary</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setBookshelfModalOpen(false)} aria-label="Close storybook">
                    ✕
                  </button>
                </div>
                <FantasyDiaryBook
                  companionName={companion.profile.name}
                  speciesSlug={selectedSpecies}
                  entries={diaries}
                  moodyNote={
                    String(companion.emotion?.context ?? '').toLowerCase().includes('moody')
                      ? String(companion.emotion?.context)
                      : null
                  }
                  onComfort={() =>
                    void handleCareAction(
                      'comfort',
                      'comfort',
                      'Thank you for comforting me! I feel so much warmer now!',
                      `${companion.profile.name} cheered right up after your warm comfort!`,
                    )
                  }
                  onMarkRead={markDiaryRead}
                  onMarkAllRead={markAllDiariesRead}
                  speakingKey={speakingKey}
                  onReadAloud={(entry) =>
                    void handleSpeakCompanionText(`diary_${entry.id}`, `${entry.title}. ${entry.body}`)
                  }
                  onStopReadAloud={handleStopCompanionVoice}
                  compact
                />
              </div>
            </div>
          )}

          {collectionModalOpen && (
            <div className="modal-backdrop" onClick={() => setCollectionModalOpen(false)}>
              <div className="fs-interactive-modal" style={{ width: 'min(640px, 94%)' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Full Game Inventory & 3D Inspector</div>
                    <h2 className="section-heading">🎒 {companion.profile.name}&apos;s Collection</h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setCollectionModalOpen(false)} aria-label="Close collection">
                    ✕
                  </button>
                </div>
                <CollectionEncyclopedia
                  inventoryItems={inventory.items}
                  roomPlacements={placements}
                  shopItems={shopItems}
                  starCoins={starCoins}
                  busy={busy}
                  onEatFood={(id, name) => void handleEatInventoryFood(id, name)}
                  onSwapFurniture={(slotId, itemId, label) => void handleSwapFurnitureSlot(slotId, itemId, label)}
                  onBuyShopItem={(itemId) => void handleBuyShopItem(itemId)}
                />
              </div>
            </div>
          )}

          {viewedWallPhoto && (
            <div className="modal-backdrop" onClick={() => setViewedWallPhoto(null)}>
              <div className="fs-interactive-modal" style={{ width: 'min(460px, 92%)' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Framed Home Wall Memory</div>
                    <h2 className="section-heading">
                      🖼️ {viewedWallPhoto.friend_name ? `With ${viewedWallPhoto.friend_name}` : `${companion.profile.name}'s Snapshot`}
                    </h2>
                  </div>
                  <button type="button" className="icon-circle" onClick={() => setViewedWallPhoto(null)} aria-label="Close framed photo">
                    ✕
                  </button>
                </div>
                <div className="postcard-frame" style={{ marginBottom: 12 }}>
                  <img
                    src={getStorybookPhotoUrl(viewedWallPhoto, companion.profile.name, selectedSpecies)}
                    alt={viewedWallPhoto.caption}
                    className="postcard-img"
                  />
                  <div className="postcard-caption">
                    <span>{viewedWallPhoto.caption}</span>
                    <span className="postcard-stamp">
                      {new Date(viewedWallPhoto.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <button type="button" className="btn-black" style={{ width: '100%' }} onClick={() => setViewedWallPhoto(null)}>
                  Back to {homeRoomCfg.roomName}
                </button>
              </div>
            </div>
          )}

          {shelfShowcaseOpen && (
            <div className="modal-backdrop" onClick={() => setShelfShowcaseOpen(false)}>
              <div className="modal-card unpack-modal-card" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ textAlign: 'left' }}>
                    <div className="section-kicker">Home Trophy Shelf & Inventory</div>
                    <h2 className="section-heading">
                      {companion.profile.name}&apos;s Treasures ({savedWorldTreasures.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="icon-circle"
                    onClick={() => setShelfShowcaseOpen(false)}
                    aria-label="Close trophy showcase"
                  >
                    ✕
                  </button>
                </div>
                {savedWorldTreasures.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--muted)', margin: '12px 0 16px' }}>
                    Your oak Trophy Shelf is ready! Explore open worlds and dig up buried X-mounds to fill all 10 3D display slots!
                  </p>
                ) : (
                  <div className="unpack-spilled-grid" style={{ maxHeight: 260 }}>
                    {savedWorldTreasures.map((it: any) => {
                      const defId = String(it.item_definition_id || '');
                      const rawId = resolveTrophy3dSlug(defId) ?? 'diamond';
                      const def = inventory.catalogue?.[defId];
                      return (
                        <div key={it.instance_id} className="unpack-item-card">
                          <img src={`/item-icons/${rawId}.png`} alt={def?.name ?? rawId} className="unpack-item-img" />
                          <div className="unpack-item-name">{def?.name ?? rawId}</div>
                          <div className="unpack-item-coins">×{it.quantity}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="unpack-summary-bar" style={{ marginTop: 8, marginBottom: 10 }}>
                  <CoinValue amount={`${starCoins} Star Coins`} size={14} />
                  <span>{inventory.items.length} Total Inventory Entries</span>
                </div>
                <button type="button" className="btn-black" style={{ width: '100%' }} onClick={() => setShelfShowcaseOpen(false)}>
                  Back to {homeRoomCfg.roomName}
                </button>
              </div>
            </div>
          )}

          {unpackModalItems && unpackModalItems.length > 0 && (
            <AdventureUnpackModal
              loadout={activeKitLoadout}
              companionName={companion.profile.name}
              items={unpackModalItems}
              onDone={() => {
                setUnpackModalItems(null);
                if (!stageFullscreen) setTab('closet');
                else setShelfShowcaseOpen(true);
                showNotice(`✨ Emptied ${unpackModalItems.length} adventure treasures into Inventory & Trophy Shelf!`);
              }}
            />
          )}

          {postcardDataUrl && (
            <PhotoPostcardModal
              dataUrl={postcardDataUrl}
              companionName={companion.profile.name}
              destinationLabel={destInfo.label}
              onClose={() => setPostcardDataUrl(null)}
            />
          )}
          </div>
        </div>
        <div className="stage-scroll-fade-veil" aria-hidden="true" />
      </div>
        )}

        {/* RIGHT COLUMN: ACTIVE TAB CONTENT */}
        <div className="panel-stack">
          {tab !== 'diary' && <div className="desktop-scroll-fade-veil" aria-hidden="true" />}
          {/* ---------------- HOME TAB ---------------- */}
          {tab === 'home' && (
            <>
              {/* Pip-style Happiness & Bond 6-Spark Card */}
              <div className="clean-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div className="section-kicker">
                      Feeling {companion.emotion.primary}
                      {companion.emotion.secondary ? ` & ${companion.emotion.secondary}` : ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
                      <span style={{ fontSize: 32, fontWeight: 900, letterSpacing: '-0.03em' }}>{sparkCount}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>
                        of 6 sparks · {avgNeed}% wellbeing
                      </span>
                    </div>
                  </div>
                  <button
                    className="icon-circle dark"
                    disabled={busy}
                    title="Give Comfort"
                    onClick={() =>
                      void handleCareAction(
                        'comfort',
                        'comfort',
                        'Thank you for comforting me!',
                        `${companion.profile.name} leaned in warmly!`,
                      )
                    }
                  >
                    +
                  </button>
                </div>

                <div className="spark-bars">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="spark-bar"
                      style={{
                        background:
                          n <= sparkCount ? (n === sparkCount ? '#111114' : speciesInfo.accentBg) : 'var(--mist)',
                        color: n === sparkCount ? '#ffffff' : 'var(--muted)',
                      }}
                    >
                      {n}
                    </div>
                  ))}
                </div>

                {/* 3 Pastel Care Cards (Pip Style - with Mood-Aware Companion Agency!) */}
                <div className="care-tiles" style={{ marginTop: 16 }}>
                  <button
                    className={`care-tile ${suggestedCare === 'feed' ? 'care-suggested' : ''}`}
                    style={{ background: '#FFF1E6' }}
                    disabled={busy}
                    onClick={() => void handleFeedSnack()}
                  >
                    <div className="care-tile-title">Berries</div>
                    <div className="care-tile-sub">
                      {suggestedCare === 'feed' ? '✨ Wants food!' : 'Free light nibble'}
                    </div>
                    <div className="care-tile-icon">🍓</div>
                  </button>

                  <button
                    className={`care-tile ${suggestedCare === 'play' ? 'care-suggested' : ''}`}
                    style={{ background: '#EFEAFF' }}
                    disabled={busy}
                    onClick={() =>
                      void handleCareAction(
                        'play',
                        'play',
                        speciesInfo.defaultLines.play,
                        `Played together with ${companion.profile.name}!`,
                      )
                    }
                  >
                    <div className="care-tile-title">Play</div>
                    <div className="care-tile-sub">
                      {suggestedCare === 'play' ? '✨ Wants this!' : 'Happy jump'}
                    </div>
                    <div className="care-tile-icon">🎾</div>
                  </button>

                  <button
                    className={`care-tile ${suggestedCare === 'rest' ? 'care-suggested' : ''}`}
                    style={{ background: '#E3F7EC' }}
                    disabled={busy}
                    onClick={() =>
                      void handleCareAction(
                        'rest',
                        'nap',
                        speciesInfo.defaultLines.rest,
                        `${companion.profile.name} walked to bed and closed its eyes for a nap.`,
                      )
                    }
                  >
                    <div className="care-tile-title">Rest</div>
                    <div className="care-tile-sub">
                      {suggestedCare === 'rest' ? '✨ Wants this!' : 'Sleep in bed'}
                    </div>
                    <div className="care-tile-icon">🌙</div>
                  </button>
                </div>

                {/* Owned Pantry Treats & Owned Toys (strictly earned, crafted, or starter food, zero free unowned items!) */}
                {activeStageDest === 'home' && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {placements.some((p: any) => p.item_definition_id === 'toy_bouncy_ball') && (
                        <button
                          className="btn-mist"
                          style={{ padding: '7px 11px', fontSize: 12 }}
                          disabled={busy}
                          onClick={() => void handleTossBall()}
                        >
                          🏐 Toss Ball
                        </button>
                      )}
                      {ownedSnacks.map((sn: any) => {
                        const def = inventory.catalogue?.[sn.item_definition_id];
                        const icon =
                          sn.item_definition_id === 'food_starlight_cupcake'
                            ? '🧁'
                            : sn.item_definition_id === 'food_frosted_donut'
                              ? '🍩'
                              : sn.item_definition_id === 'food_berry_smoothie' || sn.item_definition_id === 'food_crafted_starlight_elixir'
                                ? '✨'
                                : sn.item_definition_id === 'food_pancake_stack'
                                  ? '🥞'
                                  : sn.item_definition_id === 'food_ramen_bowl'
                                    ? '🍜'
                                    : sn.item_definition_id === 'food_berry_pie' || sn.item_definition_id === 'food_crafted_apple_tart'
                                      ? '🥧'
                                      : sn.item_definition_id === 'food_crafted_forest_cocoa'
                                        ? '☕'
                                        : '🍎';
                        return (
                          <button
                            key={sn.instance_id}
                            className="btn-mist"
                            style={{ padding: '7px 11px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() => void handleFeedSnack(sn.instance_id, def?.name, def?.assetId, sn.item_definition_id)}
                          >
                            {icon} {def?.name ?? 'Treat'} (×{sn.quantity})
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        🎨 Room Style:
                      </span>
                      {HOME_DECOR_THEMES.map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          title={`Room Style: ${th.label}`}
                          onClick={() => selectHomeDecorTheme(th.id, th.label)}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: th.swatch,
                            border: homeDecorThemeId === th.id ? '2.5px solid #111114' : '1.5px solid rgba(0,0,0,0.16)',
                            cursor: 'pointer',
                            transform: homeDecorThemeId === th.id ? 'scale(1.14)' : 'scale(1)',
                            transition: 'transform 0.14s ease',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Incoming Unwrapped Friend Gifts Banner (shows on login!) */}
              {unopenedGifts.length > 0 && (
                <div
                  className="clean-card"
                  style={{
                    background: 'linear-gradient(135deg, #FFF3F8, #FFF8E6)',
                    border: '1.5px solid #F3BDD4',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div className="section-kicker" style={{ color: '#9D174D' }}>
                      🎁 You Received {unopenedGifts.length} Friend Gift{unopenedGifts.length === 1 ? '' : 's'}!
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#171A26' }}>
                      {unopenedGifts[0].senderName} gifted you <b>{unopenedGifts[0].giftLabel}</b>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-black"
                    style={{ padding: '8px 14px', fontSize: 12.5 }}
                    onClick={() => setActiveUnwrapGift(unopenedGifts[0])}
                  >
                    🎁 Unwrap &amp; Explore in 3D
                  </button>
                </div>
              )}

              {/* Growth Stage, Garden Yard & Daily Random Wishes */}
              <GrowthWishesCard
                companionName={companion.profile.name}
                growth={growth}
                wishes={wishes}
                homeZone={homeZone}
                busy={busy}
                onClaimWish={(wishId) => void handleClaimWish(wishId)}
                onChangeHomeZone={(zone) => void handleChangeHomeZone(zone)}
              />

              {/* Live Home Visitors Banner (Host sees guests right in their home & can kick them out!) */}
              {!visitingHome && activeHomeVisitors.length > 0 && (
                <div
                  className="clean-card"
                  style={{
                    background: 'linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)',
                    border: '1.5px solid rgba(217, 119, 6, 0.35)',
                  }}
                >
                  <div className="section-kicker" style={{ color: '#b45309' }}>Live Guests in Your Sanctuary</div>
                  <h2 className="section-heading" style={{ marginBottom: 8 }}>
                    🏡 Visitors in Your Home ({activeHomeVisitors.length})
                  </h2>
                  {activeHomeVisitors.map((v) => (
                    <div key={v.visitId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                          🐾 {v.visitorName}{' '}
                          {v.visitorUsername && (
                            <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280' }}>@{v.visitorUsername}</span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          Owner: {v.visitorOwnerName} is visiting your room right now
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-mist danger"
                        style={{ padding: '7px 12px', fontSize: 12, fontWeight: 800 }}
                        disabled={busy}
                        onClick={() => void handleKickHomeVisitor(v.visitId, v.visitorName)}
                      >
                        🚪 Kick Out
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Phase 1: Species Perks, Life-Stage Needs, Active Room Buffs & Coin Manager */}
              {mechanicsSheet && (
                <PetMechanicsCard
                  mechanics={mechanicsSheet}
                  ownerUsername={accountInfo.username}
                  busy={busy}
                  onCopyHandle={(handle) => {
                    try {
                      void navigator.clipboard?.writeText(handle);
                    } catch {
                      // ignore clipboard restrictions
                    }
                    showNotice(`🏷️ Copied shareable pet tag ${handle}!`);
                  }}
                  onClaimDividend={() => {
                    void runAction(
                      async () => {
                        const res: any = await apiFetch('/api/economy/claim-dividend', {
                          method: 'POST',
                          token,
                        });
                        pikuSfx.sparkle();
                        showNotice(`🏆 ${res?.message ?? 'Claimed daily Trophy Shelf dividend!'}`);
                      },
                      undefined,
                      'Collecting Trophy Shelf dividend...',
                    );
                  }}
                  onQuickSellItem={(itemDefinitionId, itemName) => {
                    void runAction(
                      async () => {
                        const res: any = await apiFetch('/api/economy/sell', {
                          method: 'POST',
                          token,
                          body: { itemDefinitionId, quantity: 1 },
                        });
                        pikuSfx.sparkle();
                        showNotice(
                          `🪙 Sold 1× ${res?.soldName ?? itemName} for +${res?.earnedCoins ?? 0} Star Coins (${res?.totalCoins ?? 0} 🪙 total)!`,
                        );
                      },
                      undefined,
                      `Selling ${itemName}...`,
                    );
                  }}
                />
              )}

              {/* Personality & Recent Memories */}
              <div className="clean-card">
                <div className="section-kicker">Who {companion.profile.name} Is Becoming</div>
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(companion.personalitySummary as string[]).map((line, idx) => (
                    <div key={idx} style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.45 }}>
                      {line}
                    </div>
                  ))}
                </div>
                {companion.traits?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                    {companion.traits.map((t: any) => (
                      <span
                        key={t.traitId}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 999,
                          background: speciesInfo.accentBg,
                          color: speciesInfo.accentText,
                          fontSize: 11.5,
                          fontWeight: 800,
                        }}
                      >
                        ✦ {t.traitId.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                )}

                {memories.length > 0 && (
                  <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                    <div className="section-kicker" style={{ marginBottom: 6 }}>
                      Cherished Memories
                    </div>
                    {memories.slice(0, 3).map((m) => (
                      <div key={m.id} className="list-row" style={{ display: 'block' }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{m.summary}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                          {m.category} · felt {m.emotional_context}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ---------------- CLOSET, COLLECTION & FURNITURE TAB ---------------- */}
          {tab === 'closet' && (
            <ClosetPanel
              companionName={companion.profile.name}
              speciesInfo={speciesInfo}
              homeRoomName={homeRoomCfg.roomName}
              closetSubTab={closetSubTab}
              onChangeSubTab={setClosetSubTab}
              outfitState={outfitState}
              currentOutfitOption={currentOutfitOption}
              outfitIcons={OUTFIT_ICONS}
              homeDecorThemeId={homeDecorThemeId}
              starCoins={starCoins}
              shopItems={shopItems}
              inventory={inventory}
              placements={placements}
              craftRecipes={craftRecipes}
              displayPedestalItemId={displayPedestalItemId}
              busy={busy}
              onSelectOutfit={selectOutfitState}
              onWearConfirm={() => {
                triggerChoreo('wave', speciesInfo.defaultLines.outfit);
                showNotice(`Saved ${currentOutfitOption.label}!`);
              }}
              onSelectHomeDecorTheme={selectHomeDecorTheme}
              onEatInventoryFood={(id, name) => void handleEatInventoryFood(id, name)}
              onSwapFurnitureSlot={(slotId, itemId, label) => void handleSwapFurnitureSlot(slotId, itemId, label)}
              onBuyShopItem={(itemDefinitionId) => void handleBuyShopItem(itemDefinitionId)}
              onCraftRecipe={(recipeId) => void handleCraftRecipe(recipeId)}
              onSelectPedestalItem={(itemDefId) => void handleSelectPedestalItem(itemDefId)}
              bazaar={bazaarData}
              onCreateBazaarListing={async (payload) => {
                if (!requireOnline('Player Bazaar')) return;
                await runAction(
                  async () => {
                    const res: any = await apiFetch('/api/bazaar/listings', {
                      method: 'POST',
                      token,
                      body: payload,
                    });
                    pikuSfx.sparkle();
                    const listedQty = Number(res?.quantity ?? payload.quantity ?? 1);
                    showNotice(
                      `Listed ${listedQty > 1 ? `${listedQty}x ` : ''}${res?.itemName ?? 'item'} on the Player Bazaar for ${res?.priceCoins ?? payload.priceCoins} Star Coins!`,
                    );
                  },
                  undefined,
                  'Listing item on Player Bazaar...',
                );
              }}
              onBuyBazaarListing={async (listingId) => {
                if (!requireOnline('Player Bazaar')) return;
                await runAction(
                  async () => {
                    const res: any = await apiFetch(`/api/bazaar/listings/${encodeURIComponent(listingId)}/buy`, {
                      method: 'POST',
                      token,
                    });
                    pikuSfx.sparkle();
                    showNotice(`🏪 Bought ${res?.itemName ?? 'item'} from ${res?.sellerName ?? 'a neighbor'} for ${res?.priceCoins ?? 0} 🪙!`);
                  },
                  undefined,
                  'Completing Bazaar purchase...',
                );
              }}
              onCancelBazaarListing={async (listingId) => {
                await runAction(
                  async () => {
                    await apiFetch(`/api/bazaar/listings/${encodeURIComponent(listingId)}/cancel`, {
                      method: 'POST',
                      token,
                    });
                    showNotice('↩️ Listing cancelled and item returned to your inventory!');
                  },
                  undefined,
                  'Cancelling Bazaar listing...',
                );
              }}
            />
          )}

          {/* ---------------- EXPLORE (ADVENTURES) TAB ---------------- */}
          {tab === 'explore' && (
            <ExplorePanel
              companionName={companion.profile.name}
              hasActiveAdventure={Boolean(companion.activeAdventure)}
              activeStageDest={activeStageDest}
              activeSession={activeSession}
              destInfo={destInfo}
              foundPickups={foundPickups}
              worldMetFriends={worldMetFriends}
              destinations={destinations}
              presence={presence}
              advDest={advDest}
              advKit={advKit}
              advObjective={advObjective}
              kits={kits}
              isExploring={isExploring}
              starCoins={starCoins}
              savedWorldTreasures={savedWorldTreasures}
              inventoryCatalogue={inventory.catalogue ?? {}}
              adventures={adventures}
              busy={busy}
              resolveTrophy3dSlug={resolveTrophy3dSlug}
              onSelectDestination={(destinationId, label) => {
                enterExploreDestination(destinationId);
                triggerChoreo('wave', `Ooh! Look at ${label}!`);
              }}
              onChangeKit={setAdvKit}
              onChangeObjective={setAdvObjective}
              onSendOut={() => {
                setStageDestOverride(null);
                setAutoExplore(true);
                triggerChoreo('walk', `Heading off to ${DEST_THEME[advDest]?.label ?? advDest}!`);
                runAction(
                  () =>
                    apiFetch('/api/adventures', {
                      method: 'POST',
                      body: { destinationId: advDest, kitId: advKit || undefined, objective: advObjective || undefined },
                    }),
                  `${companion.profile.name} headed out to explore ${DEST_THEME[advDest]?.label ?? advDest}!`,
                );
              }}
              onReturnHome={() => handleReturnHome(true)}
            />
          )}

          {/* ---------------- DIARY (FULL-PAGE WIDE FANTASY STORYBOOK JOURNAL) TAB ---------------- */}
          {tab === 'diary' && (
            <div className="clean-card diary-page-stage">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <div>
                  <h2 className="section-heading">{companion.profile.name}&apos;s Fantasy Diary</h2>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ fontSize: 11.5, padding: '5px 11px', borderRadius: 999, fontWeight: 800 }}
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => {
                          const res: any = await apiFetch('/api/vault/box/sync', { method: 'POST', token });
                          showNotice(
                            res?.configured
                              ? `Archived ${res.archivedDiaries} diaries & ${res.archivedPhotos} photos into Box (${res.vaultPath})!`
                              : `Saved ${res.archivedDiaries} diaries & ${res.archivedPhotos} photos into your Box Vault mirror (${res.vaultPath})!`,
                          );
                        },
                        undefined,
                        'Archiving scrapbook to Box...',
                      )
                    }
                  >
                    📦 Archive to Box
                  </button>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '5px 11px',
                      borderRadius: 999,
                      background: 'var(--mist)',
                      color: 'var(--muted)',
                    }}
                  >
                    🌙 Self-written · Photos pinned automatically
                  </span>
                </div>
              </div>

              <FantasyDiaryBook
                companionName={companion.profile.name}
                speciesSlug={selectedSpecies}
                entries={diaries}
                moodyNote={
                  String(companion.emotion?.context ?? '').toLowerCase().includes('moody')
                    ? String(companion.emotion?.context)
                    : null
                }
                onComfort={() =>
                  void handleCareAction(
                    'comfort',
                    'comfort',
                    'Thank you for comforting me! I feel so much warmer now!',
                    `${companion.profile.name} cheered right up after your warm comfort!`,
                  )
                }
                onMarkRead={markDiaryRead}
                onMarkAllRead={markAllDiariesRead}
                speakingKey={speakingKey}
                onReadAloud={(entry) =>
                  void handleSpeakCompanionText(`diary_${entry.id}`, `${entry.title}. ${entry.body}`)
                }
                onStopReadAloud={handleStopCompanionVoice}
              />
            </div>
          )}

          {/* ---------------- CHAT (TALK) TAB ---------------- */}
          {tab === 'chat' && (
            <ChatPanel
              companionName={companion.profile.name}
              speciesSlug={speciesInfo.slug}
              avatarBg={speciesInfo.accentBg}
              messages={messages}
              chatInput={chatInput}
              busy={busy}
              pineconeConfigured={Boolean(memoryBrainStatus?.configured)}
              deepgramConfigured={Boolean(voiceStatus?.configured)}
              voicePersonaName={voiceStatus?.activeVoice.personaName ?? 'Cute Companion Voice'}
              autoSpeak={autoSpeakChat}
              speakingKey={speakingKey}
              lastSemanticHits={lastSemanticHits}
              lastRecallSource={lastRecallSource}
              onToggleAutoSpeak={() => setAutoSpeakChat((v) => !v)}
              onSpeakMessage={(key, text) => void handleSpeakCompanionText(key, text)}
              onStopSpeaking={handleStopCompanionVoice}
              onTranscribeAudio={handleTranscribeVoiceClip}
              onVoiceError={(msg) => showNotice(msg, true)}
              onChangeInput={setChatInput}
              onSendMessage={(msg) => {
                triggerChoreo('wave');
                runAction(
                  async () => {
                    const res: any = await apiFetch('/api/conversation', {
                      method: 'POST',
                      body: { message: msg },
                    });
                    if (Array.isArray(res?.semanticHits)) {
                      setLastSemanticHits(res.semanticHits);
                      setLastRecallSource(res.memoryRecallSource ?? 'local_semantic');
                    }
                    if (autoSpeakChat && typeof res?.reply === 'string' && res.reply.trim()) {
                      void handleSpeakCompanionText(`chat_auto_${Date.now()}`, res.reply);
                    }
                  },
                  undefined,
                  `${companion.profile.name} is thinking...`,
                );
              }}
            />
          )}

          {/* ---------------- FRIENDS TAB ---------------- */}
          {tab === 'friends' && (
            <FriendsPanel
              companionId={companion.profile.id}
              companionName={companion.profile.name}
              myPetHandle={accountInfo.username ? `@${accountInfo.username}` : companion.profile.name}
              presence={presence}
              relationships={relationships}
              encounters={encounters}
              trades={trades}
              friendRequests={friendRequests}
              meetups={meetups}
              activeHomeVisitors={activeHomeVisitors}
              inventoryCatalogue={inventory.catalogue ?? {}}
              visitingHome={visitingHome}
              visitChat={visitChat}
              busy={busy}
              onKickVisitor={(visitId, visitorName) => void handleKickHomeVisitor(visitId, visitorName)}
              onSearchPlayers={async (query) => {
                const res: any = await apiFetch(`/api/friends/search?q=${encodeURIComponent(query)}`, { token });
                return (Array.isArray(res?.results) ? res.results : []) as PlayerSearchHit[];
              }}
              onSendFriendRequest={(targetCompanionId, targetName) =>
                runAction(
                  async () => {
                    const res: any = await apiFetch('/api/friends/requests', {
                      method: 'POST',
                      token,
                      body: { targetCompanionId },
                    });
                    showNotice(res?.message ?? `Friend request sent to ${targetName}!`);
                  },
                  undefined,
                )
              }
              onRespondFriendRequest={(requestId, action) =>
                runAction(
                  () =>
                    apiFetch(`/api/friends/requests/${encodeURIComponent(requestId)}/respond`, {
                      method: 'POST',
                      token,
                      body: { action },
                    }),
                  action === 'accept'
                    ? 'Friend request accepted!'
                    : action === 'decline'
                      ? 'Friend request declined.'
                      : 'Friend request cancelled.',
                )
              }
              onRemoveFriend={(targetCompanionId, targetName) =>
                runAction(
                  () =>
                    apiFetch(`/api/friends/${encodeURIComponent(targetCompanionId)}`, {
                      method: 'DELETE',
                      token,
                    }),
                  `Removed ${targetName} from your friends list.`,
                )
              }
              onJoinWorld={(destinationId, friendName) => {
                leaveFriendHome(true);
                setStageDestOverride(destinationId);
                setAdvDest(destinationId);
                setTab('explore');
                pikuSfx.sparkle();
                showNotice(`🧭 Joined ${friendName} in ${DEST_THEME[destinationId]?.label ?? destinationId}!`);
              }}
              onOpenOwnerChat={(target) => {
                setOwnerChatTarget(target);
                setOwnerChatInitialMode('dm');
                setOwnerChatOpen(true);
              }}
              onCreateMeetup={(destinationId, title) =>
                runAction(
                  async () => {
                    await apiFetch('/api/meetups', {
                      method: 'POST',
                      token,
                      body: { destinationId, title },
                    });
                    leaveFriendHome(true);
                    setStageDestOverride(destinationId);
                    setAdvDest(destinationId);
                    setTab('explore');
                    pikuSfx.sparkle();
                  },
                  `📣 Hosted "${title}" and notified your friends!`,
                )
              }
              onJoinMeetup={(meetupId) =>
                runAction(
                  async () => {
                    const res: any = await apiFetch(`/api/meetups/${encodeURIComponent(meetupId)}/join`, {
                      method: 'POST',
                      token,
                    });
                    const destId = String(res?.destinationId ?? 'park');
                    leaveFriendHome(true);
                    setStageDestOverride(destId);
                    setAdvDest(destId);
                    setTeleportSpot({
                      key: Date.now(),
                      x: Number(res?.spotX ?? 0),
                      z: Number(res?.spotZ ?? 6),
                    });
                    setTab('explore');
                    pikuSfx.sparkle();
                    const bonus = Number(res?.bonusCoins ?? 0);
                    showNotice(
                      bonus > 0
                        ? `🎉 Joined "${res?.title ?? 'Meetup'}"! Earned +${bonus} Star Coin Meetup Bonus!`
                        : `🧭 Teleported to "${res?.title ?? 'Meetup'}"!`,
                    );
                  },
                  undefined,
                )
              }
              onCloseMeetup={(meetupId) =>
                runAction(
                  () =>
                    apiFetch(`/api/meetups/${encodeURIComponent(meetupId)}/close`, {
                      method: 'POST',
                      token,
                    }),
                  'Closed your meetup.',
                )
              }
              onSayHello={(targetCompanionId, targetCompanionName) =>
                runAction(
                  () =>
                    apiFetch('/api/social/interact', {
                      method: 'POST',
                      body: { targetCompanionId, destinationId: 'park' },
                    }),
                  `${companion.profile.name} met up with ${targetCompanionName}!`,
                )
              }
              onVisitHome={(targetCompanionId) => void handleVisitFriendHome(targetCompanionId)}
              onLeaveFriendHome={() => leaveFriendHome(false)}
              onStartVisitChat={() => {
                if (visitingHome) void startHomeVisitChat(visitingHome.companionId);
              }}
              onOpenGift={(targetCompanionId, targetCompanionName) =>
                setGiftTarget({ companionId: targetCompanionId, companionName: targetCompanionName })
              }
              onOpenTrade={(targetCompanionId, targetCompanionName) =>
                setTradeTarget({ companionId: targetCompanionId, companionName: targetCompanionName })
              }
              onRespondTrade={(tradeId, action) => void handleRespondTrade(tradeId, action)}
              onOpenReport={(targetCompanionId, targetCompanionName) => {
                setReportReason('Inappropriate companion name or behavior');
                setReportTarget({ companionId: targetCompanionId, companionName: targetCompanionName });
              }}
              onBlock={(targetCompanionId, targetCompanionName) =>
                runAction(
                  () =>
                    apiFetch('/api/social/block', {
                      method: 'POST',
                      body: { targetCompanionId, reason: 'Blocked by user' },
                    }),
                  `Blocked ${targetCompanionName}.`,
                )
              }
            />
          )}

          {/* ---------------- DEDICATED FULL-PAGE CONSUMER SETTINGS ---------------- */}
          {tab === 'settings' && (
            <SettingsPage
              userEmail={accountInfo.email}
              displayName={accountInfo.displayName || 'Caretaker'}
              username={accountInfo.username}
              companionName={companion.profile.name}
              growthStage={growth.stage}
              settings={accountSettings}
              ownerUnreadCount={ownerUnreadCount}
              sfxEnabled={sfxOn}
              sfxVolume={sfxVol}
              ambienceEnabled={ambienceOn}
              ambienceVolume={ambVol}
              captionsEnabled={captionsEnabled}
              voiceControlEnabled={voiceControlEnabled}
              voiceLanguage={voiceLanguage}
              busy={busy}
              onBack={() => setTab('home')}
              onUpdateUsername={async (nextUsername) => {
                await runAction(
                  async () => {
                    const res: any = await apiFetch('/api/account/username', {
                      method: 'PATCH',
                      token,
                      body: { username: nextUsername },
                    });
                    setAccountInfo((prev) => ({ ...prev, username: String(res?.username ?? nextUsername) }));
                    showNotice(`Updated your handle to @${res?.username ?? nextUsername}!`);
                  },
                  undefined,
                  'Updating your @username...',
                );
              }}
              onRenameCompanion={async (nextName) => {
                await runAction(
                  async () => {
                    await apiFetch('/api/companion/name', {
                      method: 'PATCH',
                      token,
                      body: { name: nextName },
                    });
                    showNotice(`Renamed companion to ${nextName}!`);
                  },
                  undefined,
                  'Updating companion name...',
                );
              }}
              onOpenOwnerChat={() => {
                if (!requireOnline('Owner Chat')) return;
                pikuSfx.tap();
                setOwnerChatTarget(null);
                setOwnerChatInitialMode(activeStageDest !== 'home' ? 'world' : 'dm');
                setOwnerChatOpen(true);
              }}
              onToggleSfx={(next) => {
                setSfxEnabled(next);
                setSfxOn(next);
                if (next) pikuSfx.tap();
              }}
              onChangeSfxVolume={(v) => {
                setSfxVolume(v);
                setSfxVol(v);
              }}
              onToggleAmbience={(next) => {
                setAmbienceEnabled(next);
                setAmbienceOn(next);
              }}
              onChangeAmbienceVolume={(v) => {
                setAmbienceVolume(v);
                setAmbVol(v);
              }}
              onToggleCaptions={(next) => {
                setCaptionsEnabled(next);
                try {
                  window.localStorage.setItem('piku_captions_enabled', next ? '1' : '0');
                } catch {}
              }}
              onToggleVoiceControl={(next) => {
                setVoiceControlEnabled(next);
                try {
                  window.localStorage.setItem('piku_voice_control_enabled', next ? '1' : '0');
                } catch {}
              }}
              onChangeVoiceLanguage={(lang) => {
                setVoiceLanguage(lang);
                try {
                  window.localStorage.setItem('piku_voice_language', lang);
                } catch {}
                showNotice(`Voice recognition language updated.`);
              }}
              onPreviewPetVoice={() =>
                void handleSpeakCompanionText(
                  'settings_voice_preview',
                  `Hi there! So happy to hang out with you today!`,
                )
              }
              onSaveSettings={async (next) => {
                setBusy(true);
                try {
                  await apiFetch('/api/account/settings', {
                    method: 'PATCH',
                    token,
                    body: next,
                  });
                  setAccountSettings(next);
                  pikuSfx.sparkle();
                  showNotice('Saved your privacy & notification preferences!');
                  await loadAll();
                } catch (err) {
                  showNotice(err instanceof Error ? err.message : 'Failed to save settings', true);
                } finally {
                  setBusy(false);
                }
              }}
              onExportData={async () => {
                try {
                  const payload = await apiFetch('/api/account/export', { token });
                  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `piku-${companion.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-export.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  pikuSfx.tap();
                  showNotice('Exported your complete PIKU sanctuary data!');
                } catch (err) {
                  showNotice(err instanceof Error ? err.message : 'Could not export data', true);
                }
              }}
              onSignOut={handleLogout}
              onDeleteAccount={async () => {
                setBusy(true);
                try {
                  await apiFetch('/api/account', { method: 'DELETE', token });
                  handleLogout();
                } catch (err) {
                  showNotice(err instanceof Error ? err.message : 'Could not delete account', true);
                } finally {
                  setBusy(false);
                }
              }}
            />
          )}
        </div>
      </div>

      {/* PET-FIRST IN-WORLD PARTNER PLACE & ILLUSTRATED STORIES MODAL */}
      {activePartnerPlace && companion && (
        <PartnerPlaceModal
          place={activePartnerPlace}
          companionName={companion.profile.name}
          speciesSlug={speciesInfo.slug}
          caretakerEmail={workosStatus?.agentBlueprint?.delegatedCaretakerEmail ?? undefined}
          latestDiaryTitle={diaries[0]?.title}
          latestDiaryBody={diaries[0]?.body}
          friends={relationships
            .filter((r: any) => r.other_companion_id && r.other_companion_name)
            .map((r: any) => ({
              companionId: String(r.other_companion_id),
              companionName: String(r.other_companion_name),
            }))}
          visitedDestinations={Array.from(
            new Set([
              activeStageDest,
              ...adventures.map((a: any) => String(a.destination_id || '')).filter(Boolean),
              ...memories.map((m: any) => String(m.destination_id || '')).filter(Boolean),
            ]),
          )}
          ownedLogoAlready={inventory.items.some(
            (i: any) => i.item_definition_id === activePartnerPlace.logoItemId && Number(i.quantity) > 0,
          )}
          ownedKeepsakeAlready={inventory.items.some(
            (i: any) => i.item_definition_id === activePartnerPlace.keepsakeItemId && Number(i.quantity) > 0,
          )}
          firstVisitAward={partnerFirstVisitAward}
          apiFetch={(path, opts) => apiFetch(path, { ...opts, token })}
          onInventoryUpdated={() => loadAll()}
          onClose={() => {
            setActivePartnerPlace(null);
            setPartnerFirstVisitAward(null);
          }}
        />
      )}

      {/* 3D FRIEND GIFT UNWRAP & EXPLORE MODAL */}
      {activeUnwrapGift && companion && (
        <GiftUnwrapModal
          gift={activeUnwrapGift}
          companionName={companion.profile.name}
          busy={busy}
          onConfirmUnwrap={async (giftId) => {
            await apiFetch(`/api/social/gifts/${encodeURIComponent(giftId)}/open`, {
              method: 'POST',
              token,
            });
            setUnopenedGifts((prev) => prev.filter((g) => g.id !== giftId));
            pikuSfx.sparkle();
            showNotice(`💖 Unwrapped ${activeUnwrapGift.giftLabel} from ${activeUnwrapGift.senderName}!`);
            void loadAll();
          }}
          onPlaceOnPedestal={(itemDefId) => void handleSelectPedestalItem(itemDefId)}
          onClose={() => setActiveUnwrapGift(null)}
        />
      )}

      {/* HANDS-FREE VOICE CONTROL & ACCESSIBLE LIVE CAPTIONS OVERLAY */}
      {companion && (
        <VoiceCommandOverlay
          companionName={companion.profile.name}
          captionsEnabled={captionsEnabled}
          voiceControlEnabled={voiceControlEnabled && isOnline}
          voiceLanguage={voiceLanguage}
          apiFetch={(path, opts) => apiFetch(path, { ...opts, token })}
          onExecuteAction={handleExecuteVoiceCommand}
          onStatusToast={(msg) => showNotice(msg)}
        />
      )}

      {/* iOS FLOATING LIQUID-GLASS SLIDING-PILL BOTTOM DOCK */}
      <BottomDock
        activeTab={tab}
        unreadDiaries={unreadDiaries}
        dockRef={dockRef}
        dockBtnRefs={dockBtnRefs}
        dockPill={dockPill}
        onSelectTab={(key) => {
          if (key !== 'friends' && visitingHome) {
            leaveFriendHome(true);
          }
          if (key === 'home') {
            handleReturnHome(true);
          } else {
            setTab(key);
            if (key === 'closet') {
              setStageDestOverride('home');
            } else if (key === 'explore' && activeStageDest === 'home') {
              enterExploreDestination(advDest);
            }
          }
        }}
      />
    </div>
  );
}
