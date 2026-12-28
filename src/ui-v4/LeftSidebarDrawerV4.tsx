import React, { Suspense, useLayoutEffect, useRef } from 'react';
import { COSMETIC_ITEMS } from '../game/cosmetics';
import { APP_CREATOR } from '../game/version';
import { useUiV3 } from '../ui-v3/UiV3Context';
import { lazyWithPreload } from '../utils/lazyWithPreload';
import {
  UI_V4_CHANGELOG,
  UI_V4_FULL_LABEL,
  UI_V4_STAGE_NOTICE_FA,
  type UiV4SidebarPanelId,
  type UiV4SidebarSwitchDirection,
} from './uiV4Store';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import { IconCloseV4, IconGiftV4, IconNewsV4, IconStatsV4 } from './icons';

const RedeemCodeSection = lazyWithPreload(() =>
  import('../components/RedeemCodeSection').then((m) => ({ default: m.RedeemCodeSection }))
);

interface LeftSidebarDrawerV4Props {
  panelId: UiV4SidebarPanelId | null;
  isOpen: boolean;
  switchDirection: UiV4SidebarSwitchDirection;
  switchSeq: number;
  currentMapNameFa: string;
  onClose: () => void;
}

const PANEL_META: Record<UiV4SidebarPanelId, { titleFa: string }> = {
  stats: { titleFa: 'پروفایل و آمار' },
  redeem: { titleFa: 'کد هدیه' },
  news: { titleFa: 'تغییرات نسخه و اخبار' },
};

