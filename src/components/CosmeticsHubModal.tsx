import React, { Suspense, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_LABELS_FA,
  COSMETIC_ITEM_BY_ID,
  COSMETIC_ITEMS,
  CosmeticCategory,
  CosmeticItem,
  CosmeticRarity,
  CosmeticsState,
  EPIC_M249_SAKURA_ID,
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_AK47_ID,
  LEGENDARY_KATANA_CHRISTMAS_ID,
  LEGENDARY_KATANA_ID,
  LEGENDARY_RPG_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
  LEGENDARY_SNIPER_ID,
  MYTHIC_M249_ID,
  MYTHIC_SHOTGUN_ID,
  RARITY_META,
  SHARDS_PER_FREE_SPIN,
  SpinOutcome,
  canClaimDailyFreeSpin,
  getBannerPityCounter,
  getSpinBannerItems,
} from '../game/cosmetics';
import {
  CHRISTMAS_KATANA_SPIN_BANNER_ID,
  CHRISTMAS_SNIPER_SPIN_BANNER_ID,
  CHRISTMAS_SPIN_BANNER_ID,
  DEFAULT_SPIN_BANNER_ID,
  SpinBannerId,
  getSpinBannerConfig,
  getVisibleSpinBanners,
} from '../game/spins.config';
import {
  CHRISTMAS_DRAW_SNOWFLAKES,
  CHRISTMAS_SHOWCASE_SLIDES_META,
  LUCKY_DRAW_BOARD_SIZE,
  type LuckyDrawStage,
  SHOWCASE_CYCLE_INTERVAL_MS,
  advanceShowcaseSlide,
  buildLuckyDrawBoard,
  computeLuckyDrawSpinPlan,
  formatCompactGrandCaption,
  formatCompactPrizeName,
  isChristmasLegendaryWin,
  resolveActiveSpinStep,
  resolveStartOrderPos,
  shouldShowChristmasLuckyDraw,
} from '../game/luckyDrawUi';
import { MYTHIC_PERK_SUMMARY_FA, MYTHIC_SHOTGUN_PERK_SUMMARY_FA } from '../game/mythicPerks';
import type { RedeemRewardId } from '../game/redeem';
import { disposeSharedPreviewRenderer } from '../game/sharedPreviewRenderer';
import {
  disposeWeaponSnapshotRenderer,
  ensureStage1WeaponPosters,
  getCachedStage1WeaponPoster,
  getCachedWeaponSlides,
  getInstantWeaponPosterDataUrl,
} from '../game/weaponSlideSnapshots';
import { measureModalOpenPaint } from '../utils/perfHelpers';
import { PrizeCategoryIcon } from './PrizeCategoryIcon';
import { WeaponImageSlider } from './WeaponImageSlider';

import { lazyWithPreload } from '../utils/lazyWithPreload';

import {
  getUiV4AdminThemeState,
  subscribeUiV4AdminTheme,
} from '../ui-v4/adminTheme';

import christmasAkFullBodyImg from '../assets/images/christmas_ak_full_body_1795982454982.jpg';
import christmasAkHoloOpticImg from '../assets/images/christmas_ak_holo_optic_1795982456552.jpg';
import christmasAkCharmLightsImg from '../assets/images/christmas_ak_charm_lights_1795982458647.jpg';
import christmasAkFrostKillImg from '../assets/images/christmas_ak_frost_kill_1795982460586.jpg';

const CHRISTMAS_SHOWCASE_IMAGES: Readonly<Record<string, string>> = {
  full_body: christmasAkFullBodyImg,
  holo_optic: christmasAkHoloOpticImg,
  charm_lights: christmasAkCharmLightsImg,
  frost_kill: christmasAkFrostKillImg,
};

const RedeemCodeSection = lazyWithPreload(() =>
  import('./RedeemCodeSection').then((m) => ({ default: m.RedeemCodeSection }))
);

const InfernoPreview3D = lazyWithPreload(() =>
  import('./InfernoPreview3D').then((m) => ({ default: m.InfernoPreview3D }))
);
const CandyCanePreview3D = lazyWithPreload(() =>
  import('./CandyCanePreview3D').then((m) => ({ default: m.CandyCanePreview3D }))
);
const VoidPiercerPreview3D = lazyWithPreload(() =>
  import('./VoidPiercerPreview3D').then((m) => ({ default: m.VoidPiercerPreview3D }))
);
const FrostbitePreview3D = lazyWithPreload(() =>
  import('./FrostbitePreview3D').then((m) => ({ default: m.FrostbitePreview3D }))
);
const TempestAegisPreview3D = lazyWithPreload(() =>
  import('./TempestAegisPreview3D').then((m) => ({ default: m.TempestAegisPreview3D }))
);
const SakuraM249Preview3D = lazyWithPreload(() =>
  import('./SakuraM249Preview3D').then((m) => ({ default: m.SakuraM249Preview3D }))
);
const EclipseBreacherPreview3D = lazyWithPreload(() =>
  import('./EclipseBreacherPreview3D').then((m) => ({ default: m.EclipseBreacherPreview3D }))
);
const SakuraKatanaPreview3D = lazyWithPreload(() =>
  import('./SakuraKatanaPreview3D').then((m) => ({ default: m.SakuraKatanaPreview3D }))
);
const FrostbiteKatanaPreview3D = lazyWithPreload(() =>
  import('./FrostbiteKatanaPreview3D').then((m) => ({ default: m.FrostbiteKatanaPreview3D }))
);
const NovaDragonRpgPreview3D = lazyWithPreload(() =>
  import('./NovaDragonRpgPreview3D').then((m) => ({ default: m.NovaDragonRpgPreview3D }))
);

export function preloadCosmeticsHubDefaults(): Promise<void> {
  return Promise.all([
    InfernoPreview3D.preload(),
    EclipseBreacherPreview3D.preload(),
    RedeemCodeSection.preload(),
  ]).then(() => undefined);
}

export type CosmeticsHubTab = 'spin' | 'skins' | 'redeem';
type SkinSubTab = 'shotgun' | 'm249' | 'ak47' | 'sniper' | 'katana' | 'rpg' | 'extras';

interface WeaponSkinMeta {
  id: Exclude<SkinSubTab, 'extras'>;
  category: CosmeticCategory;
  weaponFa: string;
  weaponEn: string;
  skinId: string;
  extraSkinIds?: readonly string[];
  bannerId: SpinBannerId;
  defaultDescFa: string;
  perkListFa?: readonly string[];
}

const WEAPON_SKINS: readonly WeaponSkinMeta[] = [
  {
    id: 'shotgun',
    category: 'shotgun_skin',
    weaponFa: 'شاتگان SPAS-12',
    weaponEn: 'SPAS-12',
    skinId: MYTHIC_SHOTGUN_ID,
    bannerId: 'shotgun_eclipse',
    defaultDescFa: 'نسخهٔ استاندارد ۸ تیری بدون افکت و بدون مزیت میتیک.',
    perkListFa: MYTHIC_SHOTGUN_PERK_SUMMARY_FA,
  },
  {
    id: 'm249',
    category: 'm249_skin',
    weaponFa: 'تیربار M249',
    weaponEn: 'M249 SAW',
    skinId: MYTHIC_M249_ID,
    extraSkinIds: [EPIC_M249_SAKURA_ID],
    bannerId: 'lmg_tempest',
    defaultDescFa: 'نسخهٔ استاندارد نظامی ۱۰۰ تیری بدون مزیت میتیک.',
    perkListFa: MYTHIC_PERK_SUMMARY_FA,
  },
  {
    id: 'ak47',
    category: 'ak47_skin',
    weaponFa: 'کلاشنیکف AK-47',
    weaponEn: 'AK-47',
    skinId: LEGENDARY_AK47_ID,
    extraSkinIds: [LEGENDARY_AK47_CHRISTMAS_ID],
    bannerId: 'ak47_inferno',
    defaultDescFa: 'نسخهٔ کلاسیک چوب و فولاد (کاملاً ظاهری).',
  },
  {
    id: 'sniper',
    category: 'sniper_skin',
    weaponFa: 'اسنایپر AWM',
    weaponEn: 'AWM Sniper',
    skinId: LEGENDARY_SNIPER_ID,
    extraSkinIds: [LEGENDARY_SNIPER_CHRISTMAS_ID],
    bannerId: 'sniper_void',
    defaultDescFa: 'اسکوپ کلاسیک Mil-Dot با بدنه استاندارد (کاملاً ظاهری).',
  },
  {
    id: 'katana',
    category: 'katana_skin',
    weaponFa: 'کاتانا (شمشیر)',
    weaponEn: 'Tactical Blade',
    skinId: LEGENDARY_KATANA_ID,
    extraSkinIds: [LEGENDARY_KATANA_CHRISTMAS_ID],
    bannerId: 'katana_sakura',
    defaultDescFa: 'کاتانای تاکتیکی استاندارد با تیغه فولادی (کاملاً ظاهری).',
  },
  {
    id: 'rpg',
    category: 'rpg_skin',
    weaponFa: 'آرپی‌جی RPG-7V',
    weaponEn: 'RPG-7V',
    skinId: LEGENDARY_RPG_ID,
    bannerId: 'rpg_nova',
    defaultDescFa: 'راکت‌انداز استاندارد با کلاهک PG-7V (کاملاً ظاهری).',
  },
];

const EXTRA_COSMETIC_CATEGORIES: readonly CosmeticCategory[] = [
  'tracer_color',
  'muzzle_flash',
  'crosshair_color',
  'name_frame',
  'name_badge',
  'kill_icon',
];

/** Single canonical accent color per rarity tier */
const RARITY_ACCENT: Readonly<Record<CosmeticRarity, string>> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#f59e0b',
  mythic: '#ff2a55',
};

