import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MAP_LIST, WEAPON_CATALOG, type MapId, type WeaponId } from '../game/rules';
import { SECRET_CHARACTER_LABEL_FA } from '../game/cosmetics';
import { APP_CREATOR } from '../game/version';
import { useUiV3 } from '../ui-v3/UiV3Context';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ChristmasEventModal } from '../components/ChristmasEventModal';
import type { ChristmasEventMissionId } from '../game/christmasEvent';

const SecretCharacterPreview3D = lazy(() =>
  import('../components/SecretCharacterPreview3D').then((m) => ({ default: m.SecretCharacterPreview3D }))
);
import {
  consumeSettingsV4InitialTab,
  formatUiV4ShortWeaponName,
  getDailyMissionsView,
  getNextOfflineGameMode,
  getNextUiV4BotDifficulty,
  getNextUiV4GuideStep,
  getNextUiV4MenuBgIndex,
  getOfflineGameModeMeta,
  getUiV4AdminThemeState,
  getUiV4BotDifficultyMeta,
  getUiV4GuideStepMeta,
  getUiV4QuickLoadoutSlotMeta,
  getUiV4SidebarPanelIndex,
  resolveUiV4MenuBackdrops,
  resolveUiV4SidebarSwitchDirection,
  shouldRunUiV4MenuBgTimer,
  startUiV4Guide,
  subscribeUiV4AdminTheme,
  syncBodyChristmasThemeClass,
  toggleUiV4QuickLoadoutSlot,
  toggleUiV4SidebarPanel,
  UI_V4_CHRISTMAS_LIGHTS,
  UI_V4_CHRISTMAS_SNOWFLAKES,
  UI_V4_GUIDE_TOTAL_STEPS,
  UI_V4_MENU_BG_INTERVAL_MS,
  UI_V4_STAGE_LABEL,
  UI_V4_STAGE_NOTICE_FA,
  type DailyMissionId,
  type UiV4GuideStep,
  type UiV4LoadoutSlotIndex,
  type UiV4SidebarPanelId,
  type UiV4SidebarSwitchDirection,
} from './uiV4Store';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import { MapThumbnailV4 } from './MapThumbnailV4';
import { LeftSidebarDrawerV4 } from './LeftSidebarDrawerV4';
import { QuickLoadoutDrawerV4 } from './QuickLoadoutDrawerV4';
import {
  IconBotDifficultyV4,
  IconCheckV4,
  IconChevronLeftV4,
  IconCloseV4,
  IconFullscreenV4,
  IconGearV4,
  IconGiftV4,
  IconHelpV4,
  IconNewsV4,
  IconOfflineModeV4,
  IconOgV4,
  IconOnlineSquadV4,
  IconPlayV4,
  IconSkinV4,
  IconSoundV4,
  IconSpinWheelV4,
  IconStatsV4,
  IconTargetV4,
  IconXmasHollyV4,
  IconXmasSantaHatV4,
  IconXmasSnowCapV4,
} from './icons';

type PanelView = 'maps' | 'missions';

