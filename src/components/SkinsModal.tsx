import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  COSMETIC_ITEM_BY_ID,
  CosmeticCategory,
  CosmeticsState,
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_AK47_ID,
  LEGENDARY_KATANA_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
  LEGENDARY_SNIPER_ID,
  MYTHIC_M249_ID,
  MYTHIC_SHOTGUN_ID,
  RARITY_META,
} from '../game/cosmetics';
import { MYTHIC_PERK_SUMMARY_FA, MYTHIC_SHOTGUN_PERK_SUMMARY_FA } from '../game/mythicPerks';
import type { SpinBannerId } from '../game/spins.config';
import { getUiV4AdminThemeState, subscribeUiV4AdminTheme } from '../ui-v4/adminTheme';

const TempestAegisPreview3D = lazy(() =>
  import('./TempestAegisPreview3D').then((m) => ({ default: m.TempestAegisPreview3D }))
);
const EclipseBreacherPreview3D = lazy(() =>
  import('./EclipseBreacherPreview3D').then((m) => ({ default: m.EclipseBreacherPreview3D }))
);
const InfernoPreview3D = lazy(() =>
  import('./InfernoPreview3D').then((m) => ({ default: m.InfernoPreview3D }))
);
const CandyCanePreview3D = lazy(() =>
  import('./CandyCanePreview3D').then((m) => ({ default: m.CandyCanePreview3D }))
);
const VoidPiercerPreview3D = lazy(() =>
  import('./VoidPiercerPreview3D').then((m) => ({ default: m.VoidPiercerPreview3D }))
);
const FrostbitePreview3D = lazy(() =>
  import('./FrostbitePreview3D').then((m) => ({ default: m.FrostbitePreview3D }))
);
const SakuraKatanaPreview3D = lazy(() =>
  import('./SakuraKatanaPreview3D').then((m) => ({ default: m.SakuraKatanaPreview3D }))
);

type WeaponSkinTabId = 'shotgun' | 'm249' | 'ak47' | 'sniper' | 'katana';

interface WeaponSkinEntry {
  tabId: WeaponSkinTabId;
  category: CosmeticCategory;
  weaponNameFa: string;
  weaponNameEn: string;
  specialSkinId: string;
  extraSkinIds?: readonly string[];
  defaultDescFa: string;
  spinBannerId: SpinBannerId;
}

const WEAPON_SKIN_TABS: readonly WeaponSkinEntry[] = [
  {
    tabId: 'shotgun',
    category: 'shotgun_skin',
    weaponNameFa: 'شاتگان SPAS-12',
    weaponNameEn: 'SPAS-12 Breacher',
    specialSkinId: MYTHIC_SHOTGUN_ID,
    defaultDescFa: 'نسخهٔ استاندارد SPAS-12 با خشاب ۸ تیری و بدون مزیت میتیک.',
    spinBannerId: 'shotgun_eclipse',
  },
  {
    tabId: 'm249',
    category: 'm249_skin',
    weaponNameFa: 'تیربار M249',
    weaponNameEn: 'M249 SAW',
    specialSkinId: MYTHIC_M249_ID,
    defaultDescFa: 'نسخهٔ استاندارد نظامی M249 با جعبه ۱۰۰ تیری و بدون مزیت میتیک.',
    spinBannerId: 'lmg_tempest',
  },
  {
    tabId: 'ak47',
    category: 'ak47_skin',
    weaponNameFa: 'کلاشنیکف AK-47',
    weaponNameEn: 'AK-47',
    specialSkinId: LEGENDARY_AK47_ID,
    extraSkinIds: [LEGENDARY_AK47_CHRISTMAS_ID],
    defaultDescFa: 'نسخهٔ استاندارد چوب و فولاد AK-47.',
    spinBannerId: 'ak47_inferno',
  },
  {
    tabId: 'sniper',
    category: 'sniper_skin',
    weaponNameFa: 'اسنایپ AWM',
    weaponNameEn: 'AWM .338',
    specialSkinId: LEGENDARY_SNIPER_ID,
    extraSkinIds: [LEGENDARY_SNIPER_CHRISTMAS_ID],
    defaultDescFa: 'نسخهٔ استاندارد AWM با دوربین تک‌تیرانداز کلاسیک.',
    spinBannerId: 'sniper_void',
  },
  {
    tabId: 'katana',
    category: 'katana_skin',
    weaponNameFa: 'کاتانا (شمشیر)',
    weaponNameEn: 'Tactical Blade',
    specialSkinId: LEGENDARY_KATANA_ID,
    defaultDescFa: 'نسخهٔ استاندارد کاتانای تاکتیکی با تیغه فولادی.',
    spinBannerId: 'katana_sakura',
  },
];