export interface CosmeticsHubModalProps {
  initialTab: CosmeticsHubTab;
  initialBannerId?: SpinBannerId;
  allowSpin: boolean;
  allowSkins: boolean;
  allowRedeem: boolean;
  isInMatch?: boolean;
  deferredSkinNoticeFa?: string | null;
  state: CosmeticsState;
  reducedMotion: boolean;
  onExecuteSpin: (bannerId: SpinBannerId) => SpinOutcome | null;
  onClaimDailySpin: () => boolean;
  onEquipItem: (category: CosmeticCategory, itemId: string | null) => void;
  onUnlockRewardFromRedeem: (rewardId: RedeemRewardId) => void;
  onEquipRewardFromRedeem: (rewardId: RedeemRewardId) => void;
  onPlayTick: (pitchScale?: number) => void;
  onPlayReveal: (rarity: CosmeticItem['rarity']) => void;
  onPlayChristmasReveal?: () => void;
  onPlayFireSound: () => void;
  onPlayInfernoKillSound: (headshot: boolean) => void;
  onPlayVoidShotSound: () => void;
  onPlayVoidKillSound: (headshot: boolean) => void;
  onPlayVoidScopeSound: (entering: boolean) => void;
  onPlayFrostbiteShotSound?: () => void;
  onPlayFrostbiteKillSound?: (headshot: boolean) => void;
  onPlayFrostbiteScopeSound?: (entering: boolean) => void;
  onPlayTempestShotSound?: (heat01: number) => void;
  onPlayTempestKillSound?: (headshot: boolean) => void;
  onPlayTempestReloadPhaseSound?: (phase: 'open' | 'swap' | 'close' | 'charge') => void;
  onPlayTempestInspectSound?: () => void;
  onPlayTempestEmoteSound?: () => void;
  onPlayEclipseShotSound?: () => void;
  onPlayEclipseKillSound?: (headshot: boolean) => void;
  onPlayEclipseReloadPhaseSound?: (phase: 'shell' | 'pump') => void;
  onPlayEclipseSightSound?: (entering: boolean) => void;
  onPlayEclipseInspectSound?: () => void;
  onPlayEclipseEmoteSound?: () => void;
  onPlaySakuraSlashSound?: () => void;
  onPlaySakuraKillSound?: (headshot: boolean) => void;
  onPlayFrostbiteKatanaEquipSound?: () => void;
  onPlayFrostbiteKatanaSlashSound?: (isHit?: boolean) => void;
  onPlayFrostbiteKatanaKillSound?: (headshot: boolean) => void;
  onPlayNovaRpgLaunchSound?: () => void;
  onPlayNovaRpgExplosionSound?: () => void;
  onPlayNovaRpgKillSound?: (headshot: boolean) => void;
  onPlaySakuraAnimeSound?: (context: 'select' | 'equip' | 'reload') => void;
  onClose: () => void;
}

const PreviewSkeleton: React.FC = () => (
  <div className="chub-preview-skeleton" role="status" aria-label="در حال بارگذاری پیش‌نمایش سه‌بعدی">
    <div className="chub-skeleton-shimmer" />
    <span>در حال آماده‌سازی پیش‌نمایش سه‌بعدی...</span>
  </div>
);

