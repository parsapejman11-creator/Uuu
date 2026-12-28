import React, { Suspense, lazy, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_SECRET_SKIN_ID,
  SECRET_SKIN_REGISTRY,
  type SecretEnemySkinMode,
  type SecretPlayerSkinChoice,
  type SecretSkinId,
} from '../game/cosmetics';

const SecretCharacterPreview3D = lazy(() =>
  import('./SecretCharacterPreview3D').then((m) => ({ default: m.SecretCharacterPreview3D }))
);

const V7SkinViewerStudio = lazy(() =>
  import('./V7SkinViewerStudio').then((m) => ({ default: m.V7SkinViewerStudio }))
);

interface SecretSkinsPanelProps {
  activeSkinId: SecretPlayerSkinChoice;
  enemySkinMode: SecretEnemySkinMode;
  reducedMotion: boolean;
  compact?: boolean;
  showPreview3D?: boolean;
  testIdPrefix?: string;
  onSelectPlayerSkin: (skinId: SecretPlayerSkinChoice) => void;
  onSelectEnemySkinMode: (mode: SecretEnemySkinMode) => void;
}

/**
 * Unified Multi-Skin Selector & Offline Enemy Skin Panel.
 * Rendered STRICTLY ONLY after redeem code `1111` is unlocked.
 * Lazy-loads ONLY the currently previewed skin's GLB on demand.
 */