interface SkinsModalProps {
  state: CosmeticsState;
  reducedMotion: boolean;
  onEquipSkin: (category: CosmeticCategory, itemId: string | null) => void;
  onOpenSpinBanner?: (bannerId: SpinBannerId) => void;
  onPlayFireSound: () => void;
  onPlayInfernoKillSound: (headshot: boolean) => void;
  onPlayVoidShotSound: () => void;
  onPlayVoidKillSound: (headshot: boolean) => void;
  onPlayVoidScopeSound: (entering: boolean) => void;
  onPlayFrostbiteShotSound?: () => void;
  onPlayFrostbiteKillSound?: (headshot: boolean) => void;
  onPlayFrostbiteScopeSound?: (entering: boolean) => void;
  onPlayTempestShotSound: (heat01: number) => void;
  onPlayTempestKillSound: (headshot: boolean) => void;
  onPlayTempestReloadPhaseSound: (phase: 'open' | 'swap' | 'close' | 'charge') => void;
  onPlayTempestInspectSound: () => void;
  onPlayTempestEmoteSound: () => void;
  onPlayEclipseShotSound?: () => void;
  onPlayEclipseKillSound?: (headshot: boolean) => void;
  onPlayEclipseReloadPhaseSound?: (phase: 'shell' | 'pump') => void;
  onPlayEclipseSightSound?: (entering: boolean) => void;
  onPlayEclipseInspectSound?: () => void;
  onPlayEclipseEmoteSound?: () => void;
  onPlaySakuraSlashSound?: () => void;
  onPlaySakuraKillSound?: (headshot: boolean) => void;
  onClose: () => void;
}

