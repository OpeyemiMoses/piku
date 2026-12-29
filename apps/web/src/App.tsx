import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from './api.ts';
import { ThreeMeadowHero } from './components/ThreeMeadowHero.tsx';
import {
  ThreeStage,
  type ActiveVehicleUiState,
  type ExploreCameraPreset,
  type HomeInteractKind,
  type NearbyWorldTarget,
  type SanctuaryChoreography,
} from './components/ThreeStage.tsx';
import { VirtualJoystick } from './components/VirtualJoystick.tsx';
import { WorldMiniGameModal, isInteractiveActivity } from './components/WorldMiniGameModal.tsx';
import { CatchUpModal, type CatchUpPayload } from './components/CatchUpModal.tsx';
import { SettingsModal, type AccountSettingsState } from './components/SettingsModal.tsx';
import {
  AdventureKitDock,
  AdventureUnpackModal,
  PhotoPostcardModal,
  type OutingBagItem,
} from './components/AdventureKitOverlay.tsx';
import { FantasyDiaryBook } from './components/FantasyDiaryBook.tsx';
import { CollectionEncyclopedia, FURNITURE_SLOTS, MASTER_COLLECTION } from './components/CollectionEncyclopedia.tsx';
import { getStorybookPhotoUrl, type CompanionPhotoRecord } from './lib/photoRenderer.ts';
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
} from './lib/sfx.ts';
import { WEATHER_OPTIONS, type WeatherMode, type WorldSocialPropSpec } from './lib/socialWorld.ts';
import type { WorldInteractableSpec } from './lib/worldLandmarks.ts';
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
  type AdventureKitToolSpec,
  type OutfitStateId,
  type WorldDigSpotSpec,
  type WorldNpcSpec,
  type WorldPickupSpec,
} from './lib/models.ts';

type Tab = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends' | 'lab';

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

type DockTabKey = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends';