export const LeftSidebarDrawerV4: React.FC<LeftSidebarDrawerV4Props> = React.memo(
  ({ panelId, isOpen, switchDirection, switchSeq, currentMapNameFa, onClose }) => {
    const { state, dispatch } = useUiV3();
    const bodyRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const staggerClass = isOpen ? ' uiv4-stagger-item' : '';

    useLayoutEffect(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
      const el = contentRef.current;
      if (!el) return;
      el.classList.remove('is-prep-down', 'is-prep-up');
      if (!isOpen || switchDirection === 'none' || switchSeq === 0 || state.reducedMotion) {
        return;
      }
      el.classList.add(switchDirection === 'down' ? 'is-prep-down' : 'is-prep-up');
      // Commit start offset (±14px, opacity 0) before releasing to GPU transition (0.22s)
      void el.offsetHeight;
      const rafId = window.requestAnimationFrame(() => {
        el.classList.remove('is-prep-down', 'is-prep-up');
      });
      return () => {
        window.cancelAnimationFrame(rafId);
        el.classList.remove('is-prep-down', 'is-prep-up');
      };
    }, [panelId, switchSeq, switchDirection, isOpen, state.reducedMotion]);

    const safeOwnedIds = Array.isArray(state.cosmeticsState?.ownedIds)
      ? state.cosmeticsState.ownedIds
      : [];
    const safeEquipped = state.cosmeticsState?.equipped;
    const totalCosmetics = COSMETIC_ITEMS.length;

    const activeTitle = panelId ? PANEL_META[panelId].titleFa : '';

    return (
      <section
        className={`uiv4-side-panel ${isOpen ? 'is-open' : ''}`}
        data-testid="uiv4-sidebar-panel"
        data-panel={panelId ?? 'none'}
        data-switch-dir={switchDirection}
        aria-hidden={!isOpen}
        inert={!isOpen}
        aria-label={activeTitle || 'پنل جانبی'}
      >
        <div className="uiv4-side-panel-header">
          <div className="uiv4-side-panel-title-wrap">
            {panelId === 'stats' && <IconStatsV4 size={16} className="uiv4-side-panel-icon" />}
            {panelId === 'redeem' && <IconGiftV4 size={16} className="uiv4-side-panel-icon" />}
            {panelId === 'news' && <IconNewsV4 size={16} className="uiv4-side-panel-icon" />}
            <h2 className="uiv4-side-panel-title">{activeTitle}</h2>
          </div>

          <button
            type="button"
            className="uiv4-side-panel-close"
            data-testid="uiv4-sidebar-panel-close"
            aria-label="بازگشت به انتخاب نقشه و سلاح‌ها"
            tabIndex={isOpen ? 0 : -1}
            onClick={onClose}
          >
            <span>بازگشت</span>
            <IconCloseV4 size={14} />
          </button>
        </div>

        <div className="uiv4-side-panel-body" ref={bodyRef}>
          <div
            className="uiv4-side-panel-content"
            ref={contentRef}
            data-testid="uiv4-sidebar-panel-content"
          >
          {panelId === 'stats' && (
            <SectionErrorBoundary sectionName="sidebar-stats">
              <div className="uiv4-stats-wrap" data-testid="uiv4-sidebar-stats-content">
                <div
                  className={`uiv4-profile-banner${staggerClass}`}
                  style={{ '--uiv4-stagger-i': 0 } as React.CSSProperties}
                >
                  <div className="uiv4-profile-avatar" aria-hidden="true">
                    <IconStatsV4 size={20} />
                  </div>
                  <div className="uiv4-profile-info">
                    <span className="uiv4-profile-label">بازیکن فعال</span>
                    <strong className="uiv4-profile-name">
                      <bdi>{state.onlinePlayerName?.trim() || 'سرباز خط مقدم'}</bdi>
                    </strong>
                  </div>
                  <span className="uiv4-alpha-badge">
                    <bdi dir="ltr">{UI_V4_FULL_LABEL}</bdi>
                  </span>
                </div>

                <div className="uiv4-stats-grid">
                  <div
                    className={`uiv4-stat-tile${staggerClass}`}
                    style={{ '--uiv4-stagger-i': 1 } as React.CSSProperties}
                  >
                    <span className="uiv4-stat-label">مجموع کیل‌ها</span>
                    <strong className="uiv4-stat-val">
                      <bdi dir="ltr">{state.cosmeticsState?.totalKillsTracked ?? 0}</bdi>
                    </strong>
                  </div>
                  <div
                    className={`uiv4-stat-tile${staggerClass}`}
                    style={{ '--uiv4-stagger-i': 2 } as React.CSSProperties}
                  >
                    <span className="uiv4-stat-label">مجموع بردها</span>
                    <strong className="uiv4-stat-val">
                      <bdi dir="ltr">{state.cosmeticsState?.totalWinsTracked ?? 0}</bdi>
                    </strong>
                  </div>
                  <div
                    className={`uiv4-stat-tile${staggerClass}`}
                    style={{ '--uiv4-stagger-i': 3 } as React.CSSProperties}
                  >
                    <span className="uiv4-stat-label">اسکین و آیتم‌ها</span>
                    <strong className="uiv4-stat-val">
                      <bdi dir="ltr">
                        {safeOwnedIds.length} / {totalCosmetics}
                      </bdi>
                    </strong>
                  </div>
                  <div
                    className={`uiv4-stat-tile${staggerClass}`}
                    style={{ '--uiv4-stagger-i': 4 } as React.CSSProperties}
                  >
                    <span className="uiv4-stat-label">اسپین موجود</span>
                    <strong className="uiv4-stat-val">
                      <bdi dir="ltr">{state.cosmeticsState?.spins ?? 0}</bdi>
                    </strong>
                  </div>
                </div>

                <div
                  className={`uiv4-stats-meta-box${staggerClass}`}
                  style={{ '--uiv4-stagger-i': 5 } as React.CSSProperties}
                >
                  <div className="uiv4-stats-meta-row">
                    <span className="uiv4-muted">نقشه انتخابی</span>
                    <span className="uiv4-stats-meta-val">{currentMapNameFa}</span>
                  </div>
                  <div className="uiv4-stats-meta-row">
                    <span className="uiv4-muted">مجموع چرخش‌های اسپین</span>
                    <span className="uiv4-stats-meta-val">
                      <bdi dir="ltr">{state.cosmeticsState?.totalSpins ?? 0}</bdi>
                    </span>
                  </div>
                </div>
              </div>
            </SectionErrorBoundary>
          )}

          {panelId === 'redeem' && (
            <SectionErrorBoundary sectionName="sidebar-redeem">
              <div
                className={`uiv4-sidebar-redeem-wrap${staggerClass}`}
                style={{ '--uiv4-stagger-i': 0 } as React.CSSProperties}
                data-testid="uiv4-sidebar-redeem-content"
              >
                {state.isOgMode ? (
                  <div className="uiv4-notice" role="status">
                    در حالت OG کلاسیک بخش کد هدیه و اسکین‌ها غیرفعال است.
                  </div>
                ) : (
                  <Suspense fallback={<div className="uiv4-muted">در حال بارگذاری...</div>}>
                    <RedeemCodeSection
                      ownedIds={safeOwnedIds}
                      equipped={safeEquipped}
                      reducedMotion={state.reducedMotion}
                      secretCharacterUnlocked={Boolean(state.cosmeticsState?.secretCharacterUnlocked)}
                      secretCharacterEquipped={Boolean(state.cosmeticsState?.secretCharacterEquipped)}
                      secretEnemySkinEnabled={Boolean(state.cosmeticsState?.secretEnemySkinEnabled)}
                      activeSecretSkinId={state.cosmeticsState?.activeSecretSkinId}
                      secretEnemySkinMode={state.cosmeticsState?.secretEnemySkinMode}
                      onUnlockSecretCharacter={() =>
                        dispatch({ type: 'UNLOCK_SECRET_CHARACTER' })
                      }
                      onSetSecretCharacterEquipped={(equipped) =>
                        dispatch({ type: 'SET_SECRET_CHARACTER_EQUIPPED', equipped })
                      }
                      onSetSecretEnemySkinEnabled={(enabled) =>
                        dispatch({ type: 'SET_SECRET_CHARACTER_ENEMY_SKIN', enabled })
                      }
                      onSetActiveSecretSkin={(skinId) =>
                        dispatch({ type: 'SET_ACTIVE_SECRET_SKIN', skinId })
                      }
                      onSetSecretEnemySkinMode={(mode) =>
                        dispatch({ type: 'SET_SECRET_ENEMY_SKIN_MODE', mode })
                      }
                      onUnlockReward={(rewardId) =>
                        dispatch({ type: 'UNLOCK_REDEEM_REWARD', rewardId })
                      }
                      onEquipReward={(rewardId) =>
                        dispatch({ type: 'EQUIP_REDEEM_REWARD', rewardId })
                      }
                      onPlayRevealSound={(rarity) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'reveal', arg: rarity })
                      }
                      onPlayFireSound={() => dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'ak' })}
                      onPlayInfernoKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'infernoKill', arg: hs })
                      }
                      onPlayVoidShotSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'voidShot' })
                      }
                      onPlayVoidKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'voidKill', arg: hs })
                      }
                      onPlayVoidScopeSound={(entering) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'voidScope', arg: entering })
                      }
                      onPlayTempestShotSound={(heat01) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'tempestShot', arg: heat01 })
                      }
                      onPlayTempestKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'tempestKill', arg: hs })
                      }
                      onPlayTempestReloadPhaseSound={(phase) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'tempestReload', arg: phase })
                      }
                      onPlayTempestInspectSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'tempestInspect' })
                      }
                      onPlayTempestEmoteSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'tempestEmote' })
                      }
                      onPlayEclipseShotSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseShot' })
                      }
                      onPlayEclipseKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseKill', arg: hs })
                      }
                      onPlayEclipseReloadPhaseSound={(phase) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseReload', arg: phase })
                      }
                      onPlayEclipseSightSound={(entering) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseSight', arg: entering })
                      }
                      onPlayEclipseInspectSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseInspect' })
                      }
                      onPlayEclipseEmoteSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'eclipseEmote' })
                      }
                      onPlaySakuraSlashSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'sakuraSlash' })
                      }
                      onPlaySakuraKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'sakuraKill', arg: hs })
                      }
                      onPlayNovaRpgLaunchSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'novaRpgLaunch' })
                      }
                      onPlayNovaRpgExplosionSound={() =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'novaRpgExplosion' })
                      }
                      onPlayNovaRpgKillSound={(hs) =>
                        dispatch({ type: 'PLAY_REDEEM_SFX', sfx: 'novaRpgKill', arg: hs })
                      }
                    />
                  </Suspense>
                )}
              </div>
            </SectionErrorBoundary>
          )}

          {panelId === 'news' && (
            <SectionErrorBoundary sectionName="sidebar-news">
              <div className="uiv4-news-wrap" data-testid="uiv4-sidebar-news-content">
                <div
                  className={`uiv4-news-head-card${staggerClass}`}
                  style={{ '--uiv4-stagger-i': 0 } as React.CSSProperties}
                >
                  <div className="uiv4-news-head-top">
                    <span className="uiv4-alpha-badge">
                      <bdi dir="ltr">{UI_V4_FULL_LABEL}</bdi>
                    </span>
                    <span className="uiv4-muted">
                      نسخهٔ بازی: <bdi dir="ltr">{state.appVersion}</bdi>
                    </span>
                  </div>
                  <p className="uiv4-news-notice">{UI_V4_STAGE_NOTICE_FA}</p>
                  <div className="uiv4-news-meta">
                    <span>
                      سازنده: <bdi dir="ltr">{APP_CREATOR}</bdi>
                    </span>
                    <span className="uiv4-sep" aria-hidden="true">·</span>
                    <bdi dir="ltr">{state.buildDate}</bdi>
                  </div>
                </div>

                {UI_V4_CHANGELOG.map((entry, entryIdx) => (
                  <div
                    key={entry.appVersion ? `${entry.appVersion}-${entry.label}` : entry.label}
                    style={{ '--uiv4-stagger-i': entryIdx + 1 } as React.CSSProperties}
                    className={`uiv4-news-entry${staggerClass}${entryIdx === 0 ? ' is-latest' : ''}`}
                    data-testid={entry.appVersion ? `uiv4-news-entry-${entry.appVersion}` : undefined}
                  >
                    <div className="uiv4-news-ver-row">
                      <span className="uiv4-changelog-ver">
                        {entry.appVersion ? (
                          <>
                            نسخه <bdi dir="ltr">{entry.appVersion}</bdi>
                          </>
                        ) : (
                          <bdi dir="ltr">UI 4 · {entry.label}</bdi>
                        )}
                      </span>
                      {entryIdx === 0 && <span className="uiv4-news-latest-tag">جدید</span>}
                    </div>
                    {entry.sections && entry.sections.length > 0 ? (
                      <div className="uiv4-news-categories" data-testid="uiv4-news-categories">
                        {entry.sections.map((section) => (
                          <div
                            key={section.category}
                            className={`uiv4-news-cat-card is-cat-${section.category}`}
                            data-testid={`uiv4-news-cat-${section.category}`}
                          >
                            <div className="uiv4-news-cat-head">
                              <span className={`uiv4-news-cat-tag is-cat-${section.category}`}>
                                {section.category === 'fixes' && (
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                    <path d="m9 12 2 2 4-4" />
                                  </svg>
                                )}
                                {section.category === 'ui' && (
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect x="3" y="3" width="18" height="18" rx="2" />
                                    <path d="M3 9h18" />
                                    <path d="M9 21V9" />
                                  </svg>
                                )}
                                {section.category === 'features' && (
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 3v18" />
                                    <path d="M3 12h18" />
                                  </svg>
                                )}
                                <span>{section.titleFa}</span>
                              </span>
                              <span className="uiv4-news-cat-en" dir="ltr">
                                {section.badgeEn}
                              </span>
                            </div>
                            <ul className="uiv4-changelog-list">
                              {section.itemsFa.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <ul className="uiv4-changelog-list">
                        {entry.itemsFa.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </SectionErrorBoundary>
          )}
          </div>
        </div>
      </section>
    );
  }
);
