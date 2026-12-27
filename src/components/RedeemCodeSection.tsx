import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  COSMETIC_ITEM_BY_ID,
  CosmeticsState,
  LEGENDARY_AK47_ID,
  LEGENDARY_KATANA_ID,
  LEGENDARY_RPG_ID,
  LEGENDARY_SNIPER_ID,
  MYTHIC_M249_ID,
  MYTHIC_SHOTGUN_ID,
  SECRET_CHARACTER_LABEL_FA,
  loadCosmeticsState,
} from '../game/cosmetics';
import {
  ALLOWED_REDEEM_REWARD_IDS,
  RedeemLockoutState,
  RedeemRewardId,
  createInitialRedeemLockoutState,
  getRedeemLockoutRemainingMs,
  loadRedeemLockoutState,
  normalizeRedeemCode,
  recordRedeemFailure,
  saveRedeemLockoutState,
  verifyRedeemCodeServer,
} from '../game/redeem';

const InfernoPreview3D = lazy(() =>
  import('./InfernoPreview3D').then((m) => ({ default: m.InfernoPreview3D }))
);

const VoidPiercerPreview3D = lazy(() =>
  import('./VoidPiercerPreview3D').then((m) => ({ default: m.VoidPiercerPreview3D }))
);

const TempestAegisPreview3D = lazy(() =>
  import('./TempestAegisPreview3D').then((m) => ({ default: m.TempestAegisPreview3D }))
);

const EclipseBreacherPreview3D = lazy(() =>
  import('./EclipseBreacherPreview3D').then((m) => ({ default: m.EclipseBreacherPreview3D }))
);

const SakuraKatanaPreview3D = lazy(() =>
  import('./SakuraKatanaPreview3D').then((m) => ({ default: m.SakuraKatanaPreview3D }))
);

const NovaDragonRpgPreview3D = lazy(() =>
  import('./NovaDragonRpgPreview3D').then((m) => ({ default: m.NovaDragonRpgPreview3D }))
);

const SecretCharacterPreview3D = lazy(() =>
  import('./SecretCharacterPreview3D').then((m) => ({ default: m.SecretCharacterPreview3D }))
);

export const SECRET_CHARACTER_ACTION_EVENT = 'bodycam:secret-character-action';

interface RedeemCodeSectionProps {
  ownedIds: string[];
  equipped: CosmeticsState['equipped'];
  reducedMotion: boolean;
  secretCharacterUnlocked?: boolean;
  secretCharacterEquipped?: boolean;
  secretEnemySkinEnabled?: boolean;
  onUnlockSecretCharacter?: () => void;
  onSetSecretCharacterEquipped?: (equipped: boolean) => void;
  onSetSecretEnemySkinEnabled?: (enabled: boolean) => void;
  onUnlockReward: (rewardId: RedeemRewardId) => void;
  onEquipReward: (rewardId: RedeemRewardId) => void;
  onPlayRevealSound: (rarity?: 'legendary' | 'mythic') => void;
  onPlayFireSound: () => void;
  onPlayInfernoKillSound: (headshot: boolean) => void;
  onPlayVoidShotSound: () => void;
  onPlayVoidKillSound: (headshot: boolean) => void;
  onPlayVoidScopeSound: (entering: boolean) => void;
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
  onPlayNovaRpgLaunchSound?: () => void;
  onPlayNovaRpgExplosionSound?: () => void;
  onPlayNovaRpgKillSound?: (headshot: boolean) => void;
}

const SPARK_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