export const CosmeticsHubModal: React.FC<CosmeticsHubModalProps> = React.memo(({
  initialTab,
  initialBannerId,
  allowSpin,
  allowSkins,
  allowRedeem,
  isInMatch = false,
  deferredSkinNoticeFa = null,
  state,
  reducedMotion,
  onExecuteSpin,
  onClaimDailySpin,
  onEquipItem,
  onUnlockRewardFromRedeem,
  onEquipRewardFromRedeem,
  onPlayTick,
  onPlayReveal,
  onPlayChristmasReveal,
  onPlayFireSound,
  onPlayInfernoKillSound,
  onPlayVoidShotSound,
  onPlayVoidKillSound,
  onPlayVoidScopeSound,
  onPlayFrostbiteShotSound,
  onPlayFrostbiteKillSound,
  onPlayFrostbiteScopeSound,
  onPlayTempestShotSound,
  onPlayTempestKillSound,
  onPlayTempestReloadPhaseSound,
  onPlayTempestInspectSound,
  onPlayTempestEmoteSound,
  onPlayEclipseShotSound,
  onPlayEclipseKillSound,
  onPlayEclipseReloadPhaseSound,
  onPlayEclipseSightSound,
  onPlayEclipseInspectSound,
  onPlayEclipseEmoteSound,
  onPlaySakuraSlashSound,
  onPlaySakuraKillSound,
  onPlayFrostbiteKatanaEquipSound,
  onPlayFrostbiteKatanaSlashSound,
  onPlayFrostbiteKatanaKillSound,
  onPlayNovaRpgLaunchSound,
  onPlayNovaRpgExplosionSound,
  onPlayNovaRpgKillSound,
  onPlaySakuraAnimeSound,
  onClose,
}) => {
  const resolvedInitialTab: CosmeticsHubTab =
    initialTab === 'spin' && allowSpin
      ? 'spin'
      : initialTab === 'skins' && allowSkins
        ? 'skins'
        : initialTab === 'redeem' && allowRedeem
          ? 'redeem'
          : allowSpin
            ? 'spin'
            : allowSkins
              ? 'skins'
              : 'redeem';

  const [activeTab, setActiveTab] = useState<CosmeticsHubTab>(resolvedInitialTab);
  const [adminThemeState, setAdminThemeState] = useState(() => getUiV4AdminThemeState());
  const isChristmasDrawVisible = shouldShowChristmasLuckyDraw(adminThemeState);
  const isChristmasAdminUnlocked =
    adminThemeState.unlocked || adminThemeState.theme === 'christmas';

  const isChristmasBannerId = (bannerId?: SpinBannerId): boolean =>
    bannerId === CHRISTMAS_SPIN_BANNER_ID ||
    bannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
    bannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID;

  const [selectedBannerId, setSelectedBannerId] = useState<SpinBannerId>(() => {
    if (isChristmasBannerId(initialBannerId) && !isChristmasDrawVisible) {
      return DEFAULT_SPIN_BANNER_ID;
    }
    return initialBannerId || DEFAULT_SPIN_BANNER_ID;
  });
  const [drawStage, setDrawStage] = useState<LuckyDrawStage>('showcase');
  const [stagePhase, setStagePhase] = useState<'idle' | 'exiting' | 'entering'>('idle');
  const [skinSubTab, setSkinSubTab] = useState<SkinSubTab>('shotgun');
  const [selectedPreviewSkinId, setSelectedPreviewSkinId] = useState<string | null>(null);
  const [extraCategory, setExtraCategory] = useState<CosmeticCategory>('tracer_color');
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinStatusMsg, setSpinStatusMsg] = useState<string | null>(null);
  const [spinResult, setSpinResult] = useState<SpinOutcome | null>(null);
  const [showWinPopup, setShowWinPopup] = useState(false);
  const [showPrizeDetails, setShowPrizeDetails] = useState(false);
  const [activeRunnerSlot, setActiveRunnerSlot] = useState<number | null>(null);
  const [landedWinIndex, setLandedWinIndex] = useState<number | null>(null);
  const [showcaseSlideIdx, setShowcaseSlideIdx] = useState(0);
  const [stage1PosterVersion, setStage1PosterVersion] = useState(0);
  const [guaranteedWinnerId, setGuaranteedWinnerId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeUiV4AdminTheme(() => setAdminThemeState(getUiV4AdminThemeState()));
  }, []);

  const visibleBanners = useMemo(
    () => getVisibleSpinBanners(isChristmasDrawVisible),
    [isChristmasDrawVisible]
  );

  const activeBanner = useMemo(() => getSpinBannerConfig(selectedBannerId), [selectedBannerId]);
  const bannerPool = useMemo(() => getSpinBannerItems(selectedBannerId), [selectedBannerId]);
  const featuredItem = COSMETIC_ITEM_BY_ID.get(activeBanner.featuredItemId);
  const featuredOwned = state.ownedIds.includes(activeBanner.featuredItemId);
  const dailyAvailable = canClaimDailyFreeSpin(state);
  const pityCount = getBannerPityCounter(state, selectedBannerId);

  const drawBoardItems = useMemo(
    () =>
      buildLuckyDrawBoard(
        bannerPool,
        activeBanner.featuredItemId,
        guaranteedWinnerId,
        LUCKY_DRAW_BOARD_SIZE
      ),
    [bannerPool, activeBanner.featuredItemId, guaranteedWinnerId]
  );

  const isSnowyDrawActive =
    isChristmasDrawVisible &&
    activeTab === 'spin' &&
    drawStage === 'draw' &&
    (selectedBannerId === CHRISTMAS_SPIN_BANNER_ID ||
      selectedBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
      selectedBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID) &&
    !isInMatch;

  // Auto-cycling 4-angle Christmas showcase banner timer (only active in Stage 1 Showcase)
  useEffect(() => {
    if (
      !isChristmasDrawVisible ||
      activeTab !== 'spin' ||
      drawStage !== 'showcase' ||
      !allowSpin ||
      isInMatch ||
      reducedMotion
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setShowcaseSlideIdx((prev) =>
        advanceShowcaseSlide(prev, CHRISTMAS_SHOWCASE_SLIDES_META.length)
      );
    }, SHOWCASE_CYCLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isChristmasDrawVisible, activeTab, drawStage, allowSpin, isInMatch, reducedMotion]);

  // Batch-render Stage 1 atmospheric 3D weapon card posters once offscreen when Spin Showcase opens
  useEffect(() => {
    if (activeTab !== 'spin' || drawStage !== 'showcase' || !allowSpin || isInMatch) {
      return;
    }
    const itemIds = visibleBanners
      .filter((b) => b.id !== CHRISTMAS_SPIN_BANNER_ID)
      .map((b) => b.featuredItemId);
    if (itemIds.length === 0) return;

    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      ensureStage1WeaponPosters(itemIds).then(() => {
        if (!cancelled) {
          setStage1PosterVersion((v) => v + 1);
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [activeTab, drawStage, allowSpin, isInMatch, visibleBanners]);

  // Synchronous ref locks & RAF handles to make rapid multi-tap double-deduction and unmount leaks impossible
  const spinningLockRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const stageTimerRef = useRef<number | null>(null);

  const clearStageTimer = useCallback(() => {
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }, []);

  const cancelSpinAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    spinningLockRef.current = false;
  }, []);

  useEffect(() => {
    measureModalOpenPaint(initialTab === 'skins' ? 'skins' : 'spin');
    return () => {
      clearStageTimer();
      disposeSharedPreviewRenderer();
      disposeWeaponSnapshotRenderer();
    };
  }, [clearStageTimer]);

  // Dispose any 3D renderer from Skins tab if user moves back to Spin tab
  useEffect(() => {
    if (activeTab === 'spin') {
      disposeSharedPreviewRenderer();
    } else {
      disposeWeaponSnapshotRenderer();
    }
  }, [activeTab]);

  // Strict guard: hide Christmas Lucky Draw & cancel pending timers/spins if theme-christmas turns off
  useEffect(() => {
    if (
      !isChristmasDrawVisible &&
      (selectedBannerId === CHRISTMAS_SPIN_BANNER_ID ||
        selectedBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
        selectedBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID)
    ) {
      clearStageTimer();
      cancelSpinAnimation();
      setSelectedBannerId(DEFAULT_SPIN_BANNER_ID);
      setDrawStage('showcase');
      setStagePhase('idle');
      setSpinResult(null);
      setShowWinPopup(false);
      setLandedWinIndex(null);
      setActiveRunnerSlot(null);
      setGuaranteedWinnerId(null);
    }
  }, [isChristmasDrawVisible, selectedBannerId, clearStageTimer, cancelSpinAnimation]);

  useEffect(() => {
    setActiveTab(resolvedInitialTab);
    if (resolvedInitialTab === 'spin') {
      clearStageTimer();
      setDrawStage('showcase');
      setStagePhase('idle');
    }
  }, [resolvedInitialTab, clearStageTimer]);

  useEffect(() => {
    if (initialBannerId) {
      if (
        (initialBannerId === CHRISTMAS_SPIN_BANNER_ID ||
          initialBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
          initialBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID) &&
        !isChristmasDrawVisible
      ) {
        setSelectedBannerId(DEFAULT_SPIN_BANNER_ID);
      } else {
        setSelectedBannerId(initialBannerId);
      }
    }
  }, [initialBannerId, isChristmasDrawVisible]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelSpinAnimation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelSpinAnimation();
    };
  }, [cancelSpinAnimation]);

  const activeWeaponMeta = useMemo(
    () => WEAPON_SKINS.find((w) => w.id === skinSubTab) || WEAPON_SKINS[0],
    [skinSubTab]
  );

  const extraItems = useMemo(
    () => COSMETIC_ITEMS.filter((item) => item.category === extraCategory),
    [extraCategory]
  );

  const playWinRevealSound = useCallback(
    (bannerId: SpinBannerId, item: CosmeticItem) => {
      if (isChristmasLegendaryWin(bannerId, item) && onPlayChristmasReveal) {
        onPlayChristmasReveal();
      } else {
        onPlayReveal(item.rarity);
      }
    },
    [onPlayChristmasReveal, onPlayReveal]
  );

  const handleEnterBanner = (bannerId: SpinBannerId) => {
    if (spinningLockRef.current || isSpinning) return;
    clearStageTimer();
    const applyEnter = () => {
      startTransition(() => {
        setSelectedBannerId(bannerId);
        setSpinResult(null);
        setShowWinPopup(false);
        setShowPrizeDetails(false);
        setSpinStatusMsg(null);
        setLandedWinIndex(null);
        setActiveRunnerSlot(null);
        setGuaranteedWinnerId(null);
        setDrawStage('draw');
        setStagePhase(reducedMotion ? 'idle' : 'entering');
      });
    };

    if (reducedMotion || drawStage === 'draw') {
      applyEnter();
      return;
    }

    setStagePhase('exiting');
    stageTimerRef.current = window.setTimeout(() => {
      stageTimerRef.current = null;
      applyEnter();
    }, 135);
  };

  const handleBackToShowcase = () => {
    if (spinningLockRef.current || isSpinning) return;
    clearStageTimer();
    const applyBack = () => {
      startTransition(() => {
        setSpinResult(null);
        setShowWinPopup(false);
        setShowPrizeDetails(false);
        setSpinStatusMsg(null);
        setDrawStage('showcase');
        setStagePhase(reducedMotion ? 'idle' : 'entering');
      });
    };

    if (reducedMotion || drawStage === 'showcase') {
      applyBack();
      return;
    }

    setStagePhase('exiting');
    stageTimerRef.current = window.setTimeout(() => {
      stageTimerRef.current = null;
      applyBack();
    }, 135);
  };

  const handleSpinNow = () => {
    // Synchronous guard blocks double/rapid taps within the same frame before React disables button
    if (spinningLockRef.current || isSpinning) return;
    if (state.spins <= 0) {
      setSpinStatusMsg('کوپن اسپین کافی ندارید. با بازی، برد یا اسپین روزانه کوپن رایگان بگیرید.');
      return;
    }

    spinningLockRef.current = true;
    setSpinStatusMsg(null);
    setSpinResult(null);
    setShowWinPopup(false);
    setLandedWinIndex(null);

    // 1. Pre-determine & synchronously persist result BEFORE any animation runs
    const outcome = onExecuteSpin(selectedBannerId);
    if (!outcome) {
      spinningLockRef.current = false;
      setSpinStatusMsg('اسپین در دسترس نیست.');
      return;
    }

    // 2. Ensure the exact winning item is present on the 12-card Lucky Draw board
    setGuaranteedWinnerId(outcome.item.id);
    const nextBoard = buildLuckyDrawBoard(
      bannerPool,
      activeBanner.featuredItemId,
      outcome.item.id,
      LUCKY_DRAW_BOARD_SIZE
    );
    const winSlotIndex = Math.max(
      0,
      nextBoard.findIndex((item) => item.id === outcome.item.id)
    );

    const plan = computeLuckyDrawSpinPlan({
      boardLength: nextBoard.length,
      winSlotIndex,
      rarity: outcome.item.rarity,
      startOrderPos: resolveStartOrderPos(activeRunnerSlot, nextBoard.length),
      reducedMotion,
    });

    setIsSpinning(true);

    if (reducedMotion) {
      setActiveRunnerSlot(winSlotIndex);
      setLandedWinIndex(winSlotIndex);
      spinningLockRef.current = false;
      setIsSpinning(false);
      playWinRevealSound(selectedBannerId, outcome.item);
      setSpinResult(outcome);
      setShowWinPopup(true);
      return;
    }

    const startTs = performance.now();
    let lastStepIndex = -1;

    const stepFrame = (now: number) => {
      if (!spinningLockRef.current) return;
      const elapsed = now - startTs;
      const active = resolveActiveSpinStep(plan, elapsed);

      if (active.stepIndex !== lastStepIndex) {
        lastStepIndex = active.stepIndex;
        setActiveRunnerSlot(active.slotIndex);
        // Subtle pitch slope: lively bright ticks early, deeper tactile click near final settle
        const pitchScale = 1.18 - active.progress01 * 0.42;
        onPlayTick(pitchScale);
      }

      if (!active.done) {
        rafRef.current = window.requestAnimationFrame(stepFrame);
      } else {
        rafRef.current = null;
        setActiveRunnerSlot(winSlotIndex);
        setLandedWinIndex(winSlotIndex);
        spinningLockRef.current = false;
        setIsSpinning(false);
        playWinRevealSound(selectedBannerId, outcome.item);
        setSpinResult(outcome);
        setShowWinPopup(true);
      }
    };

    rafRef.current = window.requestAnimationFrame(stepFrame);
  };

  const handleClaimDaily = () => {
    const ok = onClaimDailySpin();
    if (ok) {
      setSpinStatusMsg('۱ کوپن اسپین روزانه به حساب شما اضافه شد.');
    }
  };

  const handleCloseSafe = () => {
    cancelSpinAnimation();
    onClose();
  };

  // Single 3D Preview Renderer — guaranteed at most ONE WebGL canvas mounted across the entire modal
  const renderSkinPreview = (skinId: string) => {
    return (
      <Suspense fallback={<PreviewSkeleton />}>
        {skinId === LEGENDARY_AK47_ID && (
          <InfernoPreview3D
            key="preview-ak47"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerFireSound={onPlayFireSound}
            onTriggerKillSound={onPlayInfernoKillSound}
          />
        )}
        {skinId === LEGENDARY_AK47_CHRISTMAS_ID && (
          <CandyCanePreview3D
            key="preview-ak47-christmas"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerFireSound={onPlayFireSound}
          />
        )}
        {skinId === LEGENDARY_SNIPER_ID && (
          <VoidPiercerPreview3D
            key="preview-sniper"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerFireSound={onPlayVoidShotSound}
            onTriggerKillSound={onPlayVoidKillSound}
            onTriggerScopeSound={onPlayVoidScopeSound}
          />
        )}
        {skinId === LEGENDARY_SNIPER_CHRISTMAS_ID && (
          <FrostbitePreview3D
            key="preview-sniper-christmas"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerFireSound={onPlayFrostbiteShotSound}
            onTriggerKillSound={onPlayFrostbiteKillSound}
            onTriggerScopeSound={onPlayFrostbiteScopeSound}
          />
        )}
        {skinId === MYTHIC_M249_ID && (
          <TempestAegisPreview3D
            key="preview-m249"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerShotSound={onPlayTempestShotSound}
            onTriggerKillSound={onPlayTempestKillSound}
            onTriggerReloadPhaseSound={onPlayTempestReloadPhaseSound}
            onTriggerInspectSound={onPlayTempestInspectSound}
            onTriggerEmoteSound={onPlayTempestEmoteSound}
          />
        )}
        {skinId === EPIC_M249_SAKURA_ID && (
          <SakuraM249Preview3D
            key="preview-m249-sakura"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerAnimeSound={onPlaySakuraAnimeSound}
          />
        )}
        {skinId === MYTHIC_SHOTGUN_ID && (
          <EclipseBreacherPreview3D
            key="preview-shotgun"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerShotSound={onPlayEclipseShotSound}
            onTriggerKillSound={onPlayEclipseKillSound}
            onTriggerReloadPhaseSound={onPlayEclipseReloadPhaseSound}
            onTriggerSightSound={onPlayEclipseSightSound}
            onTriggerInspectSound={onPlayEclipseInspectSound}
            onTriggerEmoteSound={onPlayEclipseEmoteSound}
          />
        )}
        {skinId === LEGENDARY_KATANA_ID && (
          <SakuraKatanaPreview3D
            key="preview-katana"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerSlashSound={onPlaySakuraSlashSound}
            onTriggerKillSound={onPlaySakuraKillSound}
          />
        )}
        {skinId === LEGENDARY_KATANA_CHRISTMAS_ID && (
          <FrostbiteKatanaPreview3D
            key="preview-katana-christmas"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerEquipSound={onPlayFrostbiteKatanaEquipSound}
            onTriggerSlashSound={onPlayFrostbiteKatanaSlashSound}
            onTriggerKillSound={onPlayFrostbiteKatanaKillSound}
          />
        )}
        {skinId === LEGENDARY_RPG_ID && (
          <NovaDragonRpgPreview3D
            key="preview-rpg"
            reducedMotion={reducedMotion}
            showDemoControls
            onTriggerLaunchSound={onPlayNovaRpgLaunchSound}
            onTriggerExplosionSound={onPlayNovaRpgExplosionSound}
            onTriggerKillSound={onPlayNovaRpgKillSound}
          />
        )}
      </Suspense>
    );
  };

  const bannerRarity = activeBanner.featuredRarity;
  const isCurrentSnowyBanner =
    isChristmasDrawVisible &&
    (selectedBannerId === CHRISTMAS_SPIN_BANNER_ID ||
      selectedBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
      selectedBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID);
  const bannerAccent = isCurrentSnowyBanner ? '#7dd3fc' : RARITY_ACCENT[bannerRarity];

  const isStage2DrawActive = activeTab === 'spin' && drawStage === 'draw' && allowSpin && !isInMatch;
  const isThemedDrawActive = isStage2DrawActive && !isSnowyDrawActive;
  const isFrostbiteSnowyDraw =
    isSnowyDrawActive &&
    (selectedBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
      selectedBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID);

  const isSpinResultEquipped =
    spinResult !== null && state.equipped[spinResult.item.category] === spinResult.item.id;
  const isSpinWinChristmas =
    spinResult !== null && isChristmasLegendaryWin(selectedBannerId, spinResult.item);

  return (
    <div
      className={`chub-backdrop${reducedMotion ? ' is-reduced-motion' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="مرکز اسپین، اسکین‌ها و کد ردیم"
      dir="rtl"
      data-testid="cosmetics-hub-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSpinning) handleCloseSafe();
      }}
    >
      <div
        className={`chub-panel${isSnowyDrawActive ? ' is-snowy-draw' : ''}${isFrostbiteSnowyDraw ? ' is-frostbite-snowy' : ''}${isThemedDrawActive ? ' is-themed-draw' : ''}`}
        data-snowy-draw={isSnowyDrawActive ? 'true' : 'false'}
        style={
          isThemedDrawActive
            ? ({
                '--draw-accent': activeBanner.theme.primaryHex,
                '--draw-secondary': activeBanner.theme.secondaryHex,
                '--draw-surface': activeBanner.theme.surfaceGradient,
              } as React.CSSProperties)
            : undefined
        }
      >
        {/* Lightweight GPU-only Christmas Snowfall Layer (14 flakes, paused when inactive/reducedMotion) */}
        {isSnowyDrawActive && (
          <div
            className={`chub-snow-layer${reducedMotion ? ' is-paused' : ''}`}
            aria-hidden="true"
            data-testid="chub-snow-layer"
          >
            {CHRISTMAS_DRAW_SNOWFLAKES.map((flake) => (
              <span
                key={flake.id}
                className={`chub-snowflake${flake.kind === 'crystal' ? ' is-crystal' : ''}`}
                style={
                  {
                    left: `${flake.leftPct}%`,
                    width: flake.kind === 'dot' ? `${flake.sizePx}px` : 'auto',
                    height: flake.kind === 'dot' ? `${flake.sizePx}px` : 'auto',
                    fontSize: flake.kind === 'crystal' ? `${flake.sizePx}px` : undefined,
                    opacity: flake.opacity,
                    animationDuration: `${flake.durationSec}s`,
                    animationDelay: `${flake.delaySec}s`,
                    '--chub-sway': `${flake.swayPx}px`,
                  } as React.CSSProperties
                }
              >
                {flake.kind === 'crystal' ? '❄' : ''}
              </span>
            ))}
          </div>
        )}

        {/* Top Minimal Header with Token Counter & Integrated Back Button */}
        <header className="chub-header">
          <div className="chub-title-wrap">
            <h2 className="chub-title">
              {isSnowyDrawActive
                ? selectedBannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID
                  ? 'گردونه یخزده کریسمس · AWM فراست‌بایت'
                  : selectedBannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID
                    ? 'گردونه شمشیر یخی کریسمس · کاتانای کریستال یخی'
                    : 'گردونه برفی کریسمس · AK-47 لجندری'
                : isStage2DrawActive
                  ? `${activeBanner.labelFa} · ${activeBanner.titleFa}`
                  : 'گردونه شانس و کلکسیون'}
            </h2>
            <div className="chub-stats-inline">
              <span className="chub-stat-chip chub-stat-tokens" data-testid="chub-spins-count">
                <span>کوپن اسپین</span>
                <strong>{state.spins}</strong>
              </span>
              <span className="chub-stat-chip" data-testid="chub-shards-count">
                <span>شرد</span>
                <strong>
                  {state.shards}/{SHARDS_PER_FREE_SPIN}
                </strong>
              </span>
            </div>
          </div>

          <div className="chub-header-actions">
            {activeTab === 'spin' && drawStage === 'draw' && allowSpin && (
              <button
                type="button"
                className="chub-back-btn"
                data-testid="chub-back-to-showcase"
                disabled={isSpinning}
                onClick={handleBackToShowcase}
              >
                <span aria-hidden="true">→</span>
                <span>بازگشت به گردونه‌ها</span>
              </button>
            )}
            <button
              type="button"
              className="chub-close-btn"
              data-testid="chub-close-btn"
              disabled={isSpinning}
              onClick={handleCloseSafe}
              aria-label="بستن"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Primary Segmented Navigation */}
        <nav className="chub-tabs" aria-label="بخش‌ها">
          {allowSpin && (
            <button
              type="button"
              className={`chub-tab-btn${activeTab === 'spin' ? ' is-active' : ''}`}
              data-testid="chub-tab-spin"
              disabled={isSpinning}
              onClick={() =>
                startTransition(() => {
                  clearStageTimer();
                  setDrawStage('showcase');
                  setStagePhase('idle');
                  setActiveTab('spin');
                })
              }
            >
              گردونه اسپین
            </button>
          )}
          {allowSkins && (
            <button
              type="button"
              className={`chub-tab-btn${activeTab === 'skins' ? ' is-active' : ''}`}
              data-testid="chub-tab-skins"
              disabled={isSpinning}
              onClick={() =>
                startTransition(() => {
                  clearStageTimer();
                  setStagePhase('idle');
                  setActiveTab('skins');
                })
              }
            >
              اسکین‌ها
            </button>
          )}
          {allowRedeem && (
            <button
              type="button"
              className={`chub-tab-btn${activeTab === 'redeem' ? ' is-active' : ''}`}
              data-testid="chub-tab-redeem"
              disabled={isSpinning}
              onClick={() =>
                startTransition(() => {
                  clearStageTimer();
                  setStagePhase('idle');
                  setActiveTab('redeem');
                })
              }
            >
              کد ردیم
            </button>
          )}
        </nav>

        {deferredSkinNoticeFa && (
          <div
            className="chub-deferred-notice"
            role="status"
            aria-live="polite"
            data-testid="chub-deferred-skin-notice"
          >
            {deferredSkinNoticeFa}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="chub-body">
          {/* ===================== TAB 1: TWO-STAGE LUCKY DRAW ===================== */}
          {activeTab === 'spin' && allowSpin && (
            <div
              className={`chub-spin-view${drawStage === 'draw' ? ' is-stage-draw' : ' is-stage-showcase'}${stagePhase === 'exiting' ? ' is-stage-exiting' : stagePhase === 'entering' ? ' is-stage-entering' : ''}`}
              data-testid="chub-panel-spin"
              data-spin-stage={drawStage}
            >
              {drawStage === 'showcase' ? (
                /* ---------- STAGE 1: DRAW SHOWCASE HUB ---------- */
                <div
                  className={`chub-showcase-hub${isChristmasDrawVisible ? ' has-hero' : ''}`}
                  data-testid="chub-draw-showcase"
                >
                  {/* Dominant 60-65% Hero Banner for Featured Christmas Draw (Only when theme-christmas active) */}
                  {isChristmasDrawVisible && (() => {
                    const xmasBanner = getSpinBannerConfig(CHRISTMAS_SPIN_BANNER_ID);
                    const xmasOwned = state.ownedIds.includes(xmasBanner.featuredItemId);
                    return (
                      <section
                        className="chub-xmas-showcase chub-xmas-showcase-hero"
                        aria-label="گردونه برفی کریسمس — AK-47 لجندری"
                        data-testid="chub-christmas-showcase-banner"
                      >
                        <button
                          type="button"
                          className="chub-xmas-showcase-btn is-hero"
                          data-testid="chub-enter-christmas-draw"
                          disabled={isSpinning}
                          onClick={() => handleEnterBanner(CHRISTMAS_SPIN_BANNER_ID)}
                        >
                          <div className="chub-xmas-slides" aria-hidden="true">
                            {CHRISTMAS_SHOWCASE_SLIDES_META.map((slide, idx) => {
                              const isActive = idx === showcaseSlideIdx;
                              const imgSrc = CHRISTMAS_SHOWCASE_IMAGES[slide.id];
                              return (
                                <div
                                  key={slide.id}
                                  className={`chub-xmas-slide${isActive ? ' is-active' : ''}`}
                                  style={{ background: slide.fallbackGradient }}
                                >
                                  <img
                                    src={imgSrc}
                                    alt={slide.titleFa}
                                    className="chub-xmas-slide-img"
                                    loading="eager"
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              );
                            })}
                            <div className="chub-xmas-scrim" />
                          </div>

                          <div className="chub-xmas-content">
                            <div className="chub-xmas-heading-block">
                              <span className="chub-xmas-kicker">
                                LEGENDARY · رویداد ویژه زمستانی{xmasOwned ? ' · در کلکسیون ✓' : ''}
                              </span>
                              <strong className="chub-xmas-title">
                                {xmasBanner.labelFa} — {xmasBanner.titleFa}
                              </strong>
                              <span className="chub-xmas-angle-line">
                                {CHRISTMAS_SHOWCASE_SLIDES_META[showcaseSlideIdx].titleFa} ·{' '}
                                {CHRISTMAS_SHOWCASE_SLIDES_META[showcaseSlideIdx].subtitleFa}
                              </span>
                            </div>

                            <span className="chub-xmas-enter-cta">ورود به گردونه ←</span>
                          </div>
                        </button>

                        <div
                          className="chub-xmas-dots"
                          role="group"
                          aria-label="زاویه‌های نمایش اسکین کریسمس"
                        >
                          {CHRISTMAS_SHOWCASE_SLIDES_META.map((slide, idx) => (
                            <button
                              key={slide.id}
                              type="button"
                              aria-label={`نمایش ${slide.titleFa}`}
                              aria-pressed={idx === showcaseSlideIdx}
                              data-testid={`chub-xmas-dot-${idx}`}
                              className={`chub-xmas-dot${idx === showcaseSlideIdx ? ' is-active' : ''}`}
                              onClick={() => setShowcaseSlideIdx(idx)}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })()}

                  {/* Compact Secondary Strip (below Hero) or Balanced Grid (when Hero is hidden) */}
                  <div className="chub-showcase-secondary-wrap">
                    {isChristmasDrawVisible && (
                      <div className="chub-showcase-strip-header">
                        <span className="chub-showcase-strip-title">سایر گردونه‌ها</span>
                        <span className="chub-showcase-strip-sub">اسکرول افقی · انتخاب سریع</span>
                      </div>
                    )}
                    <div
                      className={`chub-showcase-cards-grid${isChristmasDrawVisible ? ' is-compact-strip' : ''}`}
                      data-testid="chub-showcase-cards-grid"
                    >
                      {visibleBanners
                        .filter((b) => b.id !== CHRISTMAS_SPIN_BANNER_ID)
                        .map((banner) => {
                          const isFrostbiteBanner =
                            banner.id === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
                            banner.id === CHRISTMAS_KATANA_SPIN_BANNER_ID;
                          const rarityMeta = RARITY_META[banner.featuredRarity];
                          const accent = isFrostbiteBanner
                            ? '#38bdf8'
                            : RARITY_ACCENT[banner.featuredRarity];
                          const owned = state.ownedIds.includes(banner.featuredItemId);
                          const thumbUrl =
                            (stage1PosterVersion >= 0 &&
                              getCachedStage1WeaponPoster(banner.featuredItemId)) ||
                            getCachedWeaponSlides(banner.featuredItemId)?.[0] ||
                            getInstantWeaponPosterDataUrl(banner.featuredItemId, 'full');
                          return (
                            <button
                              key={banner.id}
                              type="button"
                              className={`chub-showcase-card chub-tier-${banner.featuredRarity}${isChristmasDrawVisible ? ' is-compact' : ''}${isFrostbiteBanner ? ' is-frostbite-card' : ''}`}
                              data-testid={`chub-showcase-card-${banner.id}`}
                              style={
                                {
                                  '--card-accent': accent,
                                  background: banner.theme.surfaceGradient,
                                  borderColor: `${accent}55`,
                                } as React.CSSProperties
                              }
                              onClick={() => handleEnterBanner(banner.id)}
                            >
                              <div className="chub-showcase-thumb-wrap">
                                {thumbUrl && (
                                  <img
                                    src={thumbUrl}
                                    alt={banner.titleFa}
                                    className="chub-showcase-thumb-img"
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                  />
                                )}
                                <div className="chub-showcase-thumb-scrim" aria-hidden="true" />
                                <span
                                  className="chub-showcase-rarity"
                                  style={{
                                    color: accent,
                                    borderColor: `${accent}88`,
                                    backgroundColor: `${accent}1c`,
                                  }}
                                >
                                  {isFrostbiteBanner ? '❄ کریسمس' : rarityMeta.labelEn}
                                </span>
                                {owned && <span className="chub-showcase-owned">✓</span>}
                              </div>

                              <div className="chub-showcase-card-body">
                                <div className="chub-showcase-card-info">
                                  <span className="chub-showcase-label">{banner.labelFa}</span>
                                  <strong className="chub-showcase-name">{banner.titleFa}</strong>
                                  {!isChristmasDrawVisible && (
                                    <span className="chub-showcase-meta-line">
                                      {banner.hasPity
                                        ? `تضمین جایزه بزرگ در ${banner.pityThreshold} چرخش`
                                        : 'میتیک خالص · شانس ۰٫۰۱٪'}
                                    </span>
                                  )}
                                </div>
                                <span className="chub-showcase-enter-cta" style={{ borderColor: `${accent}99` }}>
                                  {isChristmasDrawVisible ? 'ورود' : 'ورود به گردونه'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </div>
              ) : (
                /* ---------- STAGE 2: DEDICATED SPIN ROOM (100vh ZERO-SCROLL) ---------- */
                <div className="chub-draw-room" data-testid="chub-draw-room" key={selectedBannerId}>
                  {/* Tactical 2-Column Lucky Draw Layout (RTL: Child 1 = Right Prize Grid, Child 2 = Left Weapon Slider) */}
                  <div className="chub-draw-grid">
                    {/* RIGHT COLUMN (visually right in RTL): 4x3 Prize Board + Spin Button */}
                    <section
                      className={`chub-draw-board-col chub-tier-${bannerRarity}${isCurrentSnowyBanner ? ' is-snowy-col' : ''}${isFrostbiteSnowyDraw ? ' is-frostbite-snowy' : ''}`}
                      aria-label="شبکه جوایز گردونه"
                    >
                      <div className="chub-board-top-bar">
                        <div className="chub-board-heading">
                          <span className="chub-board-label">شبکه جوایز ({drawBoardItems.length} آیتم)</span>
                          <span className="chub-board-sub">
                            {activeBanner.hasPity
                              ? `تضمین جایزه بزرگ: ${pityCount}/${activeBanner.pityThreshold}`
                              : 'شانس خالص میتیک: ۰٫۰۱٪ (۱ در ۱۰٬۰۰۰)'}
                          </span>
                        </div>

                        <div className="chub-board-mini-actions">
                          <button
                            type="button"
                            className="chub-mini-action-btn"
                            data-testid="chub-daily-btn"
                            disabled={!dailyAvailable || isSpinning}
                            onClick={handleClaimDaily}
                          >
                            {dailyAvailable ? 'روزانه (+۱)' : 'دریافت شد'}
                          </button>
                          <button
                            type="button"
                            className="chub-mini-action-btn"
                            data-testid="chub-odds-btn"
                            onClick={() => setShowPrizeDetails((v) => !v)}
                          >
                            {showPrizeDetails ? 'بستن شانس‌ها' : 'احتمال جوایز'}
                          </button>
                        </div>
                      </div>

                      {/* 4x3 Tactical Lucky Draw Grid */}
                      <div
                        className={`chub-lucky-grid${isSpinning ? ' is-spinning' : ''}`}
                        data-testid="chub-lucky-grid"
                        data-active-slot={activeRunnerSlot ?? ''}
                        data-win-index={landedWinIndex ?? ''}
                        data-win-item-id={spinResult?.item.id ?? ''}
                      >
                        {drawBoardItems.map((item, idx) => {
                          const isGrand = item.id === activeBanner.featuredItemId;
                          const isXmasItem =
                            item.id === LEGENDARY_AK47_CHRISTMAS_ID ||
                            item.id === LEGENDARY_SNIPER_CHRISTMAS_ID ||
                            item.id === LEGENDARY_KATANA_CHRISTMAS_ID;
                          const accent = isXmasItem ? '#7dd3fc' : RARITY_ACCENT[item.rarity];
                          const isRunner = activeRunnerSlot === idx && isSpinning;
                          const isWinner =
                            !isSpinning && landedWinIndex === idx && spinResult?.item.id === item.id;
                          const isOwnedItem = state.ownedIds.includes(item.id);
                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className={`chub-prize-tile chub-tier-${item.rarity}${isGrand ? ' is-grand' : ''}${isXmasItem ? ' is-xmas-item' : ''}${isRunner ? ' is-runner' : ''}${isWinner ? ' is-winner' : ''}`}
                              data-testid={`chub-prize-tile-${item.id}`}
                              data-slot-index={idx}
                              data-item-id={item.id}
                              style={
                                {
                                  borderColor: isRunner || isWinner ? accent : `${accent}55`,
                                  '--tile-accent': accent,
                                  '--tile-idx': idx,
                                } as React.CSSProperties
                              }
                              title={item.nameFa}
                            >
                              <div className="chub-prize-tile-top">
                                <span className="chub-prize-rar" style={{ color: accent }}>
                                  {isGrand ? RARITY_META[item.rarity].labelEn : RARITY_META[item.rarity].labelFa}
                                </span>
                              </div>
                              {isOwnedItem && (
                                <span className="chub-prize-owned" aria-label="دریافت‌شده">
                                  ✓
                                </span>
                              )}

                              <div
                                className={`chub-prize-icon-wrap${isXmasItem ? ' is-xmas-glow' : ''}`}
                                style={{ borderColor: `${accent}44`, backgroundColor: `${accent}14` }}
                              >
                                <PrizeCategoryIcon
                                  itemId={item.id}
                                  category={item.category}
                                  colorHex={item.colorHex || accent}
                                  accentHex={item.accentHex}
                                  size={22}
                                />
                              </div>

                              <span className="chub-prize-name">{formatCompactPrizeName(item)}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Pity Bar + Large Sleek Spin CTA Directly Below Prize Grid */}
                      <div className="chub-draw-cta-panel">
                        {activeBanner.hasPity && (
                          <div className="chub-pity-bar-wrap" aria-label="پیشرفت تضمین جایزه بزرگ">
                            <div className="chub-pity-track">
                              <div
                                className={`chub-pity-fill${isCurrentSnowyBanner ? ' is-snowy' : ''}`}
                                style={{
                                  width: `${Math.min(100, Math.round((pityCount / activeBanner.pityThreshold) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {spinStatusMsg && <div className="chub-notice">{spinStatusMsg}</div>}

                        <button
                          type="button"
                          className={`chub-spin-cta-btn chub-tier-${bannerRarity}${isCurrentSnowyBanner ? ' is-snowy-cta' : ''}${isSpinning ? ' is-busy' : ''}`}
                          data-testid="chub-spin-btn"
                          disabled={isSpinning || state.spins <= 0}
                          onClick={handleSpinNow}
                        >
                          {isSpinning ? (
                            <span>در حال چرخش گردونه...</span>
                          ) : state.spins > 0 ? (
                            <>
                              <span>اجرای چرخش</span>
                              <span className="chub-cta-cost">۱ کوپن · باقیمانده: {state.spins}</span>
                            </>
                          ) : (
                            <span>کوپن اسپین ندارید (برد مچ / روزانه / ۲۵ کیل)</span>
                          )}
                        </button>
                      </div>
                    </section>

                    {/* LEFT COLUMN (visually left in RTL): Lightweight 6-Angle Weapon Slider + Detail Drawer */}
                    <section
                      className={`chub-grand-prize-col chub-tier-${bannerRarity}${isCurrentSnowyBanner ? ' is-snowy-col' : ''}${isFrostbiteSnowyDraw ? ' is-frostbite-snowy' : ''}`}
                      aria-label="نمایشگر جایزه بزرگ"
                      data-testid="chub-grand-prize-stage"
                    >
                      <div className="chub-grand-head">
                        <div className="chub-grand-titles">
                          <div className="chub-grand-kicker-row">
                            <span
                              className="chub-grand-rarity-tag"
                              style={{
                                color: bannerAccent,
                                borderColor: `${bannerAccent}88`,
                                backgroundColor: isCurrentSnowyBanner
                                  ? 'rgba(125, 211, 252, 0.14)'
                                  : `${bannerAccent}1c`,
                              }}
                            >
                              {RARITY_META[bannerRarity].labelEn} · {RARITY_META[bannerRarity].labelFa}
                            </span>
                            {featuredOwned && (
                              <span className="chub-grand-owned-tag">در کلکسیون ✓</span>
                            )}
                          </div>
                          <h3 className="chub-grand-title">{activeBanner.titleFa}</h3>
                          <div className="chub-grand-sub-en" dir="ltr">
                            {activeBanner.titleEn}
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`chub-details-toggle-btn${showPrizeDetails ? ' is-open' : ''}`}
                          data-testid="chub-details-toggle-btn"
                          onClick={() => setShowPrizeDetails((v) => !v)}
                        >
                          {showPrizeDetails ? 'بستن جزئیات' : 'پیش‌نمایش جزئیات'}
                        </button>
                      </div>

                      {/* Lightweight 6-Angle Weapon Slider (ZERO live WebGL loops!) OR Details Drawer */}
                      <div className="chub-grand-stage-wrap">
                        <WeaponImageSlider
                          featuredItemId={activeBanner.featuredItemId}
                          accentHex={bannerAccent}
                          isSnowy={isCurrentSnowyBanner}
                          reducedMotion={reducedMotion}
                          disabled={isSpinning || showPrizeDetails || showWinPopup}
                        />

                        {showPrizeDetails && (
                          <div className="chub-details-overlay" data-testid="chub-odds-box">
                            <div className="chub-details-overlay-head">
                              <strong>جزئیات و احتمال جوایز</strong>
                              <button
                                type="button"
                                className="chub-details-close"
                                onClick={() => setShowPrizeDetails(false)}
                              >
                                بازگشت به گالری
                              </button>
                            </div>
                            <p className="chub-details-desc">{activeBanner.subtitleFa}</p>
                            <div className="chub-odds-box">
                              {(['mythic', 'legendary', 'epic', 'rare', 'common'] as const)
                                .filter((tier) => (activeBanner.rarityWeightsPct[tier] ?? 0) > 0)
                                .map((tier) => (
                                  <div className="chub-odds-row" key={tier}>
                                    <span style={{ color: RARITY_ACCENT[tier] }}>
                                      {RARITY_META[tier].labelFa} ({RARITY_META[tier].labelEn})
                                    </span>
                                    <strong dir="ltr">{activeBanner.rarityWeightsPct[tier]}%</strong>
                                  </div>
                                ))}
                              <div className="chub-odds-pool">
                                مجموع جوایز گردونه: {bannerPool.length} آیتم · جایزه اصلی: {featuredItem?.nameFa || activeBanner.titleFa}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <p className="chub-grand-caption" title={activeBanner.subtitleFa}>
                        {formatCompactGrandCaption(activeBanner.subtitleFa)}
                      </p>
                    </section>
                  </div>
                </div>
              )}

              {/* Sleek Winner Celebration Modal (scale + rarity glow, zero blur) */}
              {showWinPopup && spinResult && !isSpinning && (
                <div
                  className="chub-win-overlay"
                  role="dialog"
                  aria-label="تبریک برنده شدن جایزه"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setShowWinPopup(false);
                  }}
                >
                  <div
                    className={`chub-win-modal chub-tier-${spinResult.item.rarity}${isSpinWinChristmas ? ' is-xmas-win' : ''}`}
                    data-testid="chub-spin-result"
                    data-result-item-id={spinResult.item.id}
                    style={{
                      borderColor: isSpinWinChristmas
                        ? '#7dd3fc'
                        : RARITY_ACCENT[spinResult.item.rarity],
                    }}
                  >
                    <div className="chub-win-top">
                      <span
                        className="chub-win-rarity-label"
                        style={{
                          color: isSpinWinChristmas
                            ? '#7dd3fc'
                            : RARITY_ACCENT[spinResult.item.rarity],
                          borderColor: isSpinWinChristmas
                            ? 'rgba(125, 211, 252, 0.7)'
                            : `${RARITY_ACCENT[spinResult.item.rarity]}77`,
                        }}
                      >
                        {isSpinWinChristmas
                          ? '❄ LEGENDARY CHRISTMAS'
                          : `${RARITY_META[spinResult.item.rarity].labelEn} · ${RARITY_META[spinResult.item.rarity].labelFa}`}
                      </span>
                      <span className="chub-result-cat">
                        {CATEGORY_LABELS_FA[spinResult.item.category]}
                      </span>
                    </div>

                    <div className="chub-win-emblem-row">
                      <span
                        className="chub-win-swatch"
                        style={{
                          backgroundColor: `${spinResult.item.colorHex || RARITY_ACCENT[spinResult.item.rarity]}24`,
                          borderColor: isSpinWinChristmas
                            ? '#fbbf24'
                            : RARITY_ACCENT[spinResult.item.rarity],
                        }}
                      >
                        <PrizeCategoryIcon
                          itemId={spinResult.item.id}
                          category={spinResult.item.category}
                          colorHex={spinResult.item.colorHex || RARITY_ACCENT[spinResult.item.rarity]}
                          accentHex={spinResult.item.accentHex}
                          size={30}
                        />
                      </span>
                      <div className="chub-win-title-block">
                        <div className="chub-win-congrats">
                          {spinResult.wasPityGuaranteed
                            ? 'تضمین جایزه بزرگ فعال شد!'
                            : isSpinWinChristmas
                              ? 'جایزه برفی لجندری کریسمس!'
                              : 'تبریک! جایزه جدید دریافت شد'}
                        </div>
                        <h4 className="chub-result-name" data-testid="chub-spin-result-name">
                          {spinResult.item.nameFa}
                        </h4>
                        <div className="chub-win-en" dir="ltr">
                          {spinResult.item.nameEn}
                        </div>
                      </div>
                    </div>

                    {spinResult.isDuplicate ? (
                      <div className="chub-result-sub">
                        آیتم تکراری ← +{spinResult.shardsGained} شرد
                        {spinResult.bonusSpinsFromShards > 0
                          ? ` (+${spinResult.bonusSpinsFromShards} کوپن اسپین رایگان!)`
                          : ''}
                      </div>
                    ) : (
                      <div className="chub-result-sub is-new">
                        به کلکسیون شما اضافه شد — قابل استفاده در آفلاین و آنلاین
                      </div>
                    )}

                    <div className="chub-result-actions">
                      {!spinResult.isDuplicate && (
                        <button
                          type="button"
                          className={`chub-equip-btn${isSpinResultEquipped ? ' is-done' : ''}`}
                          data-testid="chub-result-equip-btn"
                          disabled={isSpinResultEquipped}
                          onClick={() => onEquipItem(spinResult.item.category, spinResult.item.id)}
                        >
                          {isSpinResultEquipped ? 'انتخاب‌شده ✓' : 'تجهیز فوری'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="chub-primary-btn chub-spin-again-btn"
                        data-testid="chub-spin-again-btn"
                        disabled={state.spins <= 0}
                        onClick={handleSpinNow}
                      >
                        {state.spins > 0 ? `چرخش دوباره (${state.spins})` : 'کوپن تمام شده'}
                      </button>
                      <button
                        type="button"
                        className="chub-secondary-btn"
                        data-testid="chub-win-close-btn"
                        onClick={() => setShowWinPopup(false)}
                      >
                        ادامه
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================== TAB 2: SKINS & COLLECTION ===================== */}
          {activeTab === 'skins' && allowSkins && (
            <div className="chub-skins-view" data-testid="chub-panel-skins">
              {isInMatch && !allowSpin && (
                <div className="chub-inmatch-hint" data-testid="chub-inmatch-spin-hint">
                  بعد از پایان مسابقه، گردونه از منوی اصلی در دسترس است.
                </div>
              )}
              <div className="chub-banner-strip" role="tablist" aria-label="انتخاب سلاح یا تزئینات">
                {WEAPON_SKINS.map((w) => {
                  const isSel = skinSubTab === w.id;
                  const allWeaponSkinIds = [w.skinId, ...(w.extraSkinIds ?? [])];
                  const equippedSpecial =
                    state.equipped[w.category] !== null &&
                    allWeaponSkinIds.includes(state.equipped[w.category] as string);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="tab"
                      aria-selected={isSel}
                      data-testid={`chub-skin-tab-${w.id}`}
                      className={`chub-banner-pill${isSel ? ' is-active' : ''}`}
                      onClick={() =>
                        startTransition(() => {
                          setSkinSubTab(w.id);
                          setSelectedPreviewSkinId(null);
                        })
                      }
                    >
                      <span className="chub-banner-name">{w.weaponFa}</span>
                      {equippedSpecial && <span className="chub-dot-equipped" aria-label="انتخاب‌شده" />}
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={skinSubTab === 'extras'}
                  data-testid="chub-skin-tab-extras"
                  className={`chub-banner-pill${skinSubTab === 'extras' ? ' is-active' : ''}`}
                  onClick={() => startTransition(() => setSkinSubTab('extras'))}
                >
                  <span className="chub-banner-name">سایر تزئینات</span>
                </button>
              </div>

              {skinSubTab !== 'extras' ? (
                (() => {
                  const weaponSkinIds = [
                    activeWeaponMeta.skinId,
                    ...(activeWeaponMeta.extraSkinIds ?? []),
                  ].filter(
                    (skinId) =>
                      (skinId !== LEGENDARY_AK47_CHRISTMAS_ID &&
                        skinId !== LEGENDARY_SNIPER_CHRISTMAS_ID &&
                        skinId !== LEGENDARY_KATANA_CHRISTMAS_ID &&
                        skinId !== EPIC_M249_SAKURA_ID) ||
                      isChristmasAdminUnlocked ||
                      state.ownedIds.includes(skinId)
                  );
                  const equippedId = state.equipped[activeWeaponMeta.category];
                  const isDefaultEquipped = !equippedId;
                  const resolvedPreviewId =
                    selectedPreviewSkinId && weaponSkinIds.includes(selectedPreviewSkinId)
                      ? selectedPreviewSkinId
                      : equippedId && weaponSkinIds.includes(equippedId)
                        ? equippedId
                        : activeWeaponMeta.id === 'ak47' && isChristmasAdminUnlocked
                          ? LEGENDARY_AK47_CHRISTMAS_ID
                          : activeWeaponMeta.id === 'sniper' && isChristmasAdminUnlocked
                            ? LEGENDARY_SNIPER_CHRISTMAS_ID
                            : activeWeaponMeta.id === 'katana' && isChristmasAdminUnlocked
                              ? LEGENDARY_KATANA_CHRISTMAS_ID
                              : activeWeaponMeta.id === 'm249' && isChristmasAdminUnlocked
                                ? EPIC_M249_SAKURA_ID
                                : activeWeaponMeta.skinId;
                  const previewItem = COSMETIC_ITEM_BY_ID.get(resolvedPreviewId);
                  const previewRarity: CosmeticRarity = previewItem?.rarity || 'legendary';
                  const previewAccent =
                    resolvedPreviewId === LEGENDARY_AK47_CHRISTMAS_ID
                      ? '#e11d48'
                      : resolvedPreviewId === LEGENDARY_SNIPER_CHRISTMAS_ID ||
                          resolvedPreviewId === LEGENDARY_KATANA_CHRISTMAS_ID
                        ? '#38bdf8'
                        : resolvedPreviewId === EPIC_M249_SAKURA_ID
                          ? '#f4a4b8'
                          : RARITY_ACCENT[previewRarity];
                  const previewRarityMeta = RARITY_META[previewRarity];

                  return (
                    <div className="chub-split-grid">
                      {/* Single Active 3D Preview Stage */}
                      <div className={`chub-preview-card chub-tier-${previewRarity}`}>
                        <div className="chub-preview-meta">
                          <div className="chub-preview-titles">
                            <div className="chub-item-title">
                              {previewItem?.nameFa || activeWeaponMeta.weaponFa}
                            </div>
                            <div className="chub-item-sub" dir="ltr">
                              {previewItem?.nameEn || activeWeaponMeta.weaponEn}
                            </div>
                          </div>
                          <span
                            className="chub-tier-badge"
                            style={{
                              color: previewAccent,
                              borderColor: `${previewAccent}77`,
                            }}
                          >
                            {previewRarityMeta.labelFa}
                          </span>
                        </div>

                        <div className="chub-preview-stage">
                          {renderSkinPreview(resolvedPreviewId)}
                        </div>
                      </div>

                      {/* Equal-Sized Skin Cards (Zero Layout Shift) */}
                      <div className="chub-skin-cards-grid">
                        {/* Standard Skin Card */}
                        <article
                          className={`chub-skin-card chub-tier-common${isDefaultEquipped ? ' is-equipped' : ''}`}
                          data-testid={`chub-skin-card-default-${activeWeaponMeta.id}`}
                        >
                          <div className="chub-skin-card-top">
                            <div className="chub-skin-card-head">
                              <strong>استاندارد ({activeWeaponMeta.weaponEn})</strong>
                              <span
                                className="chub-tier-tag"
                                style={{
                                  color: RARITY_ACCENT.common,
                                  borderColor: `${RARITY_ACCENT.common}66`,
                                }}
                              >
                                معمولی
                              </span>
                            </div>
                            <span
                              className={`chub-state-pill ${isDefaultEquipped ? 'is-selected' : 'is-unlocked'}`}
                              data-testid={`chub-state-default-${activeWeaponMeta.id}`}
                            >
                              {isDefaultEquipped ? 'انتخاب‌شده' : 'باز شده'}
                            </span>
                          </div>

                          <p className="chub-skin-card-desc">{activeWeaponMeta.defaultDescFa}</p>

                          <div className="chub-card-footer">
                            <button
                              type="button"
                              className={`chub-equip-btn${isDefaultEquipped ? ' is-done' : ''}`}
                              data-testid={`chub-equip-default-${activeWeaponMeta.id}`}
                              disabled={isDefaultEquipped}
                              onClick={() => onEquipItem(activeWeaponMeta.category, null)}
                            >
                              {isDefaultEquipped ? 'انتخاب‌شده' : 'انتخاب استاندارد'}
                            </button>
                          </div>
                        </article>

                        {/* Special Legendary / Mythic Skin Cards */}
                        {weaponSkinIds.map((skinId) => {
                          const item = COSMETIC_ITEM_BY_ID.get(skinId);
                          if (!item) return null;
                          const isChristmasSkin =
                            skinId === LEGENDARY_AK47_CHRISTMAS_ID ||
                            skinId === LEGENDARY_SNIPER_CHRISTMAS_ID ||
                            skinId === LEGENDARY_KATANA_CHRISTMAS_ID ||
                            skinId === EPIC_M249_SAKURA_ID;
                          const isPrimary = skinId === activeWeaponMeta.skinId;
                          const isOwned =
                            state.ownedIds.includes(skinId) ||
                            (isChristmasSkin && isChristmasAdminUnlocked);
                          const isThisEquipped = equippedId === skinId;
                          const isPreviewed = resolvedPreviewId === skinId;
                          const cardRarity: CosmeticRarity = item.rarity;
                          const cardAccent =
                            skinId === LEGENDARY_AK47_CHRISTMAS_ID
                              ? '#e11d48'
                              : skinId === LEGENDARY_SNIPER_CHRISTMAS_ID ||
                                  skinId === LEGENDARY_KATANA_CHRISTMAS_ID
                                ? '#38bdf8'
                                : skinId === EPIC_M249_SAKURA_ID
                                  ? '#f4a4b8'
                                  : RARITY_ACCENT[cardRarity];
                          const rMeta = RARITY_META[cardRarity];

                          return (
                            <article
                              key={skinId}
                              className={`chub-skin-card chub-tier-${cardRarity}${isThisEquipped ? ' is-equipped' : ''}${!isOwned ? ' is-locked' : ''}`}
                              data-testid={
                                isPrimary
                                  ? `chub-skin-card-special-${activeWeaponMeta.id}`
                                  : `chub-skin-card-${skinId}`
                              }
                              onClick={() => {
                                setSelectedPreviewSkinId(skinId);
                                if (skinId === EPIC_M249_SAKURA_ID) {
                                  onPlaySakuraAnimeSound?.('select');
                                } else if (skinId === LEGENDARY_KATANA_CHRISTMAS_ID) {
                                  onPlayFrostbiteKatanaEquipSound?.();
                                }
                              }}
                              style={{
                                cursor: 'pointer',
                                borderColor: isThisEquipped || isPreviewed ? cardAccent : `${cardAccent}55`,
                              }}
                            >
                              <div className="chub-skin-card-top">
                                <div className="chub-skin-card-head">
                                  <strong>{item.nameFa}</strong>
                                  <span
                                    className="chub-tier-tag"
                                    style={{
                                      color: cardAccent,
                                      borderColor: `${cardAccent}77`,
                                    }}
                                  >
                                    {skinId === EPIC_M249_SAKURA_ID
                                      ? '❄ اپیک کریسمس'
                                      : isChristmasSkin
                                        ? '❄ لجندری کریسمس'
                                        : rMeta.labelFa}
                                  </span>
                                </div>
                                <span
                                  className={`chub-state-pill ${
                                    isThisEquipped
                                      ? 'is-selected'
                                      : isOwned
                                        ? 'is-unlocked'
                                        : 'is-locked'
                                  }`}
                                  data-testid={
                                    isPrimary
                                      ? `chub-state-special-${activeWeaponMeta.id}`
                                      : `chub-state-${skinId}`
                                  }
                                >
                                  {isThisEquipped
                                    ? 'انتخاب‌شده'
                                    : isOwned
                                      ? isChristmasSkin && isChristmasAdminUnlocked && !state.ownedIds.includes(skinId)
                                        ? 'تست ادمین'
                                        : 'باز شده'
                                      : isChristmasSkin
                                        ? 'رویداد کریسمس'
                                        : 'قفل'}
                                </span>
                              </div>

                              <p className="chub-skin-card-desc">{item.descriptionFa}</p>

                              {isPrimary && activeWeaponMeta.perkListFa && (
                                <ul className="chub-perk-list">
                                  {activeWeaponMeta.perkListFa.map((line) => (
                                    <li key={line}>{line}</li>
                                  ))}
                                </ul>
                              )}

                              <div className="chub-card-footer">
                                {isOwned ? (
                                  <button
                                    type="button"
                                    className={`chub-equip-btn${isThisEquipped ? ' is-done' : ''}`}
                                    data-testid={
                                      isPrimary
                                        ? `chub-equip-special-${activeWeaponMeta.id}`
                                        : `chub-equip-${skinId}`
                                    }
                                    disabled={isThisEquipped}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedPreviewSkinId(skinId);
                                      onEquipItem(activeWeaponMeta.category, skinId);
                                    }}
                                  >
                                    {isThisEquipped ? 'انتخاب‌شده' : 'انتخاب این اسکین'}
                                  </button>
                                ) : isChristmasSkin ? (
                                  <button
                                    type="button"
                                    className="chub-secondary-btn"
                                    data-testid={`chub-preview-${skinId}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedPreviewSkinId(skinId);
                                    }}
                                  >
                                    {isPreviewed ? 'در حال پیش‌نمایش سه‌بعدی' : 'پیش‌نمایش سه‌بعدی (قفل)'}
                                  </button>
                                ) : allowSpin ? (
                                  <button
                                    type="button"
                                    className="chub-secondary-btn"
                                    data-testid={`chub-goto-spin-${activeWeaponMeta.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      startTransition(() => {
                                        setSelectedBannerId(activeWeaponMeta.bannerId);
                                        setDrawStage('draw');
                                        setStagePhase('entering');
                                        setActiveTab('spin');
                                      });
                                    }}
                                  >
                                    قفل · رفتن به اسپین
                                  </button>
                                ) : (
                                  <button type="button" className="chub-equip-btn" disabled>
                                    قفل
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="chub-extras-wrap">
                  <div className="chub-subcat-strip">
                    {EXTRA_COSMETIC_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`chub-subcat-btn${extraCategory === cat ? ' is-active' : ''}`}
                        onClick={() => startTransition(() => setExtraCategory(cat))}
                      >
                        {CATEGORY_LABELS_FA[cat]}
                      </button>
                    ))}
                  </div>

                  <div className="chub-extras-grid">
                    {/* Default Reset Card */}
                    <article
                      className={`chub-extra-card${state.equipped[extraCategory] === null ? ' is-equipped' : ''}`}
                    >
                      <div className="chub-extra-top">
                        <div className="chub-extra-head">
                          <strong>پیش‌فرض</strong>
                          <span
                            className="chub-tier-tag"
                            style={{
                              color: RARITY_ACCENT.common,
                              borderColor: `${RARITY_ACCENT.common}66`,
                            }}
                          >
                            معمولی
                          </span>
                        </div>
                        <span
                          className={`chub-state-pill ${
                            state.equipped[extraCategory] === null ? 'is-selected' : 'is-unlocked'
                          }`}
                        >
                          {state.equipped[extraCategory] === null ? 'انتخاب‌شده' : 'باز شده'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`chub-equip-btn${state.equipped[extraCategory] === null ? ' is-done' : ''}`}
                        disabled={state.equipped[extraCategory] === null}
                        onClick={() => onEquipItem(extraCategory, null)}
                      >
                        {state.equipped[extraCategory] === null ? 'انتخاب‌شده' : 'انتخاب پیش‌فرض'}
                      </button>
                    </article>

                    {extraItems.map((item) => {
                      const owned = state.ownedIds.includes(item.id);
                      const equipped = state.equipped[extraCategory] === item.id;
                      const accent = RARITY_ACCENT[item.rarity];
                      const rMeta = RARITY_META[item.rarity];
                      return (
                        <article
                          key={item.id}
                          className={`chub-extra-card chub-tier-${item.rarity}${equipped ? ' is-equipped' : ''}${!owned ? ' is-locked' : ''}`}
                        >
                          <div className="chub-extra-top">
                            <div className="chub-extra-head">
                              <strong>{item.nameFa}</strong>
                              <span
                                className="chub-tier-tag"
                                style={{ color: accent, borderColor: `${accent}77` }}
                              >
                                {rMeta.labelFa}
                              </span>
                            </div>
                            <span
                              className={`chub-state-pill ${
                                equipped ? 'is-selected' : owned ? 'is-unlocked' : 'is-locked'
                              }`}
                            >
                              {equipped ? 'انتخاب‌شده' : owned ? 'باز شده' : 'قفل'}
                            </span>
                          </div>
                          {item.colorHex && (
                            <div className="chub-swatch-row">
                              <span
                                className="chub-swatch-dot"
                                style={{ backgroundColor: item.colorHex }}
                              />
                              <span>{item.descriptionFa}</span>
                            </div>
                          )}
                          <button
                            type="button"
                            className={`chub-equip-btn${equipped ? ' is-done' : ''}`}
                            disabled={!owned || equipped}
                            onClick={() => onEquipItem(extraCategory, item.id)}
                          >
                            {!owned ? 'قفل' : equipped ? 'انتخاب‌شده' : 'انتخاب'}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================== TAB 3: REDEEM CODE ===================== */}
          {activeTab === 'redeem' && allowRedeem && (
            <div className="chub-redeem-view" data-testid="chub-panel-redeem">
              <Suspense fallback={<PreviewSkeleton />}>
                <RedeemCodeSection
                  ownedIds={state.ownedIds}
                  equipped={state.equipped}
                  reducedMotion={reducedMotion}
                  onUnlockReward={onUnlockRewardFromRedeem}
                  onEquipReward={onEquipRewardFromRedeem}
                  onPlayRevealSound={(rarity) => onPlayReveal(rarity || 'legendary')}
                  onPlayFireSound={onPlayFireSound}
                  onPlayInfernoKillSound={onPlayInfernoKillSound}
                  onPlayVoidShotSound={onPlayVoidShotSound}
                  onPlayVoidKillSound={onPlayVoidKillSound}
                  onPlayVoidScopeSound={onPlayVoidScopeSound}
                  onPlayTempestShotSound={onPlayTempestShotSound}
                  onPlayTempestKillSound={onPlayTempestKillSound}
                  onPlayTempestReloadPhaseSound={onPlayTempestReloadPhaseSound}
                  onPlayTempestInspectSound={onPlayTempestInspectSound}
                  onPlayTempestEmoteSound={onPlayTempestEmoteSound}
                  onPlayEclipseShotSound={onPlayEclipseShotSound}
                  onPlayEclipseKillSound={onPlayEclipseKillSound}
                  onPlayEclipseReloadPhaseSound={onPlayEclipseReloadPhaseSound}
                  onPlayEclipseSightSound={onPlayEclipseSightSound}
                  onPlayEclipseInspectSound={onPlayEclipseInspectSound}
                  onPlayEclipseEmoteSound={onPlayEclipseEmoteSound}
                  onPlaySakuraSlashSound={onPlaySakuraSlashSound}
                  onPlaySakuraKillSound={onPlaySakuraKillSound}
                  onPlayNovaRpgLaunchSound={onPlayNovaRpgLaunchSound}
                  onPlayNovaRpgExplosionSound={onPlayNovaRpgExplosionSound}
                  onPlayNovaRpgKillSound={onPlayNovaRpgKillSound}
                />
              </Suspense>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
