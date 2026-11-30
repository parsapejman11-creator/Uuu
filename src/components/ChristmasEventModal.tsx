import React, { useEffect, useMemo } from 'react';
import {
  EPIC_M249_SAKURA_CRIMSON_HEX,
  EPIC_M249_SAKURA_ID,
  EPIC_M249_SAKURA_IMAGE_URL,
  EPIC_M249_SAKURA_PINK_HEX,
  getChristmasEventView,
  type ChristmasEventMissionId,
  type ChristmasEventState,
} from '../game/christmasEvent';

export interface ChristmasEventModalProps {
  eventState: ChristmasEventState;
  ownedIds: readonly string[];
  equippedM249Skin: string | null;
  onClaimMission: (missionId: ChristmasEventMissionId) => void;
  onClaimGrandReward: (adminPreview?: boolean) => void;
  onEquipSakuraM249: () => void;
  onPlayAnimeSfx: (context: 'select' | 'equip' | 'reload') => void;
  onOpenRedeemDrawer: () => void;
  onClose: () => void;
}

export const ChristmasEventModal: React.FC<ChristmasEventModalProps> = React.memo(({
  eventState,
  ownedIds,
  equippedM249Skin,
  onClaimMission,
  onClaimGrandReward,
  onEquipSakuraM249,
  onPlayAnimeSfx,
  onOpenRedeemDrawer,
  onClose,
}) => {
  const view = useMemo(
    () => getChristmasEventView(eventState, ownedIds),
    [eventState, ownedIds]
  );

  const isOwned = view.grandRewardClaimed || ownedIds.includes(EPIC_M249_SAKURA_ID);
  const isEquipped = equippedM249Skin === EPIC_M249_SAKURA_ID;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="uiv4-xmas-event-backdrop"
      data-testid="xmas-event-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="uiv4-xmas-event-modal"
        data-testid="xmas-event-modal"
        role="dialog"
        aria-modal="true"
        aria-label="رویداد و جوایز کریسمس"
        dir="rtl"
      >
        {/* Festive Pine & Ruby Header */}
        <header className="uiv4-xmas-event-header">
          <div className="uiv4-xmas-event-title-group">
            <span className="uiv4-xmas-event-crest" aria-hidden="true">🎁</span>
            <div>
              <h2 className="uiv4-xmas-event-title">رویداد و جوایز کریسمس</h2>
              <p className="uiv4-xmas-event-sub">
                ماموریت‌های زمستانی را کامل کنید و اسکین اپیک تیربار M249 را دریافت کنید
              </p>
            </div>
          </div>

          <div className="uiv4-xmas-event-head-actions">
            <button
              type="button"
              className="uiv4-xmas-event-redeem-link"
              data-testid="xmas-event-open-redeem"
              onClick={onOpenRedeemDrawer}
            >
              کد هدیه
            </button>
            <button
              type="button"
              className="uiv4-xmas-event-close-btn"
              data-testid="xmas-event-close"
              aria-label="بستن پنجره رویداد کریسمس"
              onClick={onClose}
            >
              بستن ✕
            </button>
          </div>
        </header>

        {/* Clean 2-Column Content (Zero Blur, GPU-Only) */}
        <div className="uiv4-xmas-event-grid">
          {/* Missions Column */}
          <div className="uiv4-xmas-event-missions" data-testid="xmas-event-missions-list">
            <div className="uiv4-xmas-event-section-bar">
              <span className="uiv4-xmas-event-section-label">❄ ماموریت‌های کریسمسی</span>
              <span className="uiv4-xmas-event-counter" dir="ltr">
                {view.completedCount} / {view.totalCount}
              </span>
            </div>

            {view.missions.map((m) => (
              <article
                key={m.id}
                data-testid={`xmas-mission-card-${m.id}`}
                className={`uiv4-xmas-mission-card${m.canClaim ? ' is-ready' : ''}${m.claimed ? ' is-claimed' : ''}`}
              >
                <div className="uiv4-xmas-mission-top">
                  <div>
                    <h3 className="uiv4-xmas-mission-title">{m.titleFa}</h3>
                    <p className="uiv4-xmas-mission-desc">{m.descFa}</p>
                  </div>
                  <span className="uiv4-xmas-mission-ratio" dir="ltr">
                    {m.current}/{m.target}
                  </span>
                </div>

                <div
                  className="uiv4-xmas-progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={m.target}
                  aria-valuenow={m.current}
                  aria-label={m.titleFa}
                >
                  <span
                    className="uiv4-xmas-progress-fill"
                    style={{ transform: `scaleX(${m.pct / 100})` }}
                  />
                </div>

                <div className="uiv4-xmas-mission-foot">
                  <span className="uiv4-xmas-mission-reward">
                    پاداش: <bdi dir="ltr">+{m.rewardSpins}</bdi> اسپین رایگان
                  </span>

                  {m.claimed ? (
                    <span
                      className="uiv4-xmas-status-done"
                      data-testid={`xmas-mission-done-${m.id}`}
                    >
                      ✓ دریافت شد
                    </span>
                  ) : m.canClaim ? (
                    <button
                      type="button"
                      className="uiv4-xmas-claim-btn"
                      data-testid={`xmas-mission-claim-${m.id}`}
                      onClick={() => onClaimMission(m.id)}
                    >
                      دریافت جایزه
                    </button>
                  ) : (
                    <span className="uiv4-xmas-status-pending">در حال انجام</span>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Grand Gift Reward Column — Epic M249: Sakura Crimson */}
          <aside className="uiv4-xmas-grand-card" data-testid="xmas-grand-reward-card">
            <div className="uiv4-xmas-grand-top">
              <span className="uiv4-xmas-grand-kicker">★ جایزه اصلی بخش کادوها</span>
              <span className="uiv4-xmas-epic-badge">اپیک · EPIC</span>
            </div>

            <div className="uiv4-xmas-grand-media">
              <img
                src={EPIC_M249_SAKURA_IMAGE_URL}
                alt="طرح ساکورا برای اسکین اپیک M249"
                className="uiv4-xmas-grand-img"
                data-testid="xmas-grand-sakura-img"
              />
              <div className="uiv4-xmas-grand-media-tag">
                <span>تیربار صدتیر LMG · M249</span>
              </div>
            </div>

            <div className="uiv4-xmas-grand-info">
              <div className="uiv4-xmas-grand-name-row">
                <strong className="uiv4-xmas-grand-name">M249 ساکورا کریمسون</strong>
                <span className="uiv4-xmas-grand-en" dir="ltr">M249: Sakura Crimson</span>
              </div>
              <p className="uiv4-xmas-grand-desc">
                بدنه زرشکی تیره و صورتی پاستلی با جزئیات نقره‌ای، طرح ساکورا روی بدنه و جعبه مهمات صدتیر و افکت صوتی انیمه‌ای هنگام انتخاب و ریلود.
              </p>

              <div className="uiv4-xmas-palette-row">
                <span className="uiv4-xmas-swatch" style={{ backgroundColor: EPIC_M249_SAKURA_CRIMSON_HEX }} title="زرشکی تیره" />
                <span className="uiv4-xmas-swatch" style={{ backgroundColor: EPIC_M249_SAKURA_PINK_HEX }} title="صورتی پاستلی" />
                <span className="uiv4-xmas-swatch" style={{ backgroundColor: '#16181f' }} title="مشکی مات" />
                <span className="uiv4-xmas-swatch" style={{ backgroundColor: '#d4dbe6' }} title="نقره‌ای" />
                <button
                  type="button"
                  className="uiv4-xmas-sfx-btn"
                  data-testid="xmas-event-test-anime-sfx"
                  onClick={() => onPlayAnimeSfx('select')}
                >
                  ✿ تست صدای انیمه‌ای
                </button>
              </div>
            </div>

            <div className="uiv4-xmas-grand-actions">
              {isEquipped ? (
                <button
                  type="button"
                  className="uiv4-xmas-grand-btn is-done"
                  data-testid="xmas-grand-equipped-btn"
                  disabled
                >
                  ✓ روی تیربار M249 تجهیز شده است
                </button>
              ) : isOwned ? (
                <button
                  type="button"
                  className="uiv4-xmas-grand-btn is-equip"
                  data-testid="xmas-grand-equip-btn"
                  onClick={onEquipSakuraM249}
                >
                  تجهیز روی تیربار M249
                </button>
              ) : view.grandRewardUnlocked ? (
                <button
                  type="button"
                  className="uiv4-xmas-grand-btn is-claim"
                  data-testid="xmas-grand-claim-btn"
                  onClick={() => onClaimGrandReward(false)}
                >
                  🎁 دریافت جایزه اسکین اپیک M249
                </button>
              ) : (
                <div className="uiv4-xmas-grand-locked-stack">
                  <span className="uiv4-xmas-grand-lock-hint">
                    حداقل ۱ ماموریت کریسمسی را کامل کنید تا جایزه باز شود
                  </span>
                  <button
                    type="button"
                    className="uiv4-xmas-grand-btn is-claim"
                    data-testid="xmas-grand-admin-claim-btn"
                    onClick={() => onClaimGrandReward(true)}
                  >
                    🎁 دریافت جایزه (پیش‌نمایش ادمین)
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
});