export const RedeemCodeSection: React.FC<RedeemCodeSectionProps> = ({
  ownedIds,
  equipped,
  reducedMotion,
  secretCharacterUnlocked,
  secretCharacterEquipped,
  secretEnemySkinEnabled,
  onUnlockSecretCharacter,
  onSetSecretCharacterEquipped,
  onSetSecretEnemySkinEnabled,
  onUnlockReward,
  onEquipReward,
  onPlayRevealSound,
  onPlayFireSound,
  onPlayInfernoKillSound,
  onPlayVoidShotSound,
  onPlayVoidKillSound,
  onPlayVoidScopeSound,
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
  onPlayNovaRpgLaunchSound,
  onPlayNovaRpgExplosionSound,
  onPlayNovaRpgKillSound,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'info' | 'success'; text: string } | null>(null);
  const [lockoutState, setLockoutState] = useState<RedeemLockoutState>(() => loadRedeemLockoutState());
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.ceil(getRedeemLockoutRemainingMs(loadRedeemLockoutState()) / 1000)
  );
  const [revealedRewardId, setRevealedRewardId] = useState<RedeemRewardId | null>(null);
  const [showSecretCharReveal, setShowSecretCharReveal] = useState(false);
  const [localSecretState, setLocalSecretState] = useState<{
    unlocked: boolean;
    equipped: boolean;
    enemySkin: boolean;
  }>(() => {
    const saved = loadCosmeticsState();
    return {
      unlocked: saved.secretCharacterUnlocked === true,
      equipped: saved.secretCharacterUnlocked === true && saved.secretCharacterEquipped === true,
      enemySkin: saved.secretCharacterUnlocked === true && saved.secretEnemySkinEnabled === true,
    };
  });
  const mountedRef = useRef(true);

  const isSecretUnlocked =
    secretCharacterUnlocked !== undefined ? secretCharacterUnlocked : localSecretState.unlocked;
  const isSecretEquipped =
    secretCharacterEquipped !== undefined ? secretCharacterEquipped : localSecretState.equipped;
  const isSecretEnemySkin =
    isSecretUnlocked &&
    (secretEnemySkinEnabled !== undefined ? secretEnemySkinEnabled : localSecretState.enemySkin);

  const triggerUnlockSecretCharacter = () => {
    setLocalSecretState((prev) => ({ ...prev, unlocked: true }));
    if (onUnlockSecretCharacter) {
      onUnlockSecretCharacter();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SECRET_CHARACTER_ACTION_EVENT, { detail: { type: 'unlock' } }));
    }
  };

  const triggerSetSecretCharacterEquipped = (nextEquipped: boolean) => {
    setLocalSecretState((prev) => ({ ...prev, unlocked: true, equipped: nextEquipped }));
    if (onSetSecretCharacterEquipped) {
      onSetSecretCharacterEquipped(nextEquipped);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SECRET_CHARACTER_ACTION_EVENT, {
          detail: { type: 'equip', equipped: nextEquipped },
        })
      );
    }
  };

  const triggerSetSecretEnemySkinEnabled = (nextEnabled: boolean) => {
    setLocalSecretState((prev) => ({ ...prev, unlocked: true, enemySkin: nextEnabled }));
    if (onSetSecretEnemySkinEnabled) {
      onSetSecretEnemySkinEnabled(nextEnabled);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SECRET_CHARACTER_ACTION_EVENT, {
          detail: { type: 'enemy_skin', enabled: nextEnabled },
        })
      );
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Tick 1-minute lockout countdown while locked
  useEffect(() => {
    const remMs = getRedeemLockoutRemainingMs(lockoutState);
    if (remMs <= 0) {
      setRemainingSec(0);
      return;
    }
    setRemainingSec(Math.ceil(remMs / 1000));
    const timer = window.setInterval(() => {
      const nextRem = getRedeemLockoutRemainingMs(lockoutState, Date.now());
      if (nextRem <= 0) {
        const reset = createInitialRedeemLockoutState();
        saveRedeemLockoutState(reset);
        setLockoutState(reset);
        setRemainingSec(0);
        setFeedback((prev) => (prev?.tone === 'error' ? null : prev));
        window.clearInterval(timer);
      } else {
        setRemainingSec(Math.ceil(nextRem / 1000));
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutState]);

  const isLocked = remainingSec > 0;
  const safeOwnedIds = Array.isArray(ownedIds) ? ownedIds : [];
  const safeEquipped =
    equipped && typeof equipped === 'object' ? equipped : ({} as Partial<CosmeticsState['equipped']>);
  const allowedRewardList = Array.from(ALLOWED_REDEEM_REWARD_IDS);
  const ownedRewardsCount = allowedRewardList.filter((id) => safeOwnedIds.includes(id)).length;
  const allRewardsOwned = ownedRewardsCount >= ALLOWED_REDEEM_REWARD_IDS.size;

  const revealedItem = revealedRewardId ? COSMETIC_ITEM_BY_ID.get(revealedRewardId) : undefined;
  const isRevealedVoid = revealedRewardId === LEGENDARY_SNIPER_ID;
  const isRevealedKatana = revealedRewardId === LEGENDARY_KATANA_ID;
  const isRevealedNovaRpg = revealedRewardId === LEGENDARY_RPG_ID;
  const isRevealedM249Mythic = revealedRewardId === MYTHIC_M249_ID;
  const isRevealedShotgunMythic = revealedRewardId === MYTHIC_SHOTGUN_ID;
  const isRevealedMythic = isRevealedM249Mythic || isRevealedShotgunMythic;
  const isRevealedEquipped =
    revealedRewardId === MYTHIC_SHOTGUN_ID
      ? safeEquipped.shotgun_skin === MYTHIC_SHOTGUN_ID
      : revealedRewardId === MYTHIC_M249_ID
        ? safeEquipped.m249_skin === MYTHIC_M249_ID
        : revealedRewardId === LEGENDARY_RPG_ID
          ? safeEquipped.rpg_skin === LEGENDARY_RPG_ID
          : revealedRewardId === LEGENDARY_KATANA_ID
            ? safeEquipped.katana_skin === LEGENDARY_KATANA_ID
            : revealedRewardId === LEGENDARY_SNIPER_ID
              ? safeEquipped.sniper_skin === LEGENDARY_SNIPER_ID
              : revealedRewardId === LEGENDARY_AK47_ID
                ? safeEquipped.ak47_skin === LEGENDARY_AK47_ID
                : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || isLocked) return;

    const normalized = normalizeRedeemCode(codeInput);
    if (!normalized) {
      setFeedback({ tone: 'error', text: 'لطفاً کد را وارد کنید.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    const result = await verifyRedeemCodeServer(normalized);
    if (!mountedRef.current) return;

    setSubmitting(false);

    if (result.status === 'secret_character') {
      // Never persist or retain the entered code
      setCodeInput('');
      const cleared = createInitialRedeemLockoutState();
      saveRedeemLockoutState(cleared);
      setLockoutState(cleared);
      setRemainingSec(0);

      if (isSecretUnlocked) {
        setFeedback({ tone: 'info', text: 'این کد قبلاً فعال شده است' });
        return;
      }

      triggerUnlockSecretCharacter();
      onPlayRevealSound('legendary');
      setFeedback({ tone: 'success', text: 'کاراکتر جدید باز شد!' });
      setShowSecretCharReveal(true);
      return;
    }

    if (result.status === 'ok') {
      // Never persist or retain the entered code
      setCodeInput('');
      const cleared = createInitialRedeemLockoutState();
      saveRedeemLockoutState(cleared);
      setLockoutState(cleared);
      setRemainingSec(0);

      if (safeOwnedIds.includes(result.rewardId)) {
        setFeedback({ tone: 'info', text: 'قبلاً باز شده' });
        return;
      }

      onUnlockReward(result.rewardId);
      onPlayRevealSound(
        result.rewardId === MYTHIC_M249_ID || result.rewardId === MYTHIC_SHOTGUN_ID ? 'mythic' : 'legendary'
      );
      const itemLabel = COSMETIC_ITEM_BY_ID.get(result.rewardId)?.nameFa ?? 'اسکین ویژه';
      setFeedback({ tone: 'success', text: `${itemLabel} به کلکسیون اضافه شد.` });
      setRevealedRewardId(result.rewardId);
      return;
    }

    if (result.status === 'unavailable') {
      setFeedback({ tone: 'error', text: 'بررسی کد در حال حاضر در دسترس نیست.' });
      return;
    }

    const { nextState, lockedNow, attemptsRemaining } = recordRedeemFailure(lockoutState, Date.now());
    saveRedeemLockoutState(nextState);
    setLockoutState(nextState);

    if (lockedNow) {
      const secs = Math.ceil(getRedeemLockoutRemainingMs(nextState) / 1000);
      setRemainingSec(secs);
      setCodeInput('');
      setFeedback({
        tone: 'error',
        text: `۵ تلاش اشتباه انجام شد. کادر به مدت ${secs} ثانیه قفل شد.`,
      });
    } else {
      setFeedback({
        tone: 'error',
        text: `کد اشتباه است (${attemptsRemaining} تلاش باقی‌مانده).`,
      });
    }
  };

  return (
    <>
      <section className="redeem-settings-card" dir="rtl" aria-label="کد ردیم" data-testid="redeem-settings-card">
        <div className="redeem-card-head">
          <label htmlFor="redeem-code-input" className="redeem-card-title">
            کد ردیم
          </label>
          {ownedRewardsCount > 0 && (
            <span className="redeem-owned-tag" data-testid="redeem-owned-tag">
              {allRewardsOwned
                ? 'همه اسکین‌های ویژه باز شده'
                : `${ownedRewardsCount}/${ALLOWED_REDEEM_REWARD_IDS.size} باز شده`}
            </span>
          )}
        </div>

        <form className="redeem-form-row" onSubmit={handleSubmit}>
          <input
            id="redeem-code-input"
            data-testid="redeem-code-input"
            type="text"
            className="redeem-code-input"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder={isLocked ? `قفل شده (${remainingSec} ثانیه)` : 'کد را وارد کنید...'}
            disabled={submitting || isLocked}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={96}
            aria-label="کد ردیم"
          />
          <button
            type="submit"
            className="redeem-submit-btn"
            data-testid="redeem-submit-btn"
            disabled={submitting || isLocked}
          >
            {submitting ? '...' : 'ثبت'}
          </button>
        </form>

        {isLocked ? (
          <div className="redeem-feedback tone-error" role="status" data-testid="redeem-feedback">
            تعداد تلاش‌های اشتباه بیش از حد بود. تا {remainingSec} ثانیه دیگر دوباره امتحان کنید.
          </div>
        ) : feedback ? (
          <div className={`redeem-feedback tone-${feedback.tone}`} role="status" data-testid="redeem-feedback">
            {feedback.text}
          </div>
        ) : null}

        {isSecretUnlocked && (
          <div
            data-testid="secret-character-selector-card"
            style={{
              marginTop: '10px',
              padding: '10px 12px',
              borderRadius: '10px',
              border: isSecretEquipped
                ? '1px solid rgba(45, 212, 191, 0.55)'
                : '1px solid rgba(148, 163, 184, 0.25)',
              background: isSecretEquipped
                ? 'rgba(13, 148, 136, 0.14)'
                : 'rgba(15, 23, 42, 0.55)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#f1f5f9' }}>
                {SECRET_CHARACTER_LABEL_FA}
              </span>
              <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                {isSecretEquipped
                  ? 'فعال برای منوی اصلی و حالت آفلاین/تمرین'
                  : 'کاراکتر پیش‌فرض فعال است (فقط منو و آفلاین/تمرین)'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                data-testid="btn-secret-char-preview"
                onClick={() => setShowSecretCharReveal(true)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  background: 'rgba(30, 41, 59, 0.85)',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                پیش‌نمایش
              </button>
              <button
                type="button"
                data-testid="btn-secret-char-toggle-equip"
                onClick={() => triggerSetSecretCharacterEquipped(!isSecretEquipped)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '8px',
                  border: isSecretEquipped
                    ? '1px solid rgba(248, 113, 113, 0.45)'
                    : '1px solid rgba(45, 212, 191, 0.55)',
                  background: isSecretEquipped
                    ? 'rgba(127, 29, 29, 0.55)'
                    : 'rgba(15, 118, 110, 0.85)',
                  color: '#f8fafc',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isSecretEquipped ? 'بازگشت به پیش‌فرض' : 'انتخاب کاراکتر'}
              </button>
            </div>
            <button
              type="button"
              data-testid="btn-secret-char-enemy-skin-toggle"
              aria-pressed={isSecretEnemySkin}
              onClick={() => triggerSetSecretEnemySkinEnabled(!isSecretEnemySkin)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '7px 10px',
                borderRadius: '8px',
                border: isSecretEnemySkin
                  ? '1px solid rgba(45, 212, 191, 0.65)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
                background: isSecretEnemySkin
                  ? 'rgba(13, 148, 136, 0.2)'
                  : 'rgba(15, 23, 42, 0.65)',
                color: '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>اعمال اسکین مخفی روی دشمنان (حالت آفلاین)</span>
              <span
                dir="ltr"
                style={{
                  padding: '2px 7px',
                  borderRadius: '999px',
                  fontSize: '10px',
                  fontWeight: 800,
                  background: isSecretEnemySkin ? '#14b8a6' : 'rgba(148, 163, 184, 0.22)',
                  color: isSecretEnemySkin ? '#042f2e' : '#cbd5e1',
                }}
              >
                {isSecretEnemySkin ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        )}
      </section>

      {showSecretCharReveal &&
        isSecretUnlocked &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="redeem-reveal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={SECRET_CHARACTER_LABEL_FA}
            data-testid="secret-character-reveal-overlay"
            dir="rtl"
            style={{ zIndex: 9999 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSecretCharReveal(false);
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
                  <SecretCharacterPreview3D compact reducedMotion={reducedMotion} />
                </Suspense>
              </div>
              <button
                type="button"
                data-testid="btn-secret-char-modal-enemy-skin-toggle"
                aria-pressed={isSecretEnemySkin}
                onClick={() => triggerSetSecretEnemySkinEnabled(!isSecretEnemySkin)}
                style={{
                  width: '100%',
                  marginTop: '10px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: isSecretEnemySkin
                    ? '1px solid rgba(45, 212, 191, 0.65)'
                    : '1px solid rgba(148, 163, 184, 0.28)',
                  background: isSecretEnemySkin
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
                    background: isSecretEnemySkin ? '#14b8a6' : 'rgba(148, 163, 184, 0.22)',
                    color: isSecretEnemySkin ? '#042f2e' : '#cbd5e1',
                  }}
                >
                  {isSecretEnemySkin ? 'ON' : 'OFF'}
                </span>
              </button>
              <div className="redeem-reveal-actions">
                <button
                  type="button"
                  className="spin-equip-btn primary"
                  data-testid="btn-secret-char-modal-equip"
                  onClick={() => {
                    triggerSetSecretCharacterEquipped(!isSecretEquipped);
                  }}
                >
                  {isSecretEquipped ? 'بازگشت به پیش‌فرض' : 'انتخاب کاراکتر'}
                </button>
                <button
                  type="button"
                  className="spin-close-reveal-btn"
                  data-testid="btn-secret-char-modal-close"
                  onClick={() => setShowSecretCharReveal(false)}
                >
                  ادامه
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {revealedRewardId && (
        <div
          className="redeem-reveal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            isRevealedShotgunMythic
              ? 'باز شدن اسکین میتیک شاتگان SPAS-12'
              : isRevealedM249Mythic
                ? 'باز شدن اسکین میتیک M249'
                : isRevealedNovaRpg
                  ? 'باز شدن اسکین لجندری آرپی‌جی'
                  : isRevealedKatana
                    ? 'باز شدن اسکین لجندری کاتانا'
                    : isRevealedVoid
                      ? 'باز شدن اسکین لجندری اسنایپ'
                      : 'باز شدن اسکین لجندری AK-47'
          }
          data-testid="redeem-reveal-overlay"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRevealedRewardId(null);
          }}
        >
          <div
            className={`redeem-reveal-card${
              isRevealedShotgunMythic
                ? ' theme-mythic theme-mythic-eclipse'
                : isRevealedM249Mythic
                  ? ' theme-mythic'
                  : isRevealedVoid
                    ? ' theme-void'
                    : ''
            }`}
          >
            <div
              className={`redeem-gold-aura${
                isRevealedShotgunMythic
                  ? ' is-mythic is-eclipse'
                  : isRevealedM249Mythic
                    ? ' is-mythic'
                    : isRevealedVoid
                      ? ' is-void'
                      : ''
              }`}
              aria-hidden="true"
            />
            {!reducedMotion && (
              <div
                className={`spin-spark-burst ${isRevealedMythic ? 'rarity-mythic' : 'rarity-legendary'}`}
                aria-hidden="true"
              >
                {SPARK_ANGLES.map((ang, idx) => (
                  <span
                    key={ang}
                    className="spin-spark-dot"
                    style={
                      {
                        '--ang': `${ang}deg`,
                        '--dist': `${76 + (idx % 3) * 18}px`,
                        background: isRevealedShotgunMythic
                          ? idx % 3 === 0
                            ? '#f59e0b'
                            : idx % 3 === 1
                              ? '#fef08a'
                              : '#38bdf8'
                          : isRevealedM249Mythic
                            ? idx % 3 === 0
                              ? '#ff2a55'
                              : idx % 3 === 1
                                ? '#ffffff'
                                : '#38bdf8'
                            : isRevealedNovaRpg
                              ? idx % 3 === 0
                                ? '#10b981'
                                : idx % 3 === 1
                                  ? '#fbbf24'
                                  : '#34d399'
                              : isRevealedKatana
                                ? idx % 2 === 0
                                  ? '#f472b6'
                                  : '#fde68a'
                                : isRevealedVoid
                                  ? idx % 2 === 0
                                    ? '#22d3ee'
                                    : '#a855f7'
                                  : undefined,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div
              className={`redeem-reveal-kicker${
                isRevealedShotgunMythic
                  ? ' is-mythic is-eclipse'
                  : isRevealedM249Mythic
                    ? ' is-mythic'
                    : isRevealedVoid
                      ? ' is-void'
                      : ''
              }`}
              dir="ltr"
            >
              {isRevealedShotgunMythic
                ? '☀ MYTHIC SPAS-12 ☀'
                : isRevealedM249Mythic
                  ? '✧ MYTHIC M249 ✧'
                  : isRevealedNovaRpg
                    ? '❖ LEGENDARY RPG-7V ❖'
                    : isRevealedKatana
                      ? '✿ LEGENDARY KATANA ✿'
                      : isRevealedVoid
                        ? '◈ LEGENDARY SNIPER ◈'
                        : '✦ LEGENDARY ✦'}
            </div>
            <h3 className="redeem-reveal-title">
              {revealedItem?.nameFa ??
                (isRevealedShotgunMythic
                  ? 'SPAS-12 اکلیپس بریچر'
                  : isRevealedM249Mythic
                    ? 'M249 تمپست ایجیس'
                    : isRevealedNovaRpg
                      ? 'آرپی‌جی نُوا دِرَگون'
                      : isRevealedKatana
                        ? 'کاتانای شکوفهٔ ماه'
                        : isRevealedVoid
                          ? 'AWM وید پیرسر'
                          : 'AK-47 اینفرنو ریپر')}
            </h3>
            <div className="redeem-reveal-sub" dir="ltr">
              {isRevealedShotgunMythic
                ? `${revealedItem?.nameEn ?? 'Eclipse Breacher'} · SPAS-12 Breacher`
                : isRevealedM249Mythic
                  ? `${revealedItem?.nameEn ?? 'Tempest Aegis'} · M249 SAW`
                  : isRevealedNovaRpg
                    ? `${revealedItem?.nameEn ?? 'Nova Dragon'} · RPG-7V`
                    : isRevealedKatana
                      ? `${revealedItem?.nameEn ?? 'Sakura Moonblade'} · Tactical Blade`
                      : isRevealedVoid
                        ? `${revealedItem?.nameEn ?? 'Void Piercer'} · AWM .338`
                        : `${revealedItem?.nameEn ?? 'Inferno Reaper'} · AK-47`}
            </div>

            <div className="redeem-reveal-3d-wrap">
              <Suspense
                fallback={
                  <div className="redeem-3d-loading">در حال بارگذاری نمایش سه‌بعدی...</div>
                }
              >
                {isRevealedShotgunMythic ? (
                  <EclipseBreacherPreview3D
                    compact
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
                ) : isRevealedM249Mythic ? (
                  <TempestAegisPreview3D
                    compact
                    reducedMotion={reducedMotion}
                    showDemoControls
                    showPerksSummary
                    onTriggerShotSound={onPlayTempestShotSound}
                    onTriggerKillSound={onPlayTempestKillSound}
                    onTriggerReloadPhaseSound={onPlayTempestReloadPhaseSound}
                    onTriggerInspectSound={onPlayTempestInspectSound}
                    onTriggerEmoteSound={onPlayTempestEmoteSound}
                  />
                ) : isRevealedNovaRpg ? (
                  <NovaDragonRpgPreview3D
                    compact
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerLaunchSound={onPlayNovaRpgLaunchSound}
                    onTriggerExplosionSound={onPlayNovaRpgExplosionSound}
                    onTriggerKillSound={onPlayNovaRpgKillSound}
                  />
                ) : isRevealedKatana ? (
                  <SakuraKatanaPreview3D
                    compact
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerSlashSound={onPlaySakuraSlashSound}
                    onTriggerKillSound={onPlaySakuraKillSound}
                  />
                ) : isRevealedVoid ? (
                  <VoidPiercerPreview3D
                    compact
                    reducedMotion={reducedMotion}
                    showDemoControls
                    onTriggerFireSound={onPlayVoidShotSound}
                    onTriggerKillSound={onPlayVoidKillSound}
                    onTriggerScopeSound={onPlayVoidScopeSound}
                  />
                ) : (
                  <InfernoPreview3D
                    compact
                    reducedMotion={reducedMotion}
                    showDemoControls={false}
                    onTriggerFireSound={onPlayFireSound}
                    onTriggerKillSound={onPlayInfernoKillSound}
                  />
                )}
              </Suspense>
            </div>

            <div className="redeem-reveal-actions">
              <button
                type="button"
                className="spin-equip-btn primary"
                data-testid="btn-redeem-equip"
                onClick={() => {
                  onEquipReward(revealedRewardId);
                  setRevealedRewardId(null);
                }}
              >
                {isRevealedEquipped ? 'فعال ✓' : 'انتخاب'}
              </button>
              <button
                type="button"
                className="spin-close-reveal-btn"
                data-testid="btn-redeem-close-reveal"
                onClick={() => setRevealedRewardId(null)}
              >
                ادامه
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