export const SkinsModal: React.FC<SkinsModalProps> = ({
  state,
  reducedMotion,
  onEquipSkin,
  onOpenSpinBanner,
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
  onClose,
}) => {
  const [activeTabId, setActiveTabId] = useState<WeaponSkinTabId>('m249');
  const [selectedChoice, setSelectedChoice] = useState<string>(MYTHIC_M249_ID);
  const [adminThemeState, setAdminThemeState] = useState(() => getUiV4AdminThemeState());

  useEffect(() => {
    return subscribeUiV4AdminTheme(() => setAdminThemeState(getUiV4AdminThemeState()));
  }, []);

  const isChristmasAdminUnlocked =
    adminThemeState.unlocked || adminThemeState.theme === 'christmas';

  const activeEntry = WEAPON_SKIN_TABS.find((w) => w.tabId === activeTabId) ?? WEAPON_SKIN_TABS[0];
  const entrySpecialIds = [activeEntry.specialSkinId, ...(activeEntry.extraSkinIds ?? [])].filter(
    (skinId) =>
      (skinId !== LEGENDARY_AK47_CHRISTMAS_ID && skinId !== LEGENDARY_SNIPER_CHRISTMAS_ID) ||
      isChristmasAdminUnlocked ||
      state.ownedIds.includes(skinId)
  );
  const activeSpecialId =
    selectedChoice !== 'default' && entrySpecialIds.includes(selectedChoice)
      ? selectedChoice
      : activeEntry.specialSkinId;
  const specialItem = COSMETIC_ITEM_BY_ID.get(activeSpecialId);
  const equippedSkinId = state.equipped[activeEntry.category] ?? null;
  const isDefaultEquipped = equippedSkinId === null;

  const handleSelectTab = (entry: WeaponSkinEntry) => {
    setActiveTabId(entry.tabId);
    const eq = state.equipped[entry.category];
    const ids = [entry.specialSkinId, ...(entry.extraSkinIds ?? [])];
    if (eq && ids.includes(eq)) {
      setSelectedChoice(eq);
    } else if (entry.tabId === 'ak47' && isChristmasAdminUnlocked) {
      setSelectedChoice(LEGENDARY_AK47_CHRISTMAS_ID);
    } else if (entry.tabId === 'sniper' && isChristmasAdminUnlocked) {
      setSelectedChoice(LEGENDARY_SNIPER_CHRISTMAS_ID);
    } else {
      setSelectedChoice(entry.specialSkinId);
    }
  };

  return (
    <div
      className="skins-modal-backdrop"
      data-testid="skins-modal"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="انتخاب اسکین سلاح‌ها"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="skins-modal-sheet">
        <div className="skins-modal-head">
          <div>
            <h2 className="skins-modal-title">اسکین‌ها (Loadout)</h2>
            <div className="skins-modal-sub">
              انتخاب اسکین برای هر سلاح · همیشه می‌توانید به پیش‌فرض برگردید
            </div>
          </div>
          <button
            type="button"
            className="spin-close-btn"
            data-testid="btn-close-skins"
            aria-label="بستن اسکین‌ها"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* Weapon Tabs */}
        <div className="skins-weapon-tabs" role="tablist" aria-label="سلاح‌ها">
          {WEAPON_SKIN_TABS.map((entry) => {
            const isTabActive = entry.tabId === activeTabId;
            const eqId = state.equipped[entry.category];
            const entryIds = [entry.specialSkinId, ...(entry.extraSkinIds ?? [])];
            const hasSpecialEquipped = eqId !== null && entryIds.includes(eqId);
            const item = eqId ? COSMETIC_ITEM_BY_ID.get(eqId) : COSMETIC_ITEM_BY_ID.get(entry.specialSkinId);
            return (
              <button
                key={entry.tabId}
                type="button"
                role="tab"
                aria-selected={isTabActive}
                data-testid={`skins-tab-${entry.tabId}`}
                className={`skins-weapon-tab${isTabActive ? ' active' : ''}`}
                onClick={() => handleSelectTab(entry)}
              >
                <span className="skins-weapon-tab-name">{entry.weaponNameFa}</span>
                <span className="skins-weapon-tab-status">
                  {hasSpecialEquipped && item
                    ? `${RARITY_META[item.rarity].labelFa} فعال`
                    : 'پیش‌فرض'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="skins-modal-body">
          {/* Skin Cards: Always includes Default + Special Skin */}
          <div className="skins-choice-grid">
            {/* Default (Standard) Skin Card */}
            <div
              className={`skins-choice-card${selectedChoice === 'default' ? ' is-selected' : ''}${
                isDefaultEquipped ? ' is-equipped' : ''
              }`}
              data-testid={`skin-card-${activeEntry.tabId}-default`}
              onClick={() => setSelectedChoice('default')}
            >
              <div className="skins-choice-top">
                <span className="skins-rarity-pill rarity-common">پیش‌فرض</span>
                <span className="skins-owned-label">همیشه آزاد</span>
              </div>
              <div className="skins-choice-name">پیش‌فرض (معمولی)</div>
              <div className="skins-choice-en" dir="ltr">
                Standard · {activeEntry.weaponNameEn}
              </div>
              <button
                type="button"
                data-testid={`btn-equip-${activeEntry.tabId}-default`}
                className={`skins-action-btn${isDefaultEquipped ? ' is-active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedChoice('default');
                  onEquipSkin(activeEntry.category, null);
                }}
              >
                {isDefaultEquipped ? 'انتخاب‌شده ✓' : 'انتخاب پیش‌فرض'}
              </button>
            </div>

            {/* Special Skin Cards (Mythic / Legendary) */}
            {entrySpecialIds.map((skinId) => {
              const cardItem = COSMETIC_ITEM_BY_ID.get(skinId);
              if (!cardItem) return null;
              const isPrimary = skinId === activeEntry.specialSkinId;
              const isChristmas =
                skinId === LEGENDARY_AK47_CHRISTMAS_ID ||
                skinId === LEGENDARY_SNIPER_CHRISTMAS_ID;
              const ownsThis =
                state.ownedIds.includes(skinId) || (isChristmas && isChristmasAdminUnlocked);
              const isThisEquipped = equippedSkinId === skinId;
              const isThisSelected = selectedChoice !== 'default' && activeSpecialId === skinId;
              const rarityMeta = RARITY_META[cardItem.rarity];

              return (
                <div
                  key={skinId}
                  className={`skins-choice-card rarity-${cardItem.rarity}${
                    cardItem.id === LEGENDARY_SNIPER_ID ? ' is-void-leg' : ''
                  }${cardItem.id === MYTHIC_SHOTGUN_ID ? ' is-eclipse-mythic' : ''}${
                    isThisSelected ? ' is-selected' : ''
                  }${isThisEquipped ? ' is-equipped' : ''}`}
                  data-testid={
                    isPrimary ? `skin-card-${activeEntry.tabId}-special` : `skin-card-${skinId}`
                  }
                  onClick={() => setSelectedChoice(skinId)}
                >
                  <div className="skins-choice-top">
                    <span
                      className={`skins-rarity-pill rarity-${cardItem.rarity}`}
                      style={{
                        color:
                          cardItem.id === LEGENDARY_AK47_CHRISTMAS_ID
                            ? '#fb7185'
                            : cardItem.id === LEGENDARY_SNIPER_CHRISTMAS_ID
                              ? '#38bdf8'
                              : cardItem.id === MYTHIC_SHOTGUN_ID
                                ? '#f59e0b'
                                : cardItem.id === LEGENDARY_SNIPER_ID
                                  ? '#22d3ee'
                                  : cardItem.id === LEGENDARY_KATANA_ID
                                    ? '#f472b6'
                                    : rarityMeta.colorHex,
                      }}
                    >
                      {isChristmas ? '❄ لجندری کریسمس' : rarityMeta.labelFa}
                    </span>
                    <span className="skins-owned-label">
                      {ownsThis
                        ? isChristmas && isChristmasAdminUnlocked && !state.ownedIds.includes(skinId)
                          ? 'تست ادمین ✓'
                          : 'باز شده ✓'
                        : 'قفل'}
                    </span>
                  </div>
                  <div className="skins-choice-name">{cardItem.nameFa}</div>
                  <div className="skins-choice-en" dir="ltr">
                    {cardItem.nameEn}
                  </div>
                  {ownsThis ? (
                    <button
                      type="button"
                      data-testid={
                        isPrimary ? `btn-equip-${activeEntry.tabId}-special` : `btn-equip-${skinId}`
                      }
                      className={`skins-action-btn primary${isThisEquipped ? ' is-active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedChoice(skinId);
                        onEquipSkin(activeEntry.category, cardItem.id);
                      }}
                    >
                      {isThisEquipped ? 'انتخاب‌شده ✓' : 'انتخاب (Equip)'}
                    </button>
                  ) : isChristmas ? (
                    <button
                      type="button"
                      data-testid={`btn-preview-${skinId}`}
                      className="skins-action-btn locked"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedChoice(skinId);
                      }}
                    >
                      پیش‌نمایش سه‌بعدی
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`btn-goto-spin-${activeEntry.tabId}`}
                      className="skins-action-btn locked"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenSpinBanner) {
                          onOpenSpinBanner(activeEntry.spinBannerId);
                        } else {
                          setSelectedChoice(skinId);
                        }
                      }}
                    >
                      باز کردن در اسپین
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3D Preview Stage */}
          <div className="skins-preview-panel">
            {selectedChoice === 'default' ? (
              <div className="skins-default-preview" data-testid="skins-default-preview">
                <div className="skins-default-badge" dir="ltr">
                  STANDARD · {activeEntry.weaponNameEn}
                </div>
                <h3>{activeEntry.weaponNameFa} — نسخهٔ پیش‌فرض (معمولی)</h3>
                <p>{activeEntry.defaultDescFa}</p>
                {(activeEntry.tabId === 'm249' || activeEntry.tabId === 'shotgun') && (
                  <div className="skins-default-note">
                    با نسخهٔ معمولی هیچ مزیت میتیکی فعال نیست و تمام آمار سلاح استاندارد است.
                  </div>
                )}
              </div>
            ) : (
              <Suspense
                fallback={<div className="redeem-3d-loading">در حال بارگذاری نمایش سه‌بعدی...</div>}
              >
                {activeEntry.tabId === 'shotgun' ? (
                  <EclipseBreacherPreview3D
                    reducedMotion={reducedMotion}
                    showDemoControls
                    showPerksSummary
                    onTriggerShotSound={onPlayEclipseShotSound}
                    onTriggerKillSound={onPlayEclipseKillSound}
                    onTriggerReloadPhaseSound={onPlayEclipseReloadPhaseSound}
                    onTriggerSightSound={onPlayEclipseSightSound}
                    onTriggerInspectSound={onPlayEclipseInspectSound}
                    onTriggerEmoteSound={onPlayEclipseEmoteSound}
                  />
                ) : activeEntry.tabId === 'm249' ? (
                  <TempestAegisPreview3D
                    reducedMotion={reducedMotion}
                    showDemoControls
                    showPerksSummary
                    onTriggerShotSound={onPlayTempestShotSound}
                    onTriggerKillSound={onPlayTempestKillSound}
                    onTriggerReloadPhaseSound={onPlayTempestReloadPhaseSound}
                    onTriggerInspectSound={onPlayTempestInspectSound}
                    onTriggerEmoteSound={onPlayTempestEmoteSound}
                  />
                ) : activeEntry.tabId === 'ak47' ? (
                  activeSpecialId === LEGENDARY_AK47_CHRISTMAS_ID ? (
                    <CandyCanePreview3D
                      reducedMotion={reducedMotion}
                      showDemoControls
                      onTriggerFireSound={onPlayFireSound}
                    />
                  ) : (
                    <InfernoPreview3D
                      reducedMotion={reducedMotion}
                      showDemoControls
                      onTriggerFireSound={onPlayFireSound}
                      onTriggerKillSound={onPlayInfernoKillSound}
                    />
                  )
                ) : activeEntry.tabId === 'katana' ? (
                  <SakuraKatanaPreview3D
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerSlashSound={onPlaySakuraSlashSound}
                    onTriggerKillSound={onPlaySakuraKillSound}
                  />
                ) : activeSpecialId === LEGENDARY_SNIPER_CHRISTMAS_ID ? (
                  <FrostbitePreview3D
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerFireSound={onPlayFrostbiteShotSound}
                    onTriggerKillSound={onPlayFrostbiteKillSound}
                    onTriggerScopeSound={onPlayFrostbiteScopeSound}
                  />
                ) : (
                  <VoidPiercerPreview3D
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerFireSound={onPlayVoidShotSound}
                    onTriggerKillSound={onPlayVoidKillSound}
                    onTriggerScopeSound={onPlayVoidScopeSound}
                  />
                )}
              </Suspense>
            )}

            {selectedChoice !== 'default' && activeEntry.tabId !== 'm249' && activeEntry.tabId !== 'shotgun' && specialItem && (
              <div className="skins-cosmetic-note">{specialItem.descriptionFa}</div>
            )}
            {selectedChoice === 'default' && (activeEntry.tabId === 'm249' || activeEntry.tabId === 'shotgun') && (
              <div className="mythic-perks-card is-muted" dir="rtl">
                <div className="mythic-perks-head">
                  <span>مزایای میتیک (غیرفعال روی نسخهٔ پیش‌فرض)</span>
                </div>
                <ul className="mythic-perks-list">
                  {(activeEntry.tabId === 'shotgun'
                    ? MYTHIC_SHOTGUN_PERK_SUMMARY_FA
                    : MYTHIC_PERK_SUMMARY_FA
                  )
                    .slice(0, 2)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