function DockSvgIcon({ kind, active }: { kind: DockTabKey; active: boolean }) {
  const sw = active ? 2.25 : 1.95;
  switch (kind) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 10.6 12 3.8l8.5 6.8" />
          <path d="M5.5 9.8V19a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 19V9.8" />
          <path d="M9.8 20.5v-5.2a1.2 1.2 0 0 1 1.2-1.2h2a1.2 1.2 0 0 1 1.2 1.2v5.2" />
        </svg>
      );
    case 'closet':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.5 4.5 5 6.5 3.5 10.5l3 1.4 1.2-2.2V19.5h8.6V9.7l1.2 2.2 3-1.4L19 6.5l-3.5-2a3.6 3.6 0 0 1-7 0Z" />
        </svg>
      );
    case 'explore':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" />
          <polygon points="15.7 8.3 13.7 13.7 8.3 15.7 10.3 10.3 15.7 8.3" fill={active ? 'currentColor' : 'none'} />
        </svg>
      );
    case 'diary':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 5.8A2.3 2.3 0 0 1 6.8 3.5H19.5v16.5H6.8a2.3 2.3 0 0 0-2.3 2.3V5.8Z" />
          <path d="M4.5 19.2A2.3 2.3 0 0 1 6.8 17H19.5" />
          <path d="M9 8h6.5" />
          <path d="M9 11.5h4.5" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.2 11.5c0 4.3-3.7 7.7-8.2 7.7a8.6 8.6 0 0 1-3.6-.8L4 20l1.3-3.8a7.4 7.4 0 0 1-1.5-4.7c0-4.3 3.7-7.7 8.2-7.7s8.2 3.4 8.2 7.7Z" />
          <circle cx="9" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="12" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="15" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'friends':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9" cy="8.2" r="3.1" />
          <path d="M3.8 18.8c0-2.8 2.3-4.8 5.2-4.8s5.2 2 5.2 4.8" />
          <circle cx="16.4" cy="9.4" r="2.4" />
          <path d="M16.4 14.3c2.2 0 4 1.5 4 4" />
        </svg>
      );
  }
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountInfo, setAccountInfo] = useState<{ email: string; displayName: string }>({
    email: '',
    displayName: '',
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
    const activeKey: DockTabKey = tab === 'lab' ? 'home' : tab;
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
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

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
  const [closetSubTab, setClosetSubTab] = useState<'wardrobe' | 'collection' | 'furniture'>('wardrobe');
  const [wallPhotos, setWallPhotos] = useState<CompanionPhotoRecord[]>([]);
  const [viewedWallPhoto, setViewedWallPhoto] = useState<CompanionPhotoRecord | null>(null);
  const [activeVehicle, setActiveVehicle] = useState<ActiveVehicleUiState | null>(null);
  const [vehicleAltDelta, setVehicleAltDelta] = useState(0);
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('auto');
  const [noticeboardOpen, setNoticeboardOpen] = useState<WorldSocialPropSpec | null>(null);
  const [noticeNoteInput, setNoticeNoteInput] = useState('');
  const [boardNotes, setBoardNotes] = useState<Array<{ id: string; author: string; dest: string; text: string; color: string }>>([
    {
      id: 'seed_1',
      author: 'Pip (Whisker Cafe)',
      dest: 'cafe',
      text: 'Fresh honey oat lattes & berry tarts ready at the counter all afternoon!',
      color: '#FFF4C7',
    },
    {
      id: 'seed_2',
      author: 'Mochi',
      dest: 'park',
      text: 'Took the Hot-Air Balloon up to 10m over Sunbeam Park, the view is unreal!!',
      color: '#FFE5EC',
    },
    {
      id: 'seed_3',
      author: 'Lyra',
      dest: 'beach',
      text: 'Rowed the wooden boat past Tideglass Pier and spotted sparkling sea glass on the sand!',
      color: '#E3F6FF',
    },
  ]);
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

  const selectSpecies = useCallback(
    (slug: string) => {
      setSelectedSpecies(slug);
      localStorage.setItem(SPECIES_KEY, slug);
      const nextOutfit = loadSavedOutfit(slug);
      setOutfitState(nextOutfit);
      const sp = getSpecies(slug);
      triggerChoreo('wave', sp.defaultLines.greeting);
    },
    [triggerChoreo],
  );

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

  const markNotificationRead = useCallback(async (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, status: 'read', read_at: new Date().toISOString() } : n)),
    );
    setUnreadNotifs((c) => Math.max(0, c - 1));
    try {
      await apiFetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST' });
    } catch {
      // ignore
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, status: 'read', read_at: new Date().toISOString() })));
    setUnreadNotifs(0);
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch {
      // ignore
    }
  }, []);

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

      // Lock the companion's hatched species cleanly per companion ID
      if (compRes.companion?.profile?.id) {
        const compKey = `piku_companion_species_${compRes.companion.profile.id}`;
        const locked = localStorage.getItem(compKey);
        if (locked) {
          setSelectedSpecies(locked);
          setOutfitState(loadSavedOutfit(locked));
        } else {
          const cur = loadSavedSpecies();
          localStorage.setItem(compKey, cur);
          setSelectedSpecies(cur);
          setOutfitState(loadSavedOutfit(cur));
        }
      }

      if (compRes.companion) {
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
        setNotifications(notifRes?.notifications ?? []);
        setUnreadNotifs(Number(notifRes?.unreadCount ?? 0));
        if (acctRes?.user) {
          setAccountInfo({
            email: String(acctRes.user.email ?? ''),
            displayName: String(acctRes.user.display_name ?? ''),
          });
        }
        if (acctRes?.settings) {
          setAccountSettings({
            presenceVisibility: (acctRes.settings.presence_visibility ?? 'public') as AccountSettingsState['presenceVisibility'],
            notificationsEnabled: Boolean(acctRes.settings.notifications_enabled ?? true),
            diaryNotifications: Boolean(acctRes.settings.diary_notifications ?? true),
            socialNotifications: Boolean(acctRes.settings.social_notifications ?? true),
          });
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

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Passive pet autonomy observer: diary writing is strictly the companion's own choice.
  // When the page sits idle (2.5m with no user input) OR when the user returns after hiding/leaving
  // the tab, quietly let the companion live its own life and write a diary page if it chooses to.
  useEffect(() => {
    if (!token || !companion?.profile?.id) return;
    let lastInteractionMs = Date.now();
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
          if (res.wroteDiary) {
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
      if (!document.hidden && Date.now() - lastInteractionMs >= 150_000) {
        lastInteractionMs = Date.now();
        void runPassiveAutonomousCheck('page_idle');
      }
    }, 30_000);

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtMs = Date.now();
      } else if (hiddenAtMs && Date.now() - hiddenAtMs >= 120_000) {
        hiddenAtMs = null;
        void runPassiveAutonomousCheck('tab_returned');
      } else {
        hiddenAtMs = null;
        // Silently sync any diary entries written by the background server scheduler while closed
        void loadAll();
      }
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    window.addEventListener('wheel', markActive, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(idleInterval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('touchstart', markActive);
      window.removeEventListener('wheel', markActive);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [token, companion?.profile?.id, companion?.profile?.name, loadAll, showNotice]);

  // Populate world session with ONLY live companions actually present at that destination + 8 random far-scattered items
  useEffect(() => {
    const dest = stageDestOverride ?? companion?.currentDestination;
    if (dest && dest !== 'home') {
      const presentHere = presence.filter((p) => p.destinationId === dest);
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
  }, [stageDestOverride, companion?.currentDestination, selectedSpecies, presence]);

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
      showNotice(authMode === 'register' ? 'Welcome to PIKU! Choose your egg.' : 'Welcome back to your Sanctuary!');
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
  // 1. FIRST SCREEN: LIVE 3D FANTASY MEADOW + OBSIDIAN & GOLD RUNE "START"
  // =========================================================================
  if (!token || showMeadowPreview) {
    return (
      <div className="landing-root">
        {notice && (
          <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
            <span className="dot" />
            <span>{notice.text}</span>
          </div>
        )}

        <ThreeMeadowHero onPetTap={(line) => showNotice(line)} />

        <div className="landing-overlay">
          <div className="landing-header">
            <h1 className="landing-title">PIKU</h1>
            <p className="landing-subtitle">A little life of its own.</p>
          </div>

          <div className="landing-footer">
            <button
              className="btn-fantasy-start"
              onClick={() => {
                if (token) {
                  setShowMeadowPreview(false);
                } else {
                  setAuthMode('register');
                  setAuthModalOpen(true);
                }
              }}
            >
              <span>✦</span>
              <span>{token ? 'ENTER SANCTUARY' : 'START'}</span>
              <span>✦</span>
            </button>
            {!token && (
              <button
                className="landing-signin-link"
                onClick={() => {
                  setAuthMode('login');
                  setAuthModalOpen(true);
                }}
              >
                Already have a Piku? <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Apple-style Auth Sheet over the live 3D Meadow */}
        {authModalOpen && !token && (
          <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <button className="icon-circle modal-close" onClick={() => setAuthModalOpen(false)} aria-label="Close">
                ✕
              </button>
              <div className="section-kicker">Welcome to PIKU</div>
              <h2 className="section-heading" style={{ fontSize: 24, marginBottom: 6 }}>
                {authMode === 'register' ? 'Receive your starter egg' : 'Welcome back'}
              </h2>
              <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--muted)', fontWeight: 500 }}>
                Your companion gets its own persistent Fly.io Sprite and develops a life of its own.
              </p>

              <div className="seg-pills" style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className={`seg-pill ${authMode === 'register' ? 'active' : ''}`}
                  onClick={() => setAuthMode('register')}
                >
                  Receive an Egg
                </button>
                <button
                  type="button"
                  className={`seg-pill ${authMode === 'login' ? 'active' : ''}`}
                  onClick={() => setAuthMode('login')}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {authMode === 'register' && (
                  <input
                    className="piku-input"
                    placeholder="Your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                )}
                <input
                  className="piku-input"
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <input
                  className="piku-input"
                  type="password"
                  placeholder="Password (8+ characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
                <button className="btn-fantasy-start" disabled={busy} type="submit" style={{ marginTop: 8 }}>
                  <span>✦</span>
                  <span>{busy ? 'OPENING...' : authMode === 'register' ? 'BEGIN WITH AN EGG' : 'ENTER SANCTUARY'}</span>
                  <span>✦</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. LIVE 3D EGG INCUBATION & ANIMATED HATCHING REVEAL SCREEN
  // =========================================================================
  if (!companion || hatchSequence !== 'idle') {
    const progress = egg?.incubationProgress ?? 0;
    const ready = progress >= 100 || egg?.status === 'READY_TO_HATCH';
    const isHatching = hatchSequence === 'hatching';
    const isRevealed = hatchSequence === 'revealed';
    const revealRoomName = getHomeRoomConfig(selectedSpecies).roomName;

    return (
      <div className="app-shell">
        {notice && (
          <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
            <span className="dot" />
            <span>{notice.text}</span>
          </div>
        )}

        <div className="app-topbar">
          <div>
            <h1 className="topbar-title">
              {isRevealed
                ? `Welcome, ${hatchedPetName || companion?.profile?.name || speciesInfo.name}!`
                : isHatching
                  ? 'Something Magical Is Happening...'
                  : 'Choose & Warm Your Egg'}
            </h1>
          </div>
          <div className="topbar-actions">
            <button className="btn-mist" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        </div>

        <div className="sanctuary-grid">
          {/* Left: Live 3D Cozy Incubation Nest + Progressive Cracks + Animated Hatch Reveal */}
          <div className={`stage-card ${isRevealed ? 'hatch-revealed-glow' : ''}`}>
            {isHatching && (
              <div className="hatch-banner-float">✨ Cracking Open... ✨</div>
            )}
            {isRevealed && (
              <div className="hatch-banner-float revealed">
                ✦ {hatchedPetName || companion?.profile?.name || speciesInfo.name} Hatched! ✦
              </div>
            )}
            <ThreeStage
              mode="egg"
              speciesSlug={selectedSpecies}
              modelUrl={speciesInfo.eggModelUrl}
              destinationId="home"
              wobbleTriggerKey={wobbleKey}
              eggProgress={progress}
              hatchSequence={hatchSequence}
              hatchCompanionModelUrl={speciesInfo.baseModelUrl}
              onHatchRevealComplete={() => {
                setHatchSequence('revealed');
                showNotice(`✨ ${hatchedPetName || speciesInfo.name} hatched right out of the shell!`);
              }}
              height={440}
              onTapModel={() => {
                if (hatchSequence !== 'idle') return;
                setWobbleKey((k) => k + 1);
                showNotice(
                  progress >= 70
                    ? `The ${speciesInfo.eggName} glowed warmly and wiggled!`
                    : `The ${speciesInfo.eggName} gave a gentle wiggle!`,
                );
              }}
            />
          </div>

          {/* Right: Egg Care, Hatching Reveal Celebration, or Egg Selector */}
          <div className="panel-stack">
            {isRevealed ? (
              <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="section-kicker">Brand-New Companion</div>
                <h2 className="section-heading">
                  Say hello to {hatchedPetName || companion?.profile?.name || speciesInfo.name}!
                </h2>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.55 }}>
                  Your {speciesInfo.name} just popped out of the {speciesInfo.eggName} in its natural fur, ready to settle into <b>{revealRoomName}</b> and start living a little life of its own!
                </p>
                <button
                  className="btn-fantasy-start"
                  onClick={() => {
                    setHatchSequence('idle');
                    triggerChoreo('wave', speciesInfo.defaultLines.greeting);
                    void loadAll();
                  }}
                >
                  <span>🏡</span>
                  <span>ENTER {revealRoomName.toUpperCase()} →</span>
                </button>
              </div>
            ) : (
              <>
                <div className="clean-card">
                  <div className="section-kicker">
                    {isHatching
                      ? 'Hatching Right Now!'
                      : ready
                        ? 'Glowing Cracks Appeared — Ready to Hatch!'
                        : progress >= 70
                          ? 'Deep Golden Cracks Forming'
                          : progress >= 35
                            ? 'First Tiny Crack Appeared!'
                            : 'Resting Warmly in the Nest'}
                  </div>
                  <h2 className="section-heading">
                    {speciesInfo.eggName} → {speciesInfo.name}
                  </h2>
                  <p style={{ margin: '6px 0 14px', fontSize: 13, color: 'var(--muted)' }}>
                    Spend a few gentle moments warming your egg in the cozy nest until it cracks open.
                  </p>

                  <div className="meter-row">
                    <span>Warmth</span>
                    <div className="meter-track">
                      <div className="meter-fill" style={{ width: `${Math.min(100, progress)}%` }} />
                    </div>
                    <span>{Math.round(progress)}%</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 16 }}>
                    {(
                      [
                        ['warm', 'Keep Warm'],
                        ['talk', 'Speak Softly'],
                        ['gentle_rock', 'Gentle Rock'],
                        ['music', 'Play Lullaby'],
                      ] as const
                    ).map(([action, label]) => (
                      <button
                        key={action}
                        className="btn-mist"
                        disabled={busy || ready || isHatching}
                        onClick={() => {
                          setWobbleKey((k) => k + 1);
                          runAction(
                            () => apiFetch('/api/egg/interact', { method: 'POST', body: { action } }),
                            'The egg wobbled warmly in its nest!',
                          );
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {ready && (
                    <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div className="section-kicker">Your egg is glowing & ready!</div>
                      <input
                        className="piku-input"
                        value={companionNameInput}
                        disabled={isHatching}
                        onChange={(e) => setCompanionNameInput(e.target.value)}
                        placeholder="Name your companion"
                      />
                      <button
                        className="btn-fantasy-start"
                        disabled={busy || isHatching || !companionNameInput.trim()}
                        onClick={async () => {
                          const nameClean = companionNameInput.trim();
                          if (!nameClean) return;
                          setHatchedPetName(nameClean);
                          // Always hatch completely bare (natural fur/coat)!
                          localStorage.setItem(OUTFIT_KEY_PREFIX + selectedSpecies, 'bare');
                          setOutfitState('bare');
                          // Kick off the live 3D Wobble -> Crack -> Burst -> Shell Pop -> Companion Reveal right away!
                          pikuSfx.eggCrack();
                          window.setTimeout(() => pikuSfx.eggCrack(), 520);
                          setHatchSequence('hatching');
                          setBusy(true);
                          try {
                            const hatched = await apiFetch('/api/egg/hatch', {
                              method: 'POST',
                              token,
                              body: { companionName: nameClean },
                            });
                            if (hatched?.companion?.profile?.id) {
                              localStorage.setItem(
                                `piku_companion_species_${hatched.companion.profile.id}`,
                                selectedSpecies,
                              );
                            }
                            await loadAll();
                          } catch (err) {
                            setHatchSequence('idle');
                            showNotice(err instanceof Error ? err.message : 'Hatching failed', true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        <span>✦</span>
                        <span>{isHatching ? 'HATCHING...' : `HATCH ${companionNameInput.toUpperCase() || 'PIKU'}`}</span>
                        <span>✦</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Pick any of the 12 real 3D Eggs */}
                {!isHatching && (
                  <div className="clean-card">
                    <div className="egg-grid">
                      {SPECIES_CATALOGUE.map((sp) => (
                        <button
                          key={sp.slug}
                          className={`egg-chip ${selectedSpecies === sp.slug ? 'active' : ''}`}
                          onClick={() => {
                            selectSpecies(sp.slug);
                            setWobbleKey((k) => k + 1);
                          }}
                        >
                          <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--ink)' }}>{sp.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>{sp.eggName}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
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
    activeStageDest === 'home' ? `🏡 ${homeRoomCfg.roomName}` : `${destInfo.emoji} ${destInfo.label}`;
  const activeKitLoadout = getAdventureKitLoadout(
    advKit || companion.activeAdventure?.kitId || getRecommendedKitForDestination(activeStageDest),
  );

  const handleUseKitTool = (tool: AdventureKitToolSpec) => {
    if (tool.actionType === 'field_camera') {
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
  const handleFeedSnack = async (itemInstanceId?: string, snackName?: string, assetId?: string) => {
    // Only set activeFoodAssetUrl for specific 3D meals/treats; null uses the classic Berry Feed Bowl!
    const assetUrl = assetId ? `/models/${assetId}.glb` : null;
    setActiveFoodAssetUrl(assetUrl);
    setBusy(true);
    try {
      const res: any = await apiFetch('/api/companion/interact', {
        method: 'POST',
        token,
        body: { type: 'feed', ...(itemInstanceId ? { itemInstanceId } : {}) },
      });
      if (res?.accepted === false) {
        const line = res.companionLine || "I'm too full right now!";
        setSuggestedCare(res.suggestedAction ?? null);
        triggerChoreo('wave', line);
        showNotice(`💬 ${companion.profile.name}: "${line}"`);
      } else {
        setSuggestedCare(null);
        triggerChoreo('eat', snackName ? `Yum!! My favorite ${snackName}!` : speciesInfo.defaultLines.feed);
        showNotice(
          snackName
            ? `${companion.profile.name} walked to the dining table and enjoyed ${snackName}!`
            : `${companion.profile.name} walked to the bowl and munched honey berries!`,
        );
      }
      await loadAll();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not feed right now', true);
    } finally {
      setBusy(false);
    }
  };

  const handleTossBall = async () => {
    if (activeStageDest !== 'home') return;
    setBallTossKey((k) => k + 1);
    setSpeechOverride('Ooh!! The bouncy ball—I got it!!');
    window.clearTimeout((window as any).__pikuSpeech);
    (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
    showNotice(`🏐 Tossed the Starlight Bouncy Ball for ${companion.profile.name}!`);
    apiFetch('/api/companion/interact', { method: 'POST', token, body: { type: 'play' } })
      .then(() => loadAll())
      .catch(() => {});
  };

  const savePhotoToHomeWall = (payload: {
    source: 'player_camera' | 'player_photobooth';
    destinationId: string;
    caption: string;
    imageDataUrl?: string;
  }) => {
    if (!token) return;
    apiFetch('/api/photos', {
      method: 'POST',
      token,
      body: {
        source: payload.source,
        destinationId: payload.destinationId,
        caption: payload.caption,
        imageDataUrl: payload.imageDataUrl ?? null,
        hungOnWall: true,
      },
    })
      .then((res: any) => {
        if (Array.isArray(res?.photos)) setWallPhotos(res.photos);
      })
      .catch(() => {
        // non-blocking wall sync
      });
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
        itemDefinitionId === 'base'
          ? `↩️ Restored your base room furniture!`
          : `🏡 Placed ${label} right into ${homeRoomCfg.roomName}!`,
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not swap furniture', true);
    } finally {
      setBusy(false);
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
      const destMsg =
        res?.category === 'consumable'
          ? 'Added to your Pantry (ready to serve & eat)!'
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
          onDismiss={dismissCatchUp}
          onOpenDiary={() => {
            dismissCatchUp();
            setTab('diary');
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          userEmail={accountInfo.email}
          displayName={accountInfo.displayName || 'Caretaker'}
          companionName={companion.profile.name}
          settings={accountSettings}
          sfxEnabled={sfxOn}
          sfxVolume={sfxVol}
          ambienceEnabled={ambienceOn}
          ambienceVolume={ambVol}
          busy={busy}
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
              setSettingsOpen(false);
              await loadAll();
            } catch (err) {
              showNotice(err instanceof Error ? err.message : 'Failed to save settings', true);
            } finally {
              setBusy(false);
            }
          }}
          onExportData={() => {
            const payload = {
              exportedAt: new Date().toISOString(),
              account: accountInfo,
              settings: accountSettings,
              companion,
              diaries,
              memories,
              inventory: inventory.items,
              relationships,
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `piku-${companion.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-export.json`;
            a.click();
            URL.revokeObjectURL(url);
            pikuSfx.tap();
            showNotice('📦 Exported your PIKU companion data!');
          }}
          onDeleteAccount={async () => {
            setBusy(true);
            try {
              await apiFetch('/api/account', { method: 'DELETE', token });
              setSettingsOpen(false);
              handleLogout();
            } catch (err) {
              showNotice(err instanceof Error ? err.message : 'Could not delete account', true);
            } finally {
              setBusy(false);
            }
          }}
          onClose={() => setSettingsOpen(false)}
        />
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

      {notifOpen && (
        <div className="modal-backdrop" onClick={() => setNotifOpen(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: 480, maxHeight: '82vh', display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div className="section-kicker">Companion Updates</div>
                <h2 className="section-heading">Notifications</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {unreadNotifs > 0 && (
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ fontSize: 12, padding: '6px 11px' }}
                    onClick={() => {
                      pikuSfx.tap();
                      void markAllNotificationsRead();
                    }}
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  className="icon-circle"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 2 }}>
              {notifications.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)' }}>
                  No notifications yet. As {companion.profile.name} explores, writes diary pages, or meets friends, updates will appear here.
                </div>
              ) : (
                notifications.map((n) => {
                  const isUnread = n.status !== 'read' && !n.read_at;
                  const icon =
                    n.category === 'diary_entry'
                      ? '📖'
                      : n.category === 'social_encounter'
                        ? '🐾'
                        : '✨';
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        pikuSfx.tap();
                        if (isUnread) void markNotificationRead(n.id);
                        setNotifOpen(false);
                        if (n.category === 'diary_entry') setTab('diary');
                        else if (n.category === 'social_encounter') setTab('friends');
                      }}
                      style={{
                        textAlign: 'left',
                        width: '100%',
                        padding: '11px 13px',
                        borderRadius: 14,
                        border: isUnread ? '1.5px solid rgba(46, 134, 86, 0.35)' : '1px solid rgba(17,17,20,0.08)',
                        background: isUnread ? 'rgba(235, 250, 241, 0.92)' : '#f8f8fa',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: 10,
                        alignItems: 'flex-start',
                      }}
                    >
                      <span style={{ fontSize: 18, lineHeight: 1.2 }}>{icon}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 13.5, color: '#111114' }}>{n.title}</strong>
                          {isUnread && (
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: '#1e8e54',
                                flexShrink: 0,
                              }}
                              aria-label="Unread"
                            />
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: '#454852', marginTop: 3, lineHeight: 1.4 }}>
                          {n.body}
                        </div>
                        <div style={{ fontSize: 11, color: '#7a7e8a', marginTop: 4 }}>
                          {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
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
            style={{ cursor: 'pointer', border: 'none' }}
            onClick={() => setTab('closet')}
            title="Open Star Coin Shop & Closet"
          >
            <span>🪙</span>
            <span>{starCoins}</span>
          </button>
          {catchUpData && (catchUpData.latestDiary || catchUpData.highlights.length > 0) && (
            <button
              className="icon-circle"
              onClick={() => setCatchUpOpen(true)}
              title="While You Were Away Catch-Up"
              aria-label="Open While You Were Away Catch-Up"
            >
              📬
            </button>
          )}
          {isExploring && (
            <button
              className="btn-mist"
              disabled={busy}
              onClick={() => handleReturnHome(true)}
            >
              🏡 Return Home
            </button>
          )}
          <button
            className="icon-circle"
            onClick={() => {
              const next = !(sfxOn || ambienceOn);
              setSfxEnabled(next);
              setSfxOn(next);
              setAmbienceEnabled(next);
              setAmbienceOn(next);
              if (next) pikuSfx.tap();
            }}
            title={sfxOn || ambienceOn ? 'Mute Audio (Foley & Ambience)' : 'Unmute Audio (Foley & Ambience)'}
            aria-label={sfxOn || ambienceOn ? 'Mute audio' : 'Unmute audio'}
          >
            {sfxOn || ambienceOn ? '🔊' : '🔇'}
          </button>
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
            🔔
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
            className="icon-circle"
            onClick={() => setSettingsOpen(true)}
            title="Settings & Privacy"
            aria-label="Open Settings and Privacy"
          >
            🛡️
          </button>
          <button
            className={`icon-circle ${tab === 'lab' ? 'active' : ''}`}
            onClick={() => setTab(tab === 'lab' ? 'home' : 'lab')}
            title="Sprite Lab"
          >
            ⚙️
          </button>
          <button className="btn-mist" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Responsive Two-Column Sanctuary (3D Hero + Active Screen; Diary tab uses full page without the pet home stage) */}
      <div className={`sanctuary-grid ${tab === 'diary' && !stageFullscreen ? 'diary-only-page' : ''}`}>
        {/* LEFT COLUMN: PERSISTENT LIVE 3D COMPANION STAGE (Sticky on both desktop & mobile; hidden on Diary page!) */}
        {!(tab === 'diary' && !stageFullscreen) && (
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
                  <span className="stage-glass-pill">
                    ✦ {worldFoundPickups.length}/{worldTotalPickups} Found · 🪙 {starCoins}
                  </span>
                )}
                {activeStageDest !== 'home' && (() => {
                  const curW = WEATHER_OPTIONS.find((w) => w.id === weatherMode) ?? WEATHER_OPTIONS[0];
                  return (
                    <button
                      className="stage-glass-btn"
                      title={`Weather: ${curW.label} (click to switch)`}
                      onClick={() => {
                        const idx = WEATHER_OPTIONS.findIndex((w) => w.id === weatherMode);
                        const next = WEATHER_OPTIONS[(idx + 1) % WEATHER_OPTIONS.length];
                        setWeatherMode(next.id);
                        pikuSfx.tap();
                        showNotice(`${next.emoji} Weather: ${next.label}`);
                      }}
                    >
                      <span>{curW.emoji}</span>
                      <span>{curW.label}</span>
                    </button>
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
                  <span className="stage-glass-pill">
                    ✦ {worldFoundPickups.length}/{worldTotalPickups} Found · 🪙 {starCoins}
                  </span>
                )}
                {activeStageDest !== 'home' && (() => {
                  const curW = WEATHER_OPTIONS.find((w) => w.id === weatherMode) ?? WEATHER_OPTIONS[0];
                  return (
                    <button
                      className="stage-glass-btn"
                      title={`Weather: ${curW.label} (click to switch)`}
                      onClick={() => {
                        const idx = WEATHER_OPTIONS.findIndex((w) => w.id === weatherMode);
                        const next = WEATHER_OPTIONS[(idx + 1) % WEATHER_OPTIONS.length];
                        setWeatherMode(next.id);
                        pikuSfx.tap();
                        showNotice(`${next.emoji} Weather: ${next.label}`);
                      }}
                    >
                      <span>{curW.emoji}</span>
                      <span>{curW.label}</span>
                    </button>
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
            destinationId={activeStageDest}
            choreography={choreo}
            choreographyKey={choreoKey}
            trophyItemIds={trophyItemIds}
            ballTossTriggerKey={ballTossKey}
            activeFoodAssetUrl={activeFoodAssetUrl}
            homeDecorThemeId={homeDecorThemeId}
            roomPlacements={placements}
            worldNpcs={activeSession?.npcs ?? []}
            worldPickups={activeSession?.pickups ?? []}
            worldDigSpots={activeSession?.digSpots ?? []}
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
                setPostcardDataUrl(res.snapshotDataUrl);
                savePhotoToHomeWall({
                  source: 'player_camera',
                  destinationId: activeStageDest,
                  caption: `${companion.profile.name}'s Field Snap at ${destInfo.label}`,
                  imageDataUrl: res.snapshotDataUrl,
                });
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
              };
              const list = cycles[activeStageDest] ?? cycles.home;
              const curIdx = petTapIdxRef.current[activeStageDest] ?? 0;
              const pick = list[curIdx % list.length];
              petTapIdxRef.current[activeStageDest] = (curIdx + 1) % list.length;
              triggerChoreo(pick.choreo, pick.line);
            }}
            onHomeObjectTap={(kind: HomeInteractKind, meta) => {
              if (kind === 'bed') {
                setSpeechOverride(speciesInfo.defaultLines.rest);
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🌙 ${companion.profile.name} headed to bed for a cozy nap!`);
              } else if (kind === 'bowl') {
                setActiveFoodAssetUrl(null);
                setSpeechOverride(speciesInfo.defaultLines.feed);
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🍓 ${companion.profile.name} walked over to the berry bowl!`);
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
              } else if (kind === 'meal_pancake') {
                setActiveFoodAssetUrl('/models/PIKU_FOOD_PANCAKE_STACK_V01.glb');
                setSpeechOverride('Mmm!! Warm Honey Pancake Stack!!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🥞 Serving Honey Pancake Stack for ${companion.profile.name}!`);
              } else if (kind === 'meal_ramen') {
                setActiveFoodAssetUrl('/models/PIKU_FOOD_RAMEN_BOWL_V01.glb');
                setSpeechOverride('Slurp~ Steaming Golden Broth Ramen!!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🍜 Serving Golden Broth Ramen for ${companion.profile.name}!`);
              } else if (kind === 'meal_pie' || kind === 'dining_table') {
                setActiveFoodAssetUrl('/models/PIKU_FOOD_BERRY_PIE_V01.glb');
                setSpeechOverride('Ooh!! Sweet Meadow Lattice Berry Pie!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 4600);
                showNotice(`🥧 Serving Meadow Lattice Berry Pie for ${companion.profile.name}!`);
              }
            }}
            onManualMove={() => setAutoExplore(false)}
            onNearbyTargetChange={(t) => setNearbyTarget(t)}
            weatherMode={weatherMode}
            wallPhotos={wallPhotos}
            companionName={companion.profile.name}
            onWallPhotoTap={(pic) => setViewedWallPhoto(pic)}
            onSocialPropInteract={({ spec, snapshotDataUrl }) => {
              if (spec.kind === 'photobooth') {
                setCameraFlashKey((k) => k + 1);
                if (snapshotDataUrl) {
                  setPostcardDataUrl(snapshotDataUrl);
                  savePhotoToHomeWall({
                    source: 'player_photobooth',
                    destinationId: activeStageDest,
                    caption: `${companion.profile.name} at ${destInfo.label} Photo Booth`,
                    imageDataUrl: snapshotDataUrl,
                  });
                }
                setSpeechOverride('Cheese!! I hung our Photo Booth keepsake right on our home wall!!');
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5000);
                showNotice(`📸 Snapped & hung Photo Booth keepsake on ${companion.profile.name}'s home wall!`);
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
                showNotice(`🔒 ${spec.label} — Locked!`);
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
            onNpcEncounter={(npc) => {
              setMetFriends((prev) =>
                prev.some((f) => f.id === npc.id) ? prev : [...prev, { ...npc, destId: activeStageDest }],
              );
              setSpeechOverride(`${npc.name}: “${npc.greeting}”`);
              window.clearTimeout((window as any).__pikuSpeech);
              (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5200);
              showNotice(`🐾 Met ${npc.name} in ${destInfo.label}!`);
              // Record real encounter in shared world DB when meeting a live companion!
              if (npc.companionId) {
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
              onClose={() => setActiveMiniGame(null)}
              onComplete={(reward) => {
                const destNow = activeStageDest;
                setActiveMiniGame(null);
                setSpeechOverride(`${reward.emoji} ${reward.summary}`);
                window.clearTimeout((window as any).__pikuSpeech);
                (window as any).__pikuSpeech = window.setTimeout(() => setSpeechOverride(null), 5800);
                triggerChoreo('celebrate');
                pikuSfx.sparkle();
                showNotice(`${reward.emoji} ${reward.summary}`);
                apiFetch('/api/world/activity', {
                  method: 'POST',
                  body: {
                    destinationId: destNow,
                    activityTitle: reward.title,
                    summary: reward.summary,
                    emoji: reward.emoji,
                    coins: reward.coins,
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

          {/* On-Screen Interactive 2.5D Adventure Kit Dock (Floating translucent right inside the 3D viewport — zero white background strip!) */}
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
                  Pinned Community Notes
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 9, maxHeight: 205, overflowY: 'auto', marginBottom: 12 }}>
                  {boardNotes.map((note) => (
                    <div
                      key={note.id}
                      style={{
                        background: note.color,
                        borderRadius: 16,
                        padding: '11px 12px',
                        boxShadow: '0 4px 12px rgba(24, 18, 12, 0.08)',
                        border: '1px solid rgba(17, 17, 20, 0.06)',
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 900, opacity: 0.72, marginBottom: 4 }}>📌 {note.author}</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.4, color: '#1e1c24' }}>{note.text}</div>
                    </div>
                  ))}
                </div>

                <form
                  className="chat-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = noticeNoteInput.trim();
                    if (!trimmed) return;
                    const palette = ['#FFF4C7', '#FFE5EC', '#E3F6FF', '#E5F8EA', '#F2E8FF'];
                    setBoardNotes((prev) => [
                      {
                        id: `note_${Date.now()}`,
                        author: companion.profile.name,
                        dest: activeStageDest,
                        text: trimmed,
                        color: palette[prev.length % palette.length],
                      },
                      ...prev,
                    ]);
                    setNoticeNoteInput('');
                    pikuSfx.sparkle();
                    showNotice(`📌 Pinned ${companion.profile.name}'s note onto ${noticeboardOpen.name}!`);
                  }}
                >
                  <input
                    placeholder={`Pin a cheerful note from ${companion.profile.name}...`}
                    maxLength={120}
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
                <div className="chat-feed" style={{ maxHeight: 240, minHeight: 140, marginBottom: 10 }}>
                  {messages.length === 0 && (
                    <div className="chat-bubble companion">
                      Hi!! Say hello or ask me about my day, my outfit, or where I want to explore next!
                    </div>
                  )}
                  {messages.slice(-8).map((m) => (
                    <div key={m.id} className={`chat-bubble ${m.role}`}>
                      <div>{m.content}</div>
                    </div>
                  ))}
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
                      <span className="star-coins-pill">🪙 {starCoins}</span>
                    </div>
                    <div className="shop-grid" style={{ maxHeight: 190, overflowY: 'auto', paddingBottom: 4 }}>
                      {shopItems.slice(0, 8).map((entry: any) => {
                        const def = entry.definition;
                        const canAfford = starCoins >= entry.priceCoins;
                        return (
                          <div key={entry.itemDefinitionId} className="shop-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 18 }}>{entry.emoji}</span>
                              <span className="shop-tag">{entry.tag}</span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 900, marginTop: 2 }}>{def?.name ?? entry.itemDefinitionId}</div>
                            <button
                              type="button"
                              className={canAfford ? 'btn-black' : 'btn-mist'}
                              disabled={busy || !canAfford}
                              style={{ marginTop: 6, padding: '6px 8px', fontSize: 11.5 }}
                              onClick={() => void handleBuyShopItem(entry.itemDefinitionId)}
                            >
                              {canAfford ? `Buy · ${entry.priceCoins} 🪙` : `Need ${entry.priceCoins} 🪙`}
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
                  busy={busy}
                  onEatFood={(id, name) => void handleEatInventoryFood(id, name)}
                  onSwapFurniture={(slotId, itemId, label) => void handleSwapFurnitureSlot(slotId, itemId, label)}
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
                  <span>🪙 {starCoins} Star Coins</span>
                  <span>🎒 {inventory.items.length} Total Inventory Entries</span>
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

                {/* 3 Pastel Care Cards (Pip Style — with Mood-Aware Companion Agency!) */}
                <div className="care-tiles" style={{ marginTop: 16 }}>
                  <button
                    className={`care-tile ${suggestedCare === 'feed' ? 'care-suggested' : ''}`}
                    style={{ background: '#FFF1E6' }}
                    disabled={busy}
                    onClick={() => void handleFeedSnack()}
                  >
                    <div className="care-tile-title">Feed</div>
                    <div className="care-tile-sub">
                      {suggestedCare === 'feed' ? '✨ Wants this!' : 'Berry bowl'}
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

                {/* Quick Home Feast Table & Toys + Instant Wallpaper/Floor Style Swatches! */}
                {activeStageDest === 'home' && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button
                        className="btn-mist"
                        style={{ padding: '7px 11px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => void handleTossBall()}
                      >
                        🏐 Toss Ball
                      </button>
                      <button
                        className="btn-mist"
                        style={{ padding: '7px 11px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => void handleFeedSnack(undefined, 'Honey Pancake Stack', 'PIKU_FOOD_PANCAKE_STACK_V01')}
                      >
                        🥞 Pancakes
                      </button>
                      <button
                        className="btn-mist"
                        style={{ padding: '7px 11px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => void handleFeedSnack(undefined, 'Golden Broth Ramen', 'PIKU_FOOD_RAMEN_BOWL_V01')}
                      >
                        🍜 Ramen
                      </button>
                      <button
                        className="btn-mist"
                        style={{ padding: '7px 11px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => void handleFeedSnack(undefined, 'Meadow Berry Pie', 'PIKU_FOOD_BERRY_PIE_V01')}
                      >
                        🥧 Berry Pie
                      </button>
                      {ownedSnacks.map((sn: any) => {
                        const def = inventory.catalogue?.[sn.item_definition_id];
                        const icon =
                          sn.item_definition_id === 'food_starlight_cupcake'
                            ? '🧁'
                            : sn.item_definition_id === 'food_frosted_donut'
                              ? '🍩'
                              : sn.item_definition_id === 'food_berry_smoothie'
                                ? '🥤'
                                : sn.item_definition_id === 'food_pancake_stack'
                                  ? '🥞'
                                  : sn.item_definition_id === 'food_ramen_bowl'
                                    ? '🍜'
                                    : sn.item_definition_id === 'food_berry_pie'
                                      ? '🥧'
                                      : '🍎';
                        return (
                          <button
                            key={sn.instance_id}
                            className="btn-mist"
                            style={{ padding: '7px 11px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() => void handleFeedSnack(sn.instance_id, def?.name, def?.assetId)}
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

              {/* Elo-style Vivid Lime Sprite Check-In Banner — opens the Storybook Catch-Up Modal on return! */}
              <button
                className="vivid-banner lime"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setBusyLabel('Waking Fly.io Sprite...');
                  try {
                    await apiFetch('/api/ops/simulate', {
                      method: 'POST',
                      token,
                      body: { simulatedElapsedMinutes: simMinutes, forceDiary: false },
                    });
                    await loadAll();
                    const freshCatchUp = await apiFetch('/api/companion/catchup', { token });
                    if (freshCatchUp) {
                      setCatchUpData(freshCatchUp as CatchUpPayload);
                      setCatchUpOpen(true);
                    }
                    showNotice(`${companion.profile.name} lived ${simMinutes}m on its Fly.io Sprite!`);
                  } catch (err) {
                    showNotice(err instanceof Error ? err.message : 'Sprite cycle failed', true);
                  } finally {
                    setBusy(false);
                    setBusyLabel('');
                  }
                }}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, opacity: 0.68, textTransform: 'uppercase' }}>
                    Fly.io Sprite · {companion.runtime?.spriteId ?? 'piku-dev'}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 900, marginTop: 2 }}>
                    {busy && busyLabel ? busyLabel : `Check In Later (+${simMinutes}m)`}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.72, marginTop: 2 }}>
                    Advance offline life & write a fresh first-person diary page
                  </div>
                </div>
                <span className="icon-circle dark">→</span>
              </button>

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
            <>
              {/* Clean Sub-Nav inside Closet/Inventory: Wardrobe & Shop | All Game Inventory (3D) | Room Furniture Swap */}
              <div className="clean-card" style={{ padding: '10px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(
                  [
                    ['wardrobe', '🚪 Wardrobe & Shop'],
                    ['collection', '🎒 All Inventory (3D)'],
                    ['furniture', '🛋️ Room Furniture'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={closetSubTab === key ? 'btn-black' : 'btn-mist'}
                    style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
                    onClick={() => setClosetSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {closetSubTab === 'collection' && (
                <div className="clean-card">
                  <CollectionEncyclopedia
                    inventoryItems={inventory.items}
                    roomPlacements={placements}
                    busy={busy}
                    onEatFood={(id, name) => void handleEatInventoryFood(id, name)}
                    onSwapFurniture={(slotId, itemId, label) => void handleSwapFurnitureSlot(slotId, itemId, label)}
                  />
                </div>
              )}

              {closetSubTab === 'furniture' && (
                <div className="clean-card">
                  <div className="section-kicker">Base vs. Shop Furniture</div>
                  <h2 className="section-heading" style={{ marginBottom: 6 }}>
                    Swap Furniture in {homeRoomCfg.roomName}
                  </h2>
                  <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 12px' }}>
                    Switch any room slot between your original base furniture and any furniture you own from the Star Coin Shop!
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {FURNITURE_SLOTS.map((slot) => {
                      const ownedForSlot = MASTER_COLLECTION.filter(
                        (it) =>
                          it.roomSlotId === slot.slotId &&
                          inventory.items.some((inv: any) => inv.item_definition_id === it.id && Number(inv.quantity) > 0),
                      );
                      const activeOverride = placements.find((p: any) => p.room_id === slot.slotId)?.item_definition_id ?? 'base';
                      return (
                        <div key={slot.slotId} style={{ padding: '10px 12px', borderRadius: 16, background: 'var(--mist)' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 900, marginBottom: 6 }}>
                            {slot.emoji} {slot.label}
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              disabled={busy}
                              className={activeOverride === 'base' ? 'btn-black' : 'btn-mist'}
                              style={{ padding: '6px 10px', fontSize: 11.5, background: activeOverride === 'base' ? undefined : '#fff' }}
                              onClick={() => void handleSwapFurnitureSlot(slot.slotId, 'base', slot.baseLabel)}
                            >
                              {slot.baseLabel} {activeOverride === 'base' ? '✓' : ''}
                            </button>
                            {ownedForSlot.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={busy}
                                className={activeOverride === opt.id ? 'btn-black' : 'btn-mist'}
                                style={{ padding: '6px 10px', fontSize: 11.5, background: activeOverride === opt.id ? undefined : '#fff' }}
                                onClick={() => void handleSwapFurnitureSlot(slot.slotId, opt.id, opt.name)}
                              >
                                {opt.emoji} {opt.name} {activeOverride === opt.id ? '✓' : ''}
                              </button>
                            ))}
                            {ownedForSlot.length === 0 && (
                              <span style={{ fontSize: 11.5, color: 'var(--muted)', alignSelf: 'center' }}>
                                Buy alternate styles in Star Coin Shop
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {closetSubTab === 'wardrobe' && (
                <>
              {/* Owned Pantry Meals & Treats bought from Shop -> Serve & Eat Directly! */}
              {(() => {
                const ownedFoods = inventory.items.filter((it: any) =>
                  String(it.item_definition_id || '').startsWith('food_') && Number(it.quantity) > 0,
                );
                if (ownedFoods.length === 0) return null;
                return (
                  <div className="clean-card">
                    <div className="section-kicker">Your Pantry · Ready to Eat</div>
                    <h2 className="section-heading" style={{ marginBottom: 10 }}>
                      🍽️ Serve Bought Meals & Treats
                    </h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {ownedFoods.map((it: any) => {
                        const def = inventory.catalogue?.[it.item_definition_id];
                        const colItem = MASTER_COLLECTION.find((m) => m.id === it.item_definition_id);
                        return (
                          <button
                            key={it.instance_id}
                            type="button"
                            disabled={busy}
                            className="btn-mist"
                            style={{ padding: '8px 12px', fontSize: 12.5, gap: 6 }}
                            onClick={() => void handleEatInventoryFood(it.item_definition_id, def?.name ?? it.item_definition_id)}
                          >
                            <span>{colItem?.emoji ?? '🍽️'}</span>
                            <span>{def?.name ?? it.item_definition_id}</span>
                            <span style={{ fontWeight: 900, opacity: 0.7 }}>×{it.quantity}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="clean-card">
                <h2 className="section-heading" style={{ marginBottom: 14 }}>
                  {speciesInfo.outfitThemeName ?? 'Wardrobe'}
                </h2>

                {/* 5-State Modular Outfit Tiles for YOUR companion only */}
                <div className="outfit-grid">
                  {speciesInfo.outfitStates.map((opt) => (
                    <button
                      key={opt.id}
                      className={`outfit-tile ${outfitState === opt.id ? 'active' : ''}`}
                      onClick={() => selectOutfitState(opt.id)}
                    >
                      <span style={{ fontSize: 20 }}>{OUTFIT_ICONS[opt.id]}</span>
                      <span className="outfit-tile-label">{opt.shortLabel}</span>
                    </button>
                  ))}
                </div>

                <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 18, background: 'var(--mist)' }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>{currentOutfitOption.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    {currentOutfitOption.description}
                  </div>
                </div>

                {/* Video 4's Iconic Jet-Black 'Wear it' & Soft Mist 'Take it off' */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
                  <button
                    className="btn-black"
                    onClick={() => {
                      triggerChoreo('wave', speciesInfo.defaultLines.outfit);
                      showNotice(`Saved ${currentOutfitOption.label}!`);
                    }}
                  >
                    Wear {currentOutfitOption.label}
                  </button>
                  {outfitState !== 'bare' && (
                    <button
                      className="btn-mist"
                      onClick={() => selectOutfitState('bare')}
                    >
                      Take it off (Natural Fur)
                    </button>
                  )}
                </div>
              </div>

              {/* Swappable Home Wallpaper & Floor Finish Palette */}
              <div className="clean-card">
                <div className="section-kicker">Room Customisation</div>
                <h2 className="section-heading" style={{ marginBottom: 10 }}>
                  Wallpaper & Floor Style
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
                  {HOME_DECOR_THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      className={`outfit-tile ${homeDecorThemeId === th.id ? 'active' : ''}`}
                      style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '9px 10px', gap: 8 }}
                      onClick={() => selectHomeDecorTheme(th.id, th.label)}
                    >
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: th.swatch,
                          border: '1.5px solid rgba(0,0,0,0.12)',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: 11.5, fontWeight: 800, textAlign: 'left' }}>{th.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Star Coin Shop — Spend Earned Coins on Real 3D Snacks, Toys & Home Furniture! */}
              <div className="clean-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Spend Earned Coins</div>
                    <h2 className="section-heading">Star Coin Shop</h2>
                  </div>
                  <span className="star-coins-pill">🪙 {starCoins}</span>
                </div>
                <div className="shop-grid">
                  {shopItems.map((entry: any) => {
                    const def = entry.definition;
                    const canAfford = starCoins >= Number(entry.priceCoins);
                    return (
                      <div key={entry.itemDefinitionId} className="shop-card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontSize: 22 }}>{entry.emoji}</span>
                          <span className="shop-tag">{entry.tag}</span>
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{def?.name ?? entry.itemDefinitionId}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.35, flex: 1 }}>
                          {def?.description}
                        </div>
                        <button
                          className={canAfford ? 'btn-black' : 'btn-mist'}
                          style={{ padding: '7px 10px', fontSize: 12, marginTop: 8, width: '100%' }}
                          disabled={busy || !canAfford}
                          onClick={() => void handleBuyShopItem(entry.itemDefinitionId)}
                        >
                          {canAfford ? `Buy · 🪙 ${entry.priceCoins}` : `Need 🪙 ${entry.priceCoins}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Belongings & Sanctuary Room Decor */}
              <div className="clean-card">
                <div className="section-kicker">Belongings & Home Sanctuary Decor</div>
                <h2 className="section-heading" style={{ marginBottom: 8 }}>
                  Keepsakes ({inventory.items.length})
                </h2>
                {inventory.items.map((item) => {
                  const def = inventory.catalogue[item.item_definition_id];
                  const isEquip = Boolean(def?.slot);
                  const isFurniture = def?.category === 'furniture' || def?.category === 'decoration';
                  return (
                    <div key={item.instance_id} className="list-row">
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                          {def?.name ?? item.item_definition_id} ×{item.quantity}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{def?.description}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {isEquip && (
                          <button
                            className={item.equipped_slot ? 'btn-mist' : 'btn-black'}
                            style={{ padding: '8px 14px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () =>
                                  apiFetch('/api/inventory/equip', {
                                    method: 'POST',
                                    body: { itemInstanceId: item.instance_id, equip: !item.equipped_slot },
                                  }),
                                item.equipped_slot ? 'Put away.' : `${companion.profile.name} put it on!`,
                              )
                            }
                          >
                            {item.equipped_slot ? 'Take off' : 'Wear'}
                          </button>
                        )}
                        {isFurniture && (
                          <button
                            className="btn-mist"
                            style={{ padding: '8px 14px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () =>
                                  apiFetch('/api/home/placements', {
                                    method: 'POST',
                                    body: {
                                      itemInstanceId: item.instance_id,
                                      position: { x: Math.round((Math.random() * 3 - 1.5) * 10) / 10, y: 0, z: 0 },
                                    },
                                  }),
                                `Placed ${def?.name} in Sanctuary!`,
                              )
                            }
                          >
                            Place
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {placements.length > 0 && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                    <div className="section-kicker" style={{ marginBottom: 6 }}>
                      Placed in Sanctuary ({placements.length})
                    </div>
                    {placements.map((p) => (
                      <div key={p.id} className="list-row">
                        <span style={{ fontSize: 13, fontWeight: 700 }}>
                          {inventory.catalogue[p.item_definition_id]?.name ?? p.item_definition_id}
                        </span>
                        <button
                          className="btn-mist danger"
                          style={{ padding: '6px 12px', fontSize: 11.5 }}
                          disabled={busy}
                          onClick={() =>
                            runAction(() => apiFetch(`/api/home/placements/${p.id}`, { method: 'DELETE' }), 'Packed away.')
                          }
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
                </>
              )}
            </>
          )}

          {/* ---------------- EXPLORE (ADVENTURES) TAB ---------------- */}
          {tab === 'explore' && (
            <>
              {activeStageDest !== 'home' && activeSession && (
                <div className="clean-card">
                  <div className="section-kicker">Live Open-World Exploration</div>
                  <h2 className="section-heading" style={{ marginBottom: 4 }}>
                    {destInfo.emoji} {destInfo.label}
                  </h2>
                  <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
                    Use the round joystick (or WASD) to roam smoothly in 360°, tap Interact to play arcade games, shop stalls, sit or inspect landmarks, and collect real 3D treasures!
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {activeSession.pickups.map((p) => {
                      const got = foundPickups.some((f) => f.id === p.id);
                      return (
                        <span
                          key={p.id}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            background: got ? '#111114' : 'var(--mist)',
                            color: got ? '#FFFFFF' : 'var(--muted)',
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          {got ? '✓ ' : ''}
                          {p.emoji} {p.name}
                        </span>
                      );
                    })}
                  </div>
                  {worldMetFriends.length > 0 && (
                    <div style={{ marginTop: 10, fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>
                      🐾 Friends met here: {worldMetFriends.map((f) => f.name).join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="clean-card">
                <div className="section-kicker">Fantasy World Outings</div>
                <h2 className="section-heading" style={{ marginBottom: 12 }}>
                  Choose a Destination
                </h2>

                <div className="dest-stack">
                  {destinations
                    .filter((d) => d.id !== 'home')
                    .map((d) => {
                      const theme = DEST_THEME[d.id] ?? DEST_THEME.park;
                      const isActive = activeStageDest === d.id;
                      const hereNow = presence.filter((p) => p.destinationId === d.id);
                      return (
                        <div
                          key={d.id}
                          className={`dest-stack-card ${advDest === d.id ? 'selected' : ''}`}
                          style={{ background: theme.cardBg, color: theme.cardText }}
                          onClick={() => {
                            enterExploreDestination(d.id);
                            triggerChoreo('wave', `Ooh! Look at ${theme.label}!`);
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 15, fontWeight: 900 }}>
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
                                  🐾 {Array.from(new Set(hereNow.map((p) => p.companionName))).join(', ')} here now
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>{d.description}</div>
                          </div>
                          <span
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: '50%',
                              background: 'rgba(255,255,255,0.22)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 900,
                              flexShrink: 0,
                            }}
                          >
                            {isActive ? '✓' : '→'}
                          </span>
                        </div>
                      );
                    })}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
                  <select className="piku-select" value={advKit} onChange={(e) => setAdvKit(e.target.value)}>
                    <option value="">Travel Light (No Kit)</option>
                    {kits.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="piku-input"
                    value={advObjective}
                    onChange={(e) => setAdvObjective(e.target.value)}
                    placeholder="Optional wish or goal..."
                  />
                  <button
                    className="btn-black"
                    disabled={busy || Boolean(companion.activeAdventure)}
                    onClick={() => {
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
                  >
                    {companion.activeAdventure ? 'Outing Currently In Progress' : `Send ${companion.profile.name} Out →`}
                  </button>
                  {isExploring && (
                    <button
                      className="btn-mist"
                      disabled={busy}
                      onClick={() => handleReturnHome(true)}
                    >
                      🏡 Stop Exploring & Return Home
                    </button>
                  )}
                </div>
              </div>

              <div className="clean-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div>
                    <div className="section-kicker">Saved Forever</div>
                    <h2 className="section-heading">Treasure Bag ({savedWorldTreasures.length})</h2>
                  </div>
                  <span className="star-coins-pill">🪙 {starCoins} Coins</span>
                </div>
                {savedWorldTreasures.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                    Walk up to glittering 3D items in any world to save them permanently to {companion.profile.name}’s bag and earn Star Coins!
                  </p>
                ) : (
                  <div className="treasure-bag-grid">
                    {savedWorldTreasures.map((it: any) => {
                      const defId = String(it.item_definition_id || '');
                      const rawId = resolveTrophy3dSlug(defId) ?? 'diamond';
                      const def = inventory.catalogue?.[defId];
                      return (
                        <div key={it.instance_id} className="treasure-bag-tile" title={def?.description ?? rawId}>
                          <img src={`/item-icons/${rawId}.png`} alt={def?.name ?? rawId} className="treasure-bag-img" />
                          <span className="treasure-bag-qty">×{it.quantity}</span>
                          <span className="treasure-bag-name">{def?.name ?? rawId}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="clean-card">
                <div className="section-kicker">Travel Log</div>
                <h2 className="section-heading" style={{ marginBottom: 8 }}>
                  Past & Active Outings ({adventures.length})
                </h2>
                {adventures.length === 0 && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No outings yet — pick a destination above!</p>
                )}
                {adventures.map((a) => (
                  <div key={a.id} className="list-row" style={{ display: 'block' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 14 }}>
                        {DEST_THEME[a.destination_id]?.emoji} {DEST_THEME[a.destination_id]?.label ?? a.destination_id}
                      </strong>
                      <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: 'var(--mist)' }}>
                        {a.status}
                      </span>
                    </div>
                    {a.objective && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>{a.objective}</div>}
                    {Array.isArray(a.discoveries) && a.discoveries.length > 0 && (
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>
                        ✦ Brought back: {a.discoveries.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ---------------- DIARY (FULL-PAGE WIDE FANTASY STORYBOOK JOURNAL) TAB ---------------- */}
          {tab === 'diary' && (
            <div className="clean-card diary-page-stage">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="section-kicker">Written strictly by {companion.profile.name}</div>
                  <h2 className="section-heading">{companion.profile.name}&apos;s Fantasy Diary</h2>
                </div>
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
              />
            </div>
          )}

          {/* ---------------- CHAT (TALK) TAB ---------------- */}
          {tab === 'chat' && (
            <div className="clean-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, borderBottom: '1px solid var(--line)', marginBottom: 12 }}>
                <div>
                  <div className="section-kicker">Grounded in verified memories</div>
                  <h2 className="section-heading">Chat with {companion.profile.name}</h2>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 800, color: '#1A9859' }}>● Awake</span>
              </div>

              <div className="chat-stream">
                {messages.length === 0 && (
                  <div className="chat-bubble companion">
                    Hi!! Say hello or ask me about my day, my outfit, or where I want to explore next!
                  </div>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`chat-bubble ${m.role}`}>
                    <div>{m.content}</div>
                    {m.role === 'companion' && (
                      <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 4, fontWeight: 700 }}>
                        {m.connector_used ? 'Fly.io OpenRouter Connector' : 'Local voice'}
                        {Array.isArray(m.referenced_memory_ids) && m.referenced_memory_ids.length > 0
                          ? ` · ${m.referenced_memory_ids.length} memories`
                          : ''}
                      </div>
                    )}
                  </div>
                ))}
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
          )}

          {/* ---------------- FRIENDS TAB ---------------- */}
          {tab === 'friends' && (
            <>
              <div className="clean-card">
                <div className="section-kicker">Shared World Plaza</div>
                <h2 className="section-heading" style={{ marginBottom: 8 }}>
                  Companions Nearby ({presence.length})
                </h2>
                {presence.length === 0 && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                    No other companions nearby yet. Open a second browser tab, hatch another companion, and they’ll appear right here!
                  </p>
                )}
                {presence.map((p) => (
                  <div key={p.companionId} className="list-row">
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{p.companionName}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        At {DEST_THEME[p.destinationId]?.label ?? p.destinationId}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn-black"
                        style={{ padding: '8px 14px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () =>
                              apiFetch('/api/social/interact', {
                                method: 'POST',
                                body: { targetCompanionId: p.companionId, destinationId: 'park' },
                              }),
                            `${companion.profile.name} met up with ${p.companionName}!`,
                          )
                        }
                      >
                        Say Hello
                      </button>
                      <button
                        className="btn-mist"
                        style={{ padding: '8px 11px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => {
                          setReportReason('Inappropriate companion name or behavior');
                          setReportTarget({ companionId: p.companionId, companionName: p.companionName });
                        }}
                      >
                        Report
                      </button>
                      <button
                        className="btn-mist danger"
                        style={{ padding: '8px 12px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () =>
                              apiFetch('/api/social/block', {
                                method: 'POST',
                                body: { targetCompanionId: p.companionId, reason: 'Blocked by user' },
                              }),
                            `Blocked ${p.companionName}.`,
                          )
                        }
                      >
                        Block
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="clean-card">
                <div className="section-kicker">Relationships</div>
                <h2 className="section-heading" style={{ marginBottom: 8 }}>
                  Friendships ({relationships.length})
                </h2>
                {relationships.length === 0 && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No friendships recorded yet.</p>
                )}
                {relationships.map((r) => (
                  <div key={r.id} className="list-row" style={{ display: 'block' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{r.otherCompanionName}</strong>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#157347' }}>{r.stage.replace('_', ' ')}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      Familiarity {r.familiarity} · Comfort {r.comfort} · {r.sharedExperienceCount} shared outings
                    </div>
                  </div>
                ))}
                {encounters.slice(0, 4).map((e) => (
                  <div key={e.id} className="list-row" style={{ display: 'block', fontSize: 12.5 }}>
                    <b>{e.outcome}:</b> {e.summary}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ---------------- SPRITE LAB (HACKATHON TELEMETRY) ---------------- */}
          {tab === 'lab' && (
            <>
              <div className="clean-card">
                <div className="section-kicker">Fly.io Hack-mas Telemetry</div>
                <h2 className="section-heading" style={{ marginBottom: 10 }}>
                  Live Sprite & OpenRouter Connector
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>Simulation window (min):</span>
                  <input
                    className="piku-input"
                    type="number"
                    style={{ width: 96, padding: '8px 12px' }}
                    value={simMinutes}
                    min={15}
                    max={240}
                    onChange={(e) => setSimMinutes(Number(e.target.value))}
                  />
                </div>

                {jobs.slice(0, 4).map((j) => (
                  <div key={j.id} className="list-row" style={{ display: 'block' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <code>{j.id}</code>
                      <b style={{ color: '#157347' }}>{j.status}</b>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      Sprite: {j.spriteId} · {j.eventsCreated} events · {j.durationMs ?? 0}ms
                    </div>
                  </div>
                ))}

                <div className="section-kicker" style={{ marginTop: 14, marginBottom: 6 }}>
                  Connector Audit Calls ({connectorCalls.length})
                </div>
                {connectorCalls.slice(0, 4).map((c) => (
                  <div key={c.id} className="list-row" style={{ display: 'block' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>
                        {c.provider} ({c.task_type})
                      </strong>
                      <b style={{ color: c.status === 'success' ? '#157347' : '#B57A1A' }}>{c.status}</b>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      Conn: {c.connection_id} · {c.latency_ms}ms · {c.model}
                    </div>
                  </div>
                ))}
              </div>

              <div className="clean-card">
                <div className="section-kicker" style={{ marginBottom: 8 }}>
                  Active 3D Blender Asset Contract
                </div>
                <div className="code-block">
                  {JSON.stringify(
                    {
                      species: speciesInfo.slug,
                      outfitState,
                      activeGlb: currentOutfitOption.modelUrl,
                      activeRoom: homeRoomCfg.roomName,
                      choreography: choreo,
                      latestDecision: traces[0]?.selected_activity_id ?? null,
                      equippedSlots: equipped.map((i) => i.item_definition_id),
                    },
                    null,
                    2,
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* iOS FLOATING LIQUID-GLASS SLIDING-PILL BOTTOM DOCK (Icon-Only on Mobile) */}
      <nav className="floating-dock-wrap" aria-label="Main navigation">
        <div className="floating-dock" ref={dockRef}>
          <div
            className="dock-active-pill"
            aria-hidden="true"
            style={{
              transform: `translateX(${dockPill.left}px)`,
              width: `${dockPill.width}px`,
              opacity: dockPill.ready && dockPill.width > 0 ? 1 : 0,
            }}
          />
          {(
            [
              ['home', 'Home'],
              ['closet', 'Closet'],
              ['explore', 'Explore'],
              ['diary', 'Diary'],
              ['chat', 'Chat'],
              ['friends', 'Friends'],
            ] as const
          ).map(([key, label]) => {
            const isActive = tab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  dockBtnRefs.current[key] = el;
                }}
                type="button"
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                title={label}
                className={`dock-btn ${isActive ? 'active' : ''}`}
                onClick={() => {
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
              >
                <span className="dock-icon">
                  <DockSvgIcon kind={key} active={isActive} />
                </span>
                <span className="dock-label">
                  {key === 'diary' && unreadDiaries > 0 ? `${label} (${unreadDiaries})` : label}
                </span>
                {key === 'diary' && unreadDiaries > 0 && <span className="dock-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