const MainMenuV4Content: React.FC = React.memo(() => {
  const { state, dispatch, showToast } = useUiV3();
  const adminThemeState = useSyncExternalStore(
    subscribeUiV4AdminTheme,
    getUiV4AdminThemeState
  );
  const isChristmasTheme = adminThemeState.unlocked && adminThemeState.theme === 'christmas';
  const isChristmasMenuActive = isChristmasTheme && state.screenState === 'title';

  useEffect(() => {
    syncBodyChristmasThemeClass(adminThemeState);
  }, [adminThemeState]);

  const [panelView, setPanelView] = useState<PanelView>('maps');
  const [tabSwitchSeq, setTabSwitchSeq] = useState(0);
  const [showChristmasEventModal, setShowChristmasEventModal] = useState(false);

  useEffect(() => {
    if (!isChristmasMenuActive) {
      setShowChristmasEventModal(false);
    }
  }, [isChristmasMenuActive]);
  const [sidebarState, setSidebarState] = useState<{
    active: UiV4SidebarPanelId | null;
    rendered: UiV4SidebarPanelId | null;
    lastIndex: number;
    switchDirection: UiV4SidebarSwitchDirection;
    switchSeq: number;
  }>({
    active: null,
    rendered: null,
    lastIndex: 0,
    switchDirection: 'none',
    switchSeq: 0,
  });
  const activeSidebarPanel = sidebarState.active;
  const renderedSidebarPanel = sidebarState.rendered;

  const [quickLoadoutState, setQuickLoadoutState] = useState<{
    activeSlot: UiV4LoadoutSlotIndex | null;
    renderedSlot: UiV4LoadoutSlotIndex;
  }>({
    activeSlot: null,
    renderedSlot: 0,
  });
  const activeLoadoutSlot = quickLoadoutState.activeSlot;
  const isQuickLoadoutOpen = activeLoadoutSlot !== null;

  const menuBackdrops = useMemo(
    () =>
      resolveUiV4MenuBackdrops({
        isPlayingHudOnly: state.screenState !== 'title',
        gfxPreset: state.gfxState.preset,
        batterySaver: state.batterySaver,
        viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      }),
    [state.screenState, state.gfxState.preset, state.batterySaver]
  );

  const [activeBgIndex, setActiveBgIndex] = useState(0);
  const [secondaryBgReady, setSecondaryBgReady] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.hidden
  );

  // Pause background timer when browser tab is hidden (saves mobile battery & prevents queued jumps)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setIsDocumentHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Preload secondary background lazily after first paint so the 20s crossfade has zero stutter or flash
  useEffect(() => {
    const secondBg = menuBackdrops[1];
    if (!secondBg || state.screenState !== 'title') {
      setSecondaryBgReady(false);
      return;
    }
    let cancelled = false;
    let img: HTMLImageElement | null = null;
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (!cancelled) setSecondaryBgReady(true);
      };
      img.onerror = () => {
        if (!cancelled) setSecondaryBgReady(false);
      };
      img.src = secondBg.url;
      if (img.complete && img.naturalWidth > 0 && !cancelled) {
        setSecondaryBgReady(true);
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (img) {
        img.onload = null;
        img.onerror = null;
      }
    };
  }, [menuBackdrops, state.screenState]);

  const [guideStep, setGuideStep] = useState<UiV4GuideStep | null>(null);

  // Auto-rotate main menu backdrop every 20s ONLY while on main menu; clearInterval immediately on match start/unmount
  useEffect(() => {
    const canRun = shouldRunUiV4MenuBgTimer({
      screenState: state.screenState,
      isDocumentHidden,
      backdropCount: menuBackdrops.length,
    });
    if (!canRun || !secondaryBgReady) return;

    const timerId = window.setInterval(() => {
      setActiveBgIndex((prev) => getNextUiV4MenuBgIndex(prev, menuBackdrops.length));
    }, UI_V4_MENU_BG_INTERVAL_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [state.screenState, isDocumentHidden, menuBackdrops.length, secondaryBgReady]);

  // Ensure manual guide, secret character showcase & launch shutter close immediately if leaving the main menu
  const [launchingAction, setLaunchingAction] = useState<'START_OFFLINE' | 'OPEN_TRAINING' | null>(null);
  const [showSecretCharShowcase, setShowSecretCharShowcase] = useState(false);
  const launchTimerRef = useRef<number | null>(null);
  const launchResetTimerRef = useRef<number | null>(null);

  const isSecretCharUnlocked =
    state.cosmeticsState.secretCharacterUnlocked === true && !state.isOgMode;
  const isSecretCharEquipped =
    isSecretCharUnlocked && state.cosmeticsState.secretCharacterEquipped === true;

  useEffect(() => {
    if (state.screenState !== 'title') {
      setGuideStep(null);
      setLaunchingAction(null);
      setShowSecretCharShowcase(false);
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
      if (launchResetTimerRef.current !== null) {
        window.clearTimeout(launchResetTimerRef.current);
        launchResetTimerRef.current = null;
      }
    }
  }, [state.screenState]);

  useEffect(
    () => () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
      if (launchResetTimerRef.current !== null) {
        window.clearTimeout(launchResetTimerRef.current);
        launchResetTimerRef.current = null;
      }
    },
    []
  );

  // Smooth GPU-only cross-swap for Selected Map minimap thumbnail & title (~0.25s)
  const prevMapIdRef = useRef<MapId>(state.currentMap);
  const mapSwapTimerRef = useRef<number | null>(null);
  const [exitingMapId, setExitingMapId] = useState<MapId | null>(null);
  const [mapSwapSeq, setMapSwapSeq] = useState(0);

  useEffect(() => {
    if (prevMapIdRef.current !== state.currentMap) {
      setExitingMapId(prevMapIdRef.current);
      setMapSwapSeq((s) => s + 1);
      prevMapIdRef.current = state.currentMap;
      if (mapSwapTimerRef.current !== null) {
        window.clearTimeout(mapSwapTimerRef.current);
      }
      mapSwapTimerRef.current = window.setTimeout(() => {
        setExitingMapId(null);
        mapSwapTimerRef.current = null;
      }, 260);
    }
  }, [state.currentMap]);

  useEffect(
    () => () => {
      if (mapSwapTimerRef.current !== null) {
        window.clearTimeout(mapSwapTimerRef.current);
        mapSwapTimerRef.current = null;
      }
    },
    []
  );

  const isGuideStep1 = guideStep === 1;
  const isGuideStep2 = guideStep === 2;
  const isGuideStep3 = guideStep === 3;
  const activeGuideMeta = useMemo(
    () => (guideStep !== null ? getUiV4GuideStepMeta(guideStep) : null),
    [guideStep]
  );

  const effectiveSidebarPanel: UiV4SidebarPanelId | null =
    activeSidebarPanel ?? (isGuideStep1 ? 'stats' : null);
  const effectiveRenderedSidebarPanel: UiV4SidebarPanelId | null =
    activeSidebarPanel !== null
      ? renderedSidebarPanel
      : isGuideStep1
        ? 'stats'
        : renderedSidebarPanel;
  const effectiveSidebarIndex =
    activeSidebarPanel !== null ? sidebarState.lastIndex : isGuideStep1 ? 0 : sidebarState.lastIndex;

  const effectiveLoadoutSlot: UiV4LoadoutSlotIndex | null =
    activeLoadoutSlot ?? (isGuideStep2 ? 0 : null);
  const effectiveRenderedLoadoutSlot: UiV4LoadoutSlotIndex =
    activeLoadoutSlot !== null
      ? quickLoadoutState.renderedSlot
      : isGuideStep2
        ? 0
        : quickLoadoutState.renderedSlot;
  const isEffectiveLoadoutOpen = effectiveLoadoutSlot !== null;

  const currentMapMeta = useMemo(
    () => MAP_LIST.find((m) => m.id === state.currentMap) ?? MAP_LIST[0],
    [state.currentMap]
  );

  const exitingMapMeta = useMemo(
    () => (exitingMapId ? MAP_LIST.find((m) => m.id === exitingMapId) ?? null : null),
    [exitingMapId]
  );

  const handleTriggerLaunch = useCallback(
    (action: 'START_OFFLINE' | 'OPEN_TRAINING') => {
      if (launchingAction !== null) return;
      setGuideStep(null);
      dispatch({ type: 'FEEDBACK', kind: action === 'START_OFFLINE' ? 'confirm' : 'tap' });
      if (state.reducedMotion) {
        dispatch({ type: action });
        return;
      }
      setLaunchingAction(action);
      launchTimerRef.current = window.setTimeout(() => {
        launchTimerRef.current = null;
        dispatch({ type: action });
        launchResetTimerRef.current = window.setTimeout(
          () => {
            launchResetTimerRef.current = null;
            setLaunchingAction(null);
          },
          action === 'OPEN_TRAINING' ? 80 : 900
        );
      }, 320);
    },
    [dispatch, launchingAction, state.reducedMotion]
  );

  const loadoutWeapons = useMemo(
    () =>
      state.loadout
        .map((id) => WEAPON_CATALOG.find((w) => w.id === id))
        .filter((w): w is (typeof WEAPON_CATALOG)[number] => Boolean(w)),
    [state.loadout]
  );

  const handleSelectMap = (mapId: MapId) => {
    dispatch({ type: 'FEEDBACK', kind: 'tap' });
    dispatch({ type: 'SELECT_MAP', mapId });
  };

  const botDiffMeta = useMemo(
    () => getUiV4BotDifficultyMeta(state.botDifficulty),
    [state.botDifficulty]
  );

  const handleCycleBotDifficulty = useCallback(() => {
    setGuideStep(null);
    const nextDiff = getNextUiV4BotDifficulty(state.botDifficulty);
    dispatch({ type: 'FEEDBACK', kind: 'tap' });
    dispatch({ type: 'SET_BOT_DIFFICULTY', difficulty: nextDiff });
  }, [dispatch, state.botDifficulty]);

  const offlineModeMeta = useMemo(
    () => getOfflineGameModeMeta(state.offlineGameMode),
    [state.offlineGameMode]
  );

  const handleCycleOfflineMode = useCallback(() => {
    setGuideStep(null);
    const nextMode = getNextOfflineGameMode(state.offlineGameMode);
    dispatch({ type: 'FEEDBACK', kind: 'tap' });
    dispatch({ type: 'SET_OFFLINE_GAME_MODE', mode: nextMode });
  }, [dispatch, state.offlineGameMode]);

  const missionsView = useMemo(
    () => getDailyMissionsView(state.dailyMissions),
    [state.dailyMissions]
  );

  const handleClaimMission = useCallback(
    (missionId: DailyMissionId) => {
      dispatch({ type: 'FEEDBACK', kind: 'confirm' });
      dispatch({ type: 'CLAIM_DAILY_MISSION', missionId });
      showToast('+۱ اسپین رایگان دریافت شد!', 'success');
    },
    [dispatch, showToast]
  );

  const handleToggleQuickLoadoutSlot = useCallback(
    (slotIndex: UiV4LoadoutSlotIndex) => {
      setGuideStep(null);
      dispatch({ type: 'FEEDBACK', kind: 'tap' });
      setQuickLoadoutState((prev) => {
        const next = toggleUiV4QuickLoadoutSlot(prev.activeSlot, slotIndex);
        return {
          activeSlot: next,
          renderedSlot: next ?? prev.renderedSlot,
        };
      });
    },
    [dispatch]
  );

  const handleCloseQuickLoadout = useCallback(() => {
    setGuideStep(null);
    dispatch({ type: 'FEEDBACK', kind: 'cancel' });
    setQuickLoadoutState((prev) => (prev.activeSlot === null ? prev : { ...prev, activeSlot: null }));
  }, [dispatch]);

  const handleSelectQuickWeapon = useCallback(
    (slotIndex: UiV4LoadoutSlotIndex, weaponId: WeaponId) => {
      setGuideStep(null);
      dispatch({ type: 'FEEDBACK', kind: 'confirm' });
      dispatch({ type: 'SET_LOADOUT_SLOT', slotIndex, weaponId });
      setQuickLoadoutState((prev) => ({ ...prev, activeSlot: null }));
    },
    [dispatch]
  );

  const handleToggleSidebarPanel = useCallback(
    (panelId: UiV4SidebarPanelId) => {
      setGuideStep(null);
      dispatch({ type: 'FEEDBACK', kind: 'tap' });
      setSidebarState((prev) => {
        const next = toggleUiV4SidebarPanel(prev.active, panelId);
        const dir = resolveUiV4SidebarSwitchDirection(prev.active, next);
        const nextIdx = getUiV4SidebarPanelIndex(next);
        return {
          active: next,
          rendered: next ?? prev.rendered,
          lastIndex: nextIdx >= 0 ? nextIdx : prev.lastIndex,
          switchDirection: dir,
          switchSeq: dir !== 'none' ? prev.switchSeq + 1 : prev.switchSeq,
        };
      });
    },
    [dispatch]
  );

  const handleCloseSidebarPanel = useCallback(() => {
    setGuideStep(null);
    dispatch({ type: 'FEEDBACK', kind: 'cancel' });
    setSidebarState((prev) =>
      prev.active === null ? prev : { ...prev, active: null, switchDirection: 'none' }
    );
  }, [dispatch]);

  const handleGiftRailClick = useCallback(() => {
    if (isChristmasMenuActive) {
      setGuideStep(null);
      setSidebarState((prev) =>
        prev.active === null ? prev : { ...prev, active: null, switchDirection: 'none' }
      );
      setQuickLoadoutState((prev) => (prev.activeSlot === null ? prev : { ...prev, activeSlot: null }));
      dispatch({ type: 'FEEDBACK', kind: 'tap' });
      setShowChristmasEventModal((prev) => !prev);
      return;
    }
    handleToggleSidebarPanel('redeem');
  }, [dispatch, handleToggleSidebarPanel, isChristmasMenuActive]);

  const handleClaimChristmasMission = useCallback(
    (missionId: ChristmasEventMissionId) => {
      dispatch({ type: 'FEEDBACK', kind: 'confirm' });
      dispatch({ type: 'CLAIM_CHRISTMAS_EVENT_MISSION', missionId });
    },
    [dispatch]
  );

  const handleClaimChristmasGrandReward = useCallback(
    (adminPreview?: boolean) => {
      dispatch({ type: 'FEEDBACK', kind: 'confirm' });
      dispatch({ type: 'CLAIM_CHRISTMAS_GRAND_REWARD', adminPreview });
    },
    [dispatch]
  );

  const handleEquipSakuraM249 = useCallback(() => {
    dispatch({ type: 'FEEDBACK', kind: 'confirm' });
    dispatch({ type: 'EQUIP_SAKURA_M249' });
    showToast('اسکین M249 ساکورا کریمسون تجهیز شد!', 'success');
  }, [dispatch, showToast]);

  const handlePlaySakuraAnimeSfx = useCallback(
    (context: 'select' | 'equip' | 'reload') => {
      dispatch({ type: 'PLAY_SAKURA_ANIME_SFX', context });
    },
    [dispatch]
  );

  const handleOpenRedeemFromChristmasModal = useCallback(() => {
    setShowChristmasEventModal(false);
    handleToggleSidebarPanel('redeem');
  }, [handleToggleSidebarPanel]);

  const handleToggleQuickSound = useCallback(() => {
    setGuideStep(null);
    const nextEnabled = !state.soundEnabled;
    dispatch({ type: 'FEEDBACK', kind: 'toggle' });
    dispatch({ type: 'SET_SOUND_ENABLED', enabled: nextEnabled });
    showToast(nextEnabled ? 'صدا وصل شد' : 'صدا قطع شد', 'info');
  }, [dispatch, showToast, state.soundEnabled]);

  const handleToggleGuide = useCallback(() => {
    dispatch({ type: 'FEEDBACK', kind: 'tap' });
    setGuideStep((prev) => {
      if (prev !== null) return null;
      setSidebarState((s) =>
        s.active === null ? s : { ...s, active: null, switchDirection: 'none' }
      );
      setQuickLoadoutState((q) => (q.activeSlot === null ? q : { ...q, activeSlot: null }));
      return startUiV4Guide();
    });
  }, [dispatch]);

  const handleNextGuideStep = useCallback(() => {
    setGuideStep((prev) => {
      const next = getNextUiV4GuideStep(prev);
      dispatch({ type: 'FEEDBACK', kind: next === null ? 'confirm' : 'tap' });
      return next;
    });
  }, [dispatch]);

  const handleCloseGuide = useCallback(() => {
    dispatch({ type: 'FEEDBACK', kind: 'cancel' });
    setGuideStep(null);
  }, [dispatch]);

  useEffect(() => {
    if (!activeSidebarPanel && activeLoadoutSlot === null && guideStep === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (guideStep !== null) {
          setGuideStep(null);
          return;
        }
        if (activeLoadoutSlot !== null) {
          setQuickLoadoutState((prev) => (prev.activeSlot === null ? prev : { ...prev, activeSlot: null }));
          return;
        }
        setSidebarState((prev) =>
          prev.active === null ? prev : { ...prev, active: null, switchDirection: 'none' }
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSidebarPanel, activeLoadoutSlot, guideStep]);

  const spinCount = state.cosmeticsState.spins;

  const layerA = menuBackdrops[0] ?? null;
  const layerB = menuBackdrops[1] ?? null;
  const activeBgId = menuBackdrops[activeBgIndex]?.id ?? 'desert';

  return (
    <div
      id="uiv4-main-menu"
      className={`uiv4-screen uiv4-main-menu${isDocumentHidden ? ' is-tab-hidden' : ''}${guideStep !== null ? ' is-tour-open' : ''}${launchingAction !== null ? ' is-launching' : ''}`}
      data-testid="uiv4-main-menu"
      data-screen-state={state.screenState}
      data-guide-step={guideStep ?? 0}
      data-launching={launchingAction ?? 'none'}
      data-xmas-music-active={isChristmasMenuActive && state.soundEnabled && !isDocumentHidden ? '1' : '0'}
      dir="rtl"
    >
      {/* Dual-layer GPU-only (opacity 1.5s + Ken Burns translate3d pan + scale 1.07) rotating menu backdrop — stops and hides completely during matches */}
      <div
        className="uiv4-bg-stage"
        data-testid="uiv4-bg-stage"
        data-active-bg={activeBgId}
        data-bg-index={activeBgIndex}
        data-bg-paused={state.screenState !== 'title' || isDocumentHidden ? '1' : '0'}
        aria-hidden="true"
      >
        <div
          className={`uiv4-bg-layer${activeBgIndex === 0 ? ' is-active' : ''}`}
          data-testid="uiv4-bg-layer-a"
          data-bg-id={layerA?.id ?? 'desert'}
          style={layerA ? { backgroundImage: `url("${layerA.url}")` } : undefined}
        />
        <div
          className={`uiv4-bg-layer${activeBgIndex === 1 ? ' is-active' : ''}`}
          data-testid="uiv4-bg-layer-b"
          data-bg-id={layerB?.id ?? 'persian-tile'}
          style={layerB && secondaryBgReady ? { backgroundImage: `url("${layerB.url}")` } : undefined}
        />
        <div className="uiv4-bg-scrim" />
      </div>
      {/* Lightweight 60fps CSS-only snowfall (16 flakes, GPU translate3d only, ONLY on Main Menu during admin Christmas preview) */}
      {isChristmasMenuActive && (
        <div
          className="uiv4-xmas-snow-layer"
          data-testid="uiv4-xmas-snow-layer"
          aria-hidden="true"
        >
          {UI_V4_CHRISTMAS_SNOWFLAKES.map((flake) => (
            <span
              key={flake.id}
              className={`uiv4-xmas-flake is-${flake.kind} is-${flake.sizeTier}`}
              style={
                {
                  left: `${flake.leftPct}%`,
                  opacity: flake.opacity,
                  ...(flake.kind === 'orb'
                    ? { width: `${flake.sizePx}px`, height: `${flake.sizePx}px` }
                    : { fontSize: `${flake.sizePx}px` }),
                  '--xmas-sway-a': `${flake.swayAPx}px`,
                  '--xmas-sway-b': `${flake.swayBPx}px`,
                  '--xmas-sway-c': `${flake.swayCPx}px`,
                  '--xmas-drift': `${flake.driftPx}px`,
                  animationDuration: `${flake.durationSec}s`,
                  animationDelay: `${flake.delaySec}s`,
                } as React.CSSProperties & Record<string, string | number>
              }
            >
              {flake.kind === 'crystal' ? '❄' : null}
            </span>
          ))}
        </div>
      )}
      {/* Slim <= 44px decluttered header: ONLY Title + Alpha 1 + Version + Top Actions */}
      <header className="uiv4-header" data-testid="uiv4-main-header">
        <div className="uiv4-header-brand">
          <h1 className="uiv4-brand-title" dir="ltr">
            BODYCAM VANGUARD
            {isChristmasMenuActive && (
              <span
                className="uiv4-xmas-brand-flake"
                data-testid="uiv4-xmas-brand-flake"
                aria-hidden="true"
              >
                ❄
              </span>
            )}
          </h1>
          <span
            className="uiv4-alpha-corner"
            data-testid="uiv4-menu-alpha-badge"
            title={UI_V4_STAGE_NOTICE_FA}
          >
            <bdi dir="ltr">{UI_V4_STAGE_LABEL}</bdi>
          </span>
          <span className="uiv4-header-version" data-testid="uiv4-status-line">
            <bdi dir="ltr">{state.appVersion}</bdi>
          </span>
        </div>

        <div className="uiv4-header-actions">
          <button
            type="button"
            className={`uiv4-btn uiv4-btn-help${guideStep !== null ? ' is-active' : ''}`}
            data-testid="uiv4-btn-help"
            aria-label="راهنمای بخش‌های منو"
            aria-expanded={guideStep !== null}
            title="راهنمای قدم‌به‌قدم منوی اصلی"
            onClick={handleToggleGuide}
          >
            <IconHelpV4 size={14} className="uiv4-help-icon" />
            <span>راهنما</span>
          </button>
          {state.ogEnabled && (
            <button
              type="button"
              className="uiv4-btn uiv4-btn-og"
              data-testid="btn-open-og-event"
              aria-label="ایونت OG کلاسیک"
              title="دورهٔ ایونت قدیمی (OG) تا چند روز دیگه تموم میشه"
              onClick={() => {
                setGuideStep(null);
                dispatch({ type: 'FEEDBACK', kind: 'tap' });
                dispatch({ type: 'OPEN_OG_INTRO' });
              }}
            >
              {isChristmasMenuActive && (
                <span
                  className="uiv4-xmas-santa-hat uiv4-xmas-decor"
                  data-testid="uiv4-xmas-santa-hat"
                  aria-hidden="true"
                >
                  <IconXmasSantaHatV4 size={21} />
                </span>
              )}
              <IconOgV4 size={14} className="uiv4-og-icon" />
              <bdi dir="ltr">OG</bdi>
            </button>
          )}
          <button
            type="button"
            className="uiv4-icon-btn uiv4-btn-fullscreen"
            data-testid="uiv4-btn-fullscreen"
            aria-label={state.isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
            title={state.isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
            onClick={() => {
              setGuideStep(null);
              dispatch({ type: 'FEEDBACK', kind: 'tap' });
              dispatch({ type: 'TOGGLE_FULLSCREEN' });
            }}
          >
            <IconFullscreenV4 size={16} active={state.isFullscreen} className="uiv4-fullscreen-icon" />
          </button>
        </div>

        {/* Festive horizontal fairy lights draped along the bottom edge of the Top Bar */}
        {isChristmasMenuActive && (
          <div
            className="uiv4-xmas-lights-bar uiv4-xmas-decor"
            data-testid="uiv4-xmas-lights-bar"
            aria-hidden="true"
          >
            <svg
              className="uiv4-xmas-lights-wire"
              viewBox="0 0 800 18"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M0 1 Q100 15 200 2 Q300 15 400 2 Q500 15 600 2 Q700 15 800 1"
                stroke="#334155"
                strokeWidth="1.5"
              />
            </svg>
            {UI_V4_CHRISTMAS_LIGHTS.map((bulb) => (
              <span
                key={bulb.id}
                className={`uiv4-xmas-bulb is-${bulb.color}`}
                style={
                  {
                    left: `${bulb.leftPct}%`,
                    top: `${bulb.dropPx}px`,
                    animationDelay: `${bulb.delaySec}s`,
                    animationDuration: `${bulb.durationSec}s`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}
      </header>

      {/* Main Content (>= 82% viewport height, clean 2-column landscape grid) */}
      <main className={`uiv4-menu-body${guideStep !== null ? ' is-tour-active' : ''}`}>
        {/* Column 1 (Right in RTL): Upper Action Stage + GPU Quick Loadout Drawer + Anchored 3-Slot Weapon Bar */}
        <section
          className={`uiv4-menu-actions${isGuideStep2 || isGuideStep3 ? ' is-tour-target' : ''}`}
          aria-label="حالت‌های بازی"
        >
          <div className="uiv4-actions-shell">
            <div className="uiv4-actions-upper-stage">
              <div
                className={`uiv4-actions-primary-stack${isEffectiveLoadoutOpen ? ' is-dimmed-out' : ''}`}
                data-testid="uiv4-actions-primary-stack"
                aria-hidden={isEffectiveLoadoutOpen}
                inert={isQuickLoadoutOpen}
              >
                {/* Compact Selected Map tag/card + Quick Bot Difficulty cycle directly above Start Offline */}
                <div
                  className={`uiv4-selected-map-card${isGuideStep3 ? ' is-hint-spotlight' : ''}`}
                  data-testid="uiv4-selected-map-card"
                >
                  <button
                    type="button"
                    data-testid="uiv4-selected-map-trigger"
                    className="uiv4-selected-map-trigger"
                    aria-label={`انتخاب شما: ${currentMapMeta.nameFa} — باز کردن انتخاب نقشه`}
                    onClick={() => {
                      setGuideStep(null);
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      setSidebarState((prev) =>
                        prev.active === null ? prev : { ...prev, active: null, switchDirection: 'none' }
                      );
                      setPanelView('maps');
                    }}
                  >
                    <span className="uiv4-selected-map-stage" data-map-swap-seq={mapSwapSeq}>
                      {exitingMapMeta && (
                        <span
                          key={`out-${exitingMapMeta.id}-${mapSwapSeq}`}
                          className="uiv4-selected-map-slot is-leaving"
                          aria-hidden="true"
                        >
                          <MapThumbnailV4
                            mapId={exitingMapMeta.id}
                            className="uiv4-selected-map-thumb"
                          />
                          <span className="uiv4-selected-map-text">
                            <span className="uiv4-selected-map-kicker">انتخاب شما</span>
                            <span className="uiv4-selected-map-title">{exitingMapMeta.nameFa}</span>
                          </span>
                        </span>
                      )}
                      <span
                        key={`in-${currentMapMeta.id}-${mapSwapSeq}`}
                        className={`uiv4-selected-map-slot${mapSwapSeq > 0 ? ' is-entering' : ''}`}
                        data-testid="uiv4-selected-map-active-slot"
                      >
                        <MapThumbnailV4
                          mapId={currentMapMeta.id}
                          className="uiv4-selected-map-thumb"
                        />
                        <span className="uiv4-selected-map-text">
                          <span className="uiv4-selected-map-kicker">انتخاب شما</span>
                          <span className="uiv4-selected-map-title">{currentMapMeta.nameFa}</span>
                        </span>
                      </span>
                    </span>
                  </button>

                  <div className={`uiv4-quick-toggles${isGuideStep3 ? ' is-hint-spotlight' : ''}`}>
                    <button
                      type="button"
                      data-testid="uiv4-quick-offline-mode"
                      data-offline-mode={state.offlineGameMode}
                      className={`uiv4-offmode-chip is-tone-${offlineModeMeta.tone}`}
                      aria-label={`تغییر حالت بازی آفلاین (فعلی: ${offlineModeMeta.labelFa})`}
                      title={offlineModeMeta.descFa}
                      onClick={handleCycleOfflineMode}
                    >
                      <IconOfflineModeV4
                        key={`mode-${state.offlineGameMode}`}
                        mode={state.offlineGameMode}
                        size={14}
                        className="uiv4-offmode-icon uiv4-chip-icon-pop"
                      />
                      <span className="uiv4-offmode-label">{offlineModeMeta.shortFa}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="uiv4-quick-bot-difficulty"
                      data-bot-difficulty={state.botDifficulty}
                      className={`uiv4-botdiff-chip is-tone-${botDiffMeta.tone}`}
                      aria-label={`تغییر درجه سختی بات‌ها (فعلی: ${botDiffMeta.labelFa})`}
                      title="تغییر سریع سختی بات‌ها در حالت آفلاین"
                      onClick={handleCycleBotDifficulty}
                    >
                      <IconBotDifficultyV4
                        key={`diff-${state.botDifficulty}`}
                        difficulty={state.botDifficulty}
                        size={14}
                        className="uiv4-botdiff-bars uiv4-chip-icon-pop"
                      />
                      <span className="uiv4-botdiff-label">بات: {botDiffMeta.labelFa}</span>
                    </button>

                    {isSecretCharUnlocked && (
                      <button
                        type="button"
                        data-testid="uiv4-btn-secret-character"
                        className={`uiv4-offmode-chip${isSecretCharEquipped ? ' is-tone-sniper' : ' is-tone-normal'}`}
                        aria-label={`${SECRET_CHARACTER_LABEL_FA} (${isSecretCharEquipped ? 'فعال' : 'غیرفعال'})`}
                        title="پیش‌نمایش و انتخاب کاراکتر مخفی (فقط منو و آفلاین/تمرین)"
                        onClick={() => {
                          setGuideStep(null);
                          dispatch({ type: 'FEEDBACK', kind: 'tap' });
                          setShowSecretCharShowcase(true);
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '999px',
                            background: isSecretCharEquipped ? '#2dd4bf' : '#94a3b8',
                            display: 'inline-block',
                          }}
                        />
                        <span className="uiv4-offmode-label">{SECRET_CHARACTER_LABEL_FA}</span>
                      </button>
                    )}
                  </div>
                </div>

                <button
                  id="btn-start"
                  type="button"
                  data-start="true"
                  data-testid="btn-start-offline"
                  className="uiv4-btn uiv4-btn-start-tactical uiv4-btn-start"
                  onClick={() => handleTriggerLaunch('START_OFFLINE')}
                >
                  <span className="uiv4-start-sheen" aria-hidden="true">
                    <span className="uiv4-start-sheen-bar" />
                  </span>
                  {isChristmasMenuActive && (
                    <span
                      className="uiv4-xmas-btn-snowcap uiv4-xmas-decor"
                      data-testid="uiv4-xmas-start-snowcap"
                      aria-hidden="true"
                    >
                      <IconXmasSnowCapV4 variant="button" />
                    </span>
                  )}
                  <IconPlayV4 size={18} className="uiv4-btn-icon uiv4-icon-start-play" />
                  <span>شروع آفلاین</span>
                </button>

                <div className="uiv4-action-grid">
                  <button
                    type="button"
                    data-testid="btn-open-online"
                    className="uiv4-btn uiv4-btn-surface uiv4-btn-online"
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      dispatch({ type: 'OPEN_ONLINE' });
                    }}
                  >
                    <IconOnlineSquadV4
                      size={isChristmasMenuActive ? 20 : 18}
                      className="uiv4-btn-icon uiv4-icon-online"
                      christmas={isChristmasMenuActive}
                    />
                    <span>آنلاین</span>
                  </button>

                  <button
                    type="button"
                    data-testid="btn-open-training"
                    className="uiv4-btn uiv4-btn-surface uiv4-btn-training"
                    onClick={() => handleTriggerLaunch('OPEN_TRAINING')}
                  >
                    <IconTargetV4 size={18} className="uiv4-btn-icon uiv4-icon-training" />
                    <span>تمرین</span>
                  </button>

                  <button
                    type="button"
                    data-testid="btn-open-spin"
                    className="uiv4-btn uiv4-btn-surface uiv4-btn-spin"
                    aria-label={spinCount > 0 ? `اسپین (${spinCount} چرخش موجود)` : 'اسپین'}
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      dispatch({ type: 'OPEN_SPIN' });
                    }}
                  >
                    <IconSpinWheelV4 size={18} className="uiv4-btn-icon uiv4-icon-spin-wheel" />
                    <span>اسپین</span>
                    {spinCount > 0 && (
                      <span
                        className="uiv4-spin-badge"
                        data-testid="uiv4-spin-notif-dot"
                        aria-hidden="true"
                      >
                        <bdi dir="ltr">{spinCount > 99 ? '99+' : spinCount}</bdi>
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="btn-open-skins"
                    className="uiv4-btn uiv4-btn-surface uiv4-btn-skins"
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      dispatch({ type: 'OPEN_SKINS' });
                    }}
                  >
                    <IconSkinV4 size={18} className="uiv4-btn-icon uiv4-icon-skins" />
                    <span>اسکین‌ها</span>
                  </button>
                </div>

                {/* Settings Row docked seamlessly above the 3 weapon chips when Quick Loadout Drawer is closed */}
                <button
                  type="button"
                  data-testid="uiv4-btn-settings"
                  className="uiv4-card-settings-row uiv4-card-settings-docked"
                  onClick={() => {
                    dispatch({ type: 'FEEDBACK', kind: 'tap' });
                    consumeSettingsV4InitialTab();
                    dispatch({ type: 'OPEN_SETTINGS' });
                  }}
                >
                  <span className="uiv4-card-settings-leading">
                    <IconGearV4 size={17} className="uiv4-btn-icon uiv4-settings-gear-icon" />
                    <span>تنظیمات</span>
                  </span>
                  <span className="uiv4-card-settings-trailing" aria-hidden="true">
                    <span className="uiv4-card-settings-hint">گرافیک و کنترل</span>
                    <span className="uiv4-card-chevron-badge">
                      <IconChevronLeftV4 size={13} className="uiv4-row-chevron" />
                    </span>
                  </span>
                </button>
              </div>

              <QuickLoadoutDrawerV4
                slotIndex={effectiveRenderedLoadoutSlot}
                isOpen={isEffectiveLoadoutOpen}
                loadout={state.loadout}
                renderWeaponIconSvg={state.renderWeaponIconSvg}
                onSelectWeapon={handleSelectQuickWeapon}
                onClose={handleCloseQuickLoadout}
              />

            </div>

            {/* Anchored Bottom 3-Slot Weapon Strip */}
            <div
              className={`uiv4-loadout-dock${isEffectiveLoadoutOpen ? ' is-drawer-open' : ''}${isGuideStep2 ? ' is-hint-spotlight' : ''}`}
              data-testid="uiv4-settings-loadout-card"
            >
              <div
                className="uiv4-loadout-chips-row"
                data-testid="uiv4-loadout-strip"
                role="group"
                aria-label="سلاح‌های انتخاب‌شده"
              >
                {loadoutWeapons.slice(0, 3).map((w, idx) => {
                  const slotIndex = idx as UiV4LoadoutSlotIndex;
                  const isSlotActive = effectiveLoadoutSlot === slotIndex;
                  const slotMeta = getUiV4QuickLoadoutSlotMeta(slotIndex);
                  return (
                    <button
                      key={`${slotIndex}-${w.id}`}
                      type="button"
                      data-testid={`uiv4-loadout-chip-${w.id}`}
                      data-slot-index={slotIndex}
                      data-slot-active={isSlotActive ? '1' : '0'}
                      aria-expanded={isSlotActive}
                      className={`uiv4-loadout-chip${isSlotActive ? ' is-slot-active' : ''}`}
                      title={`${slotMeta.badgeFa} (${slotMeta.titleFa}): ${w.nameEn}`}
                      aria-label={`انتخاب سریع ${slotMeta.badgeFa} (${w.nameEn})`}
                      onClick={() => handleToggleQuickLoadoutSlot(slotIndex)}
                    >
                      <span className="uiv4-loadout-chip-icon" aria-hidden="true">
                        {state.renderWeaponIconSvg(w.id)}
                      </span>
                      <span className="uiv4-loadout-chip-name">
                        <bdi dir="ltr">{formatUiV4ShortWeaponName(w.id, w.nameEn)}</bdi>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <PWAInstallButton />
        </section>

        {/* Column 2: GPU-Accelerated Stage hosting Map/Missions Selector + Sliding Sidebar Drawer */}
        <div
          className={`uiv4-selector-stage${isGuideStep1 ? ' is-tour-target' : ''}`}
          data-testid="uiv4-selector-stage"
        >
          <section
            className={`uiv4-menu-selector ${effectiveSidebarPanel ? 'is-slid-away' : ''}`}
            aria-label="انتخاب نقشه و ماموریت‌ها"
            aria-hidden={Boolean(effectiveSidebarPanel)}
            inert={Boolean(activeSidebarPanel)}
          >
            {isChristmasMenuActive && (
              <>
                <span
                  className="uiv4-xmas-panel-snowcap is-right uiv4-xmas-decor"
                  data-testid="uiv4-xmas-panel-snowcap"
                  aria-hidden="true"
                >
                  <IconXmasSnowCapV4 variant="corner" />
                </span>
                <span
                  className="uiv4-xmas-panel-snowcap is-left uiv4-xmas-decor"
                  aria-hidden="true"
                >
                  <IconXmasSnowCapV4 variant="corner" />
                </span>
              </>
            )}
          <div className="uiv4-seg-tabs" role="tablist" aria-label="نقشه یا ماموریت‌ها">
            <button
              type="button"
              role="tab"
              aria-selected={panelView === 'maps'}
              data-testid="uiv4-tab-maps"
              className={`uiv4-seg-tab ${panelView === 'maps' ? 'is-active' : ''}`}
              onClick={() => {
                dispatch({ type: 'FEEDBACK', kind: 'tap' });
                if (panelView !== 'maps') {
                  setPanelView('maps');
                  setTabSwitchSeq((s) => s + 1);
                }
              }}
            >
              انتخاب نقشه (<bdi dir="ltr">{MAP_LIST.length}</bdi>)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelView === 'missions'}
              data-testid="uiv4-tab-missions"
              className={`uiv4-seg-tab ${panelView === 'missions' ? 'is-active' : ''}`}
              onClick={() => {
                dispatch({ type: 'FEEDBACK', kind: 'tap' });
                if (panelView !== 'missions') {
                  setPanelView('missions');
                  setTabSwitchSeq((s) => s + 1);
                }
              }}
            >
              <span>ماموریت‌ها</span>
              {missionsView.claimableCount > 0 && (
                <span className="uiv4-tab-badge" data-testid="uiv4-missions-claimable-badge">
                  <bdi dir="ltr">{missionsView.claimableCount}</bdi>
                </span>
              )}
            </button>
          </div>

          {panelView === 'maps' ? (
            <div
              key={`maps-${tabSwitchSeq}`}
              className="uiv4-map-list"
              role="radiogroup"
              aria-label="فهرست نقشه‌ها"
              data-testid="uiv4-map-list"
            >
              {MAP_LIST.map((map, mapIdx) => {
                const selected = state.currentMap === map.id;
                return (
                  <button
                    key={map.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`uiv4-map-item-${map.id}`}
                    style={{ '--uiv4-stagger-i': mapIdx } as React.CSSProperties}
                    className={`uiv4-map-row uiv4-stagger-item ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectMap(map.id)}
                  >
                    <div className="uiv4-map-row-leading">
                      <MapThumbnailV4 mapId={map.id} />
                      <div className="uiv4-map-row-main">
                        <span className="uiv4-map-name">{map.nameFa}</span>
                        <span className="uiv4-map-en">
                          <bdi dir="ltr">{map.nameEn}</bdi>
                        </span>
                      </div>
                    </div>
                    <span className="uiv4-map-check" aria-hidden="true">
                      {selected ? <IconCheckV4 size={16} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              key={`missions-${tabSwitchSeq}`}
              className="uiv4-missions-list"
              data-testid="uiv4-missions-list"
            >
              {missionsView.items.map((mission, missionIdx) => (
                <div
                  key={mission.id}
                  data-testid={`uiv4-mission-card-${mission.id}`}
                  style={{ '--uiv4-stagger-i': missionIdx } as React.CSSProperties}
                  className={`uiv4-mission-card uiv4-stagger-item${mission.canClaim ? ' is-ready' : ''}${mission.claimed ? ' is-claimed' : ''}`}
                >
                  <div className="uiv4-mission-top">
                    <span className="uiv4-mission-title">{mission.titleFa}</span>
                    <span className="uiv4-mission-count" data-testid={`uiv4-mission-count-${mission.id}`}>
                      <bdi dir="ltr">
                        {mission.current}/{mission.target}
                      </bdi>
                    </span>
                  </div>

                  <div
                    className="uiv4-mission-progress-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={mission.target}
                    aria-valuenow={mission.current}
                    aria-label={mission.titleFa}
                  >
                    <span
                      className="uiv4-mission-progress-fill"
                      style={{ transform: `scaleX(${mission.pct / 100})` }}
                    />
                  </div>

                  <div className="uiv4-mission-footer">
                    <span className="uiv4-mission-reward-note">
                      پاداش: <bdi dir="ltr">+{mission.rewardSpins}</bdi> اسپین رایگان
                    </span>

                    {mission.claimed ? (
                      <span
                        className="uiv4-mission-done"
                        data-testid={`uiv4-mission-claimed-${mission.id}`}
                      >
                        <IconCheckV4 size={14} />
                        <span>دریافت شد</span>
                      </span>
                    ) : mission.canClaim ? (
                      <button
                        type="button"
                        data-testid={`uiv4-mission-claim-${mission.id}`}
                        className="uiv4-mission-claim-btn"
                        onClick={() => handleClaimMission(mission.id)}
                      >
                        دریافت جایزه
                      </button>
                    ) : (
                      <span className="uiv4-mission-pending">در حال انجام</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          </section>

          <LeftSidebarDrawerV4
            panelId={effectiveRenderedSidebarPanel}
            isOpen={effectiveSidebarPanel !== null}
            switchDirection={sidebarState.switchDirection}
            switchSeq={sidebarState.switchSeq}
            currentMapNameFa={currentMapMeta.nameFa}
            onClose={handleCloseSidebarPanel}
          />
        </div>
      </main>

      {/* Backdrop & Step-by-Step Interactive Guide Card (GPU transform + opacity only) */}
      <div
        className={`uiv4-tour-backdrop${guideStep !== null ? ' is-open' : ''}`}
        data-testid="uiv4-tour-backdrop"
        aria-hidden={guideStep === null}
        onClick={handleCloseGuide}
      />

      {activeGuideMeta && (
        <div
          className={`uiv4-tour-card-anchor is-step-${activeGuideMeta.step}`}
          aria-live="polite"
        >
          <div
            key={`tour-step-${activeGuideMeta.step}`}
            className="uiv4-tour-card"
            data-testid="uiv4-tour-card"
            data-step={activeGuideMeta.step}
            role="dialog"
            aria-label={activeGuideMeta.titleFa}
          >
            <div className="uiv4-tour-card-top">
              <span className="uiv4-tour-step-badge">
                <span className="uiv4-smart-hint-dot" aria-hidden="true" />
                <span>{activeGuideMeta.badgeFa}</span>
              </span>
              <span className="uiv4-tour-step-dots" aria-hidden="true">
                {Array.from({ length: UI_V4_GUIDE_TOTAL_STEPS }, (_, idx) => (
                  <span
                    key={idx}
                    className={`uiv4-tour-step-dot${idx + 1 === activeGuideMeta.step ? ' is-active' : ''}`}
                  />
                ))}
              </span>
            </div>

            <h3 className="uiv4-tour-title">{activeGuideMeta.titleFa}</h3>
            <p className="uiv4-tour-body">{activeGuideMeta.bodyFa}</p>

            <div className="uiv4-tour-actions">
              <button
                type="button"
                className="uiv4-tour-btn-next"
                data-testid="uiv4-tour-next"
                onClick={handleNextGuideStep}
              >
                <span>{activeGuideMeta.nextLabelFa}</span>
                {activeGuideMeta.step < UI_V4_GUIDE_TOTAL_STEPS && (
                  <IconChevronLeftV4 size={14} />
                )}
              </button>
              <button
                type="button"
                className="uiv4-tour-btn-close"
                data-testid="uiv4-tour-close"
                onClick={handleCloseGuide}
              >
                <IconCloseV4 size={13} />
                <span>بستن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Left Vertical Utility Rail (4 minimal icons, flush left edge + GPU sliding active indicator) */}
      <aside
        className={`uiv4-left-rail${isGuideStep1 ? ' is-hint-spotlight' : ''}${guideStep !== null && !isGuideStep1 ? ' is-tour-dimmed' : ''}`}
        data-testid="uiv4-left-sidebar"
        aria-label="نوار دسترسی سریع"
      >
        {isChristmasMenuActive && (
          <span
            className="uiv4-xmas-rail-crest uiv4-xmas-decor"
            data-testid="uiv4-xmas-rail-flake"
            aria-hidden="true"
          >
            <span className="uiv4-xmas-rail-flake">❄</span>
          </span>
        )}
        <div
          className="uiv4-rail-items"
          style={
            {
              '--uiv4-rail-idx': effectiveSidebarIndex,
            } as React.CSSProperties
          }
        >
          <span className="uiv4-rail-hint-ring" aria-hidden="true" />
          <span
            className={`uiv4-rail-indicator${effectiveSidebarPanel !== null ? ' is-visible' : ''}`}
            data-testid="uiv4-rail-indicator"
            data-active-index={effectiveSidebarPanel !== null ? effectiveSidebarIndex : -1}
            aria-hidden="true"
          />

          <button
            type="button"
            data-testid="uiv4-rail-stats"
            className={`uiv4-rail-btn ${effectiveSidebarPanel === 'stats' ? 'is-active' : ''}`}
            aria-label="پروفایل و آمار بازیکن"
            aria-pressed={effectiveSidebarPanel === 'stats'}
            title="پروفایل و آمار بازیکن"
            onClick={() => handleToggleSidebarPanel('stats')}
          >
            <IconStatsV4 size={18} />
          </button>

          <button
            type="button"
            data-testid="uiv4-rail-redeem"
            className={`uiv4-rail-btn ${
              isChristmasMenuActive
                ? showChristmasEventModal
                  ? 'is-active'
                  : ''
                : effectiveSidebarPanel === 'redeem'
                  ? 'is-active'
                  : ''
            }`}
            aria-label={isChristmasMenuActive ? 'رویداد و جوایز کریسمس' : 'کد هدیه'}
            aria-pressed={isChristmasMenuActive ? showChristmasEventModal : effectiveSidebarPanel === 'redeem'}
            title={isChristmasMenuActive ? 'رویداد و جوایز کریسمس' : 'کد هدیه'}
            onClick={handleGiftRailClick}
          >
            <IconGiftV4 size={18} christmas={isChristmasMenuActive} />
          </button>

          <button
            type="button"
            data-testid="uiv4-rail-news"
            className={`uiv4-rail-btn ${effectiveSidebarPanel === 'news' ? 'is-active' : ''}`}
            aria-label="تغییرات نسخه و اخبار"
            aria-pressed={effectiveSidebarPanel === 'news'}
            title="تغییرات نسخه و اخبار"
            onClick={() => handleToggleSidebarPanel('news')}
          >
            <IconNewsV4 size={18} />
          </button>

          <button
            type="button"
            data-testid="uiv4-rail-mute"
            className={`uiv4-rail-btn ${!state.soundEnabled ? 'is-muted' : ''}`}
            aria-label={state.soundEnabled ? 'قطع سریع صدا' : 'وصل سریع صدا'}
            aria-pressed={!state.soundEnabled}
            title={state.soundEnabled ? 'قطع سریع صدا' : 'وصل سریع صدا'}
            onClick={handleToggleQuickSound}
          >
            <IconSoundV4 size={18} muted={!state.soundEnabled} />
          </button>
        </div>
      </aside>

      {/* Subtle bottom-left creator credit */}
      <footer className="uiv4-menu-footer" data-testid="uiv4-creator-credit">
        {isChristmasMenuActive && (
          <span
            className="uiv4-xmas-holly uiv4-xmas-decor"
            data-testid="uiv4-xmas-holly"
            aria-hidden="true"
          >
            <IconXmasHollyV4 size={24} />
          </span>
        )}
        <span className="uiv4-creator-text">
          سازنده: <bdi dir="ltr">{APP_CREATOR}</bdi>
        </span>
      </footer>

      {/* Hidden Christmas Event & Rewards Modal (strictly active ONLY when theme-christmas is enabled) */}
      {isChristmasMenuActive && showChristmasEventModal && (
        <ChristmasEventModal
          eventState={state.christmasEvent}
          ownedIds={state.cosmeticsState.ownedIds}
          equippedM249Skin={state.cosmeticsState.equipped.m249_skin}
          onClaimMission={handleClaimChristmasMission}
          onClaimGrandReward={handleClaimChristmasGrandReward}
          onEquipSakuraM249={handleEquipSakuraM249}
          onPlayAnimeSfx={handlePlaySakuraAnimeSfx}
          onOpenRedeemDrawer={handleOpenRedeemFromChristmasModal}
          onClose={() => setShowChristmasEventModal(false)}
        />
      )}

      {/* Secret Character Main Menu 3D Showcase Modal (strictly unlocked via redeem code 1111) */}
      {isSecretCharUnlocked && showSecretCharShowcase && state.screenState === 'title' && (
        <div
          className="redeem-reveal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={SECRET_CHARACTER_LABEL_FA}
          data-testid="uiv4-secret-character-modal"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSecretCharShowcase(false);
          }}
        >
          <div
            className="redeem-reveal-card theme-void"
            style={{ maxHeight: '92dvh', overflowY: 'auto', padding: '14px 16px' }}
          >
            <div className="redeem-reveal-kicker is-void" dir="ltr">
              ◈ SECRET CHARACTER ◈
            </div>
            <h3 className="redeem-reveal-title">{SECRET_CHARACTER_LABEL_FA}</h3>
            <div className="redeem-reveal-sub">
              فقط برای نمایش منوی اصلی و حالت آفلاین / تمرین
            </div>
            <div className="redeem-reveal-3d-wrap">
              <Suspense
                fallback={
                  <div className="redeem-3d-loading">در حال بارگذاری نمایش سه‌بعدی...</div>
                }
              >
                <SecretCharacterPreview3D compact reducedMotion={state.reducedMotion} />
              </Suspense>
            </div>
            <button
              type="button"
              data-testid="uiv4-secret-char-enemy-skin-toggle"
              aria-pressed={Boolean(state.cosmeticsState.secretEnemySkinEnabled)}
              onClick={() => {
                dispatch({ type: 'FEEDBACK', kind: 'tap' });
                dispatch({
                  type: 'SET_SECRET_CHARACTER_ENEMY_SKIN',
                  enabled: !state.cosmeticsState.secretEnemySkinEnabled,
                });
              }}
              style={{
                width: '100%',
                marginTop: '10px',
                padding: '9px 12px',
                borderRadius: '10px',
                border: state.cosmeticsState.secretEnemySkinEnabled
                  ? '1px solid rgba(45, 212, 191, 0.65)'
                  : '1px solid rgba(148, 163, 184, 0.28)',
                background: state.cosmeticsState.secretEnemySkinEnabled
                  ? 'rgba(13, 148, 136, 0.22)'
                  : 'rgba(15, 23, 42, 0.62)',
                color: '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>اعمال اسکین مخفی روی دشمنان (حالت آفلاین)</span>
              <span
                dir="ltr"
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  background: state.cosmeticsState.secretEnemySkinEnabled
                    ? '#14b8a6'
                    : 'rgba(148, 163, 184, 0.22)',
                  color: state.cosmeticsState.secretEnemySkinEnabled ? '#042f2e' : '#cbd5e1',
                }}
              >
                {state.cosmeticsState.secretEnemySkinEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
            <div className="redeem-reveal-actions">
              <button
                type="button"
                className="spin-equip-btn primary"
                data-testid="uiv4-secret-char-toggle-equip"
                onClick={() => {
                  dispatch({ type: 'FEEDBACK', kind: 'confirm' });
                  dispatch({
                    type: 'SET_SECRET_CHARACTER_EQUIPPED',
                    equipped: !isSecretCharEquipped,
                  });
                }}
              >
                {isSecretCharEquipped ? 'بازگشت به پیش‌فرض' : 'انتخاب کاراکتر'}
              </button>
              <button
                type="button"
                className="spin-close-reveal-btn"
                data-testid="uiv4-secret-char-close"
                onClick={() => setShowSecretCharShowcase(false)}
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fast GPU-only Bodycam Shutter Launch Transition (unmounted completely on match start) */}
      {launchingAction !== null && state.screenState === 'title' && (
        <div
          className="uiv4-launch-shutter"
          data-testid="uiv4-launch-shutter"
          data-launch-action={launchingAction}
          aria-hidden="true"
        >
          <span className="uiv4-shutter-veil" />
          <span className="uiv4-shutter-blade is-top" />
          <span className="uiv4-shutter-blade is-bottom" />
        </div>
      )}
    </div>
  );
});

export const MainMenuV4: React.FC = React.memo(() => (
  <SectionErrorBoundary sectionName="main-menu">
    <MainMenuV4Content />
  </SectionErrorBoundary>
));