export const SecretSkinsPanel: React.FC<SecretSkinsPanelProps> = ({
  activeSkinId,
  enemySkinMode,
  reducedMotion,
  compact = false,
  showPreview3D = true,
  testIdPrefix = 'secret-skins',
  onSelectPlayerSkin,
  onSelectEnemySkinMode,
}) => {
  const [lastPreviewedSecretId, setLastPreviewedSecretId] = useState<SecretSkinId>(
    activeSkinId !== 'default' ? activeSkinId : DEFAULT_SECRET_SKIN_ID
  );
  const [showStudio, setShowStudio] = useState(false);

  const previewSkinId: SecretSkinId =
    activeSkinId !== 'default' ? activeSkinId : lastPreviewedSecretId;
  const enemyEnabled = enemySkinMode !== 'off';

  const handleSelectPlayer = (choice: SecretPlayerSkinChoice) => {
    if (choice !== 'default') {
      setLastPreviewedSecretId(choice);
    }
    onSelectPlayerSkin(choice);
  };

  const handleToggleEnemy = () => {
    if (enemyEnabled) {
      onSelectEnemySkinMode('off');
    } else {
      onSelectEnemySkinMode('equipped');
    }
  };

  return (
    <div
      dir="rtl"
      data-testid={`${testIdPrefix}-panel`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '8px' : '10px',
        width: '100%',
      }}
    >
      {showPreview3D && (
        <div className="redeem-reveal-3d-wrap" style={{ margin: 0 }}>
          <Suspense
            fallback={
              <div className="redeem-3d-loading">در حال بارگذاری نمایش سه‌بعدی...</div>
            }
          >
            <SecretCharacterPreview3D
              skinId={previewSkinId}
              compact={compact}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </div>
      )}

      {/* Player Skin Selector (Default Soldier + all 5 unlocked secret skins) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            fontWeight: 700,
            color: '#94a3b8',
          }}
        >
          <span>انتخاب کاراکتر بازیکن (آفلاین / تمرین)</span>
          <span style={{ color: '#2dd4bf', fontSize: '10px' }}>
            {activeSkinId === 'default'
              ? 'سرباز (پیش‌فرض)'
              : SECRET_SKIN_REGISTRY.find((s) => s.id === activeSkinId)?.labelFa ?? ''}
          </span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          <button
            type="button"
            data-testid={`${testIdPrefix}-player-default`}
            aria-pressed={activeSkinId === 'default'}
            onClick={() => handleSelectPlayer('default')}
            style={{
              padding: compact ? '6px 6px' : '7px 8px',
              borderRadius: '8px',
              border:
                activeSkinId === 'default'
                  ? '1px solid rgba(45, 212, 191, 0.85)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
              background:
                activeSkinId === 'default'
                  ? 'rgba(13, 148, 136, 0.34)'
                  : 'rgba(15, 23, 42, 0.72)',
              color: activeSkinId === 'default' ? '#ecfeff' : '#cbd5e1',
              fontSize: '11px',
              fontWeight: activeSkinId === 'default' ? 800 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            سرباز (پیش‌فرض)
          </button>

          {SECRET_SKIN_REGISTRY.map((skin) => {
            const isSelected = activeSkinId === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                data-testid={`${testIdPrefix}-player-${skin.id}`}
                aria-pressed={isSelected}
                onClick={() => handleSelectPlayer(skin.id)}
                style={{
                  padding: compact ? '6px 6px' : '7px 8px',
                  borderRadius: '8px',
                  border: isSelected
                    ? '1px solid rgba(45, 212, 191, 0.85)'
                    : '1px solid rgba(148, 163, 184, 0.25)',
                  background: isSelected
                    ? 'rgba(13, 148, 136, 0.34)'
                    : 'rgba(15, 23, 42, 0.72)',
                  color: isSelected ? '#ecfeff' : '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: isSelected ? 800 : 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {skin.labelFa}
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline Enemy Skin Toggle & Mode Selector (Strictly Offline/Wave mode only) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '8px 10px',
          borderRadius: '10px',
          border: enemyEnabled
            ? '1px solid rgba(45, 212, 191, 0.5)'
            : '1px solid rgba(148, 163, 184, 0.22)',
          background: enemyEnabled
            ? 'rgba(13, 148, 136, 0.14)'
            : 'rgba(15, 23, 42, 0.56)',
        }}
      >
        <button
          type="button"
          data-testid={`${testIdPrefix}-enemy-toggle`}
          aria-pressed={enemyEnabled}
          onClick={handleToggleEnemy}
          style={{
            width: '100%',
            padding: 0,
            border: 'none',
            background: 'transparent',
            color: '#f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <span>اعمال اسکین مخفی روی دشمنان (حالت آفلاین)</span>
          <span
            dir="ltr"
            style={{
              padding: '2px 8px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 800,
              background: enemyEnabled ? '#14b8a6' : 'rgba(148, 163, 184, 0.22)',
              color: enemyEnabled ? '#042f2e' : '#cbd5e1',
            }}
          >
            {enemyEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        {enemyEnabled && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '5px',
              paddingTop: '4px',
              borderTop: '1px solid rgba(148, 163, 184, 0.16)',
            }}
          >
            {(
              [
                { mode: 'equipped' as const, label: 'هم‌اسکین بازیکن' },
                { mode: 'random' as const, label: 'ترکیب تصادفی (۵ اسکین)' },
                ...SECRET_SKIN_REGISTRY.map((s) => ({ mode: s.id as SecretEnemySkinMode, label: s.labelFa })),
              ] as Array<{ mode: SecretEnemySkinMode; label: string }>
            ).map((opt) => {
              const active = enemySkinMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  data-testid={`${testIdPrefix}-enemy-mode-${opt.mode}`}
                  aria-pressed={active}
                  onClick={() => onSelectEnemySkinMode(opt.mode)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '7px',
                    border: active
                      ? '1px solid rgba(45, 212, 191, 0.85)'
                      : '1px solid rgba(148, 163, 184, 0.24)',
                    background: active
                      ? 'rgba(20, 184, 166, 0.32)'
                      : 'rgba(15, 23, 42, 0.72)',
                    color: active ? '#ecfeff' : '#cbd5e1',
                    fontSize: '10.5px',
                    fontWeight: active ? 800 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dedicated Fullscreen 3D Character Skin Viewer & 8-Clip Animation QA Studio */}
      <button
        type="button"
        data-testid={`${testIdPrefix}-open-studio`}
        onClick={() => setShowStudio(true)}
        style={{
          width: '100%',
          padding: '8px 10px',
          borderRadius: '9px',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          background: 'linear-gradient(135deg, rgba(14, 116, 144, 0.35), rgba(15, 23, 42, 0.82))',
          color: '#e0f2fe',
          fontSize: '11.5px',
          fontWeight: 700,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>استودیو 3D و تست ۸ انیمیشن (QA Viewer)</span>
        <span dir="ltr" style={{ fontSize: '10px', color: '#38bdf8' }}>
          v7 ↗
        </span>
      </button>

      {showStudio &&
        typeof document !== 'undefined' &&
        createPortal(
          <Suspense fallback={null}>
            <V7SkinViewerStudio
              initialCharacter={previewSkinId}
              onClose={() => setShowStudio(false)}
            />
          </Suspense>,
          document.body
        )}
    </div>
  );
};
