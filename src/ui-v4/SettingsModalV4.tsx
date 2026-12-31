import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  ALL_WEAPON_IDS,
  MAP_LIST,
  WEAPON_CATALOG,
  verifyCheatPasscode,
  type BotDifficultyPreset,
  type HudLayoutPreset,
  type MapId,
} from '../game/rules';
import { CROSSHAIR_COLOR_OPTIONS, getCrosshairColorHex } from '../game/controlLayout';
import { APP_CREATOR } from '../game/version';
import { isMatchInProgress } from '../ui-v3/stage2Helpers';
import type { SkinFxMode, ViewDistanceMode } from '../game/perf';
import type { VoiceChannelScope, VoiceMode } from '../game/voiceChat';
import type { UiV3GfxPresetName } from '../ui-v3/uiV3Store';
import { useUiV3, type UiV3Action, type UiV3StateSnapshot } from '../ui-v3/UiV3Context';
import { UiModeSwitcher3Way } from '../ui-v3/UiModeSwitcher3Way';
import { lazyWithPreload } from '../utils/lazyWithPreload';
import {
  consumeSettingsV4InitialTab,
  getUiV4AdminThemeState,
  lockUiV4AdminTheme,
  resolveUiV4SpinAvailability,
  setUiV4AdminPreviewTheme,
  subscribeUiV4AdminTheme,
  tryUnlockUiV4AdminTheme,
  UI_V4_CHANGELOG,
  UI_V4_FPS_ORDER,
  UI_V4_FULL_LABEL,
  UI_V4_GFX_PRESET_ORDER,
  UI_V4_SKIN_FX_ORDER,
  UI_V4_STAGE_LABEL,
  UI_V4_STAGE_NOTICE_FA,
} from './uiV4Store';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import { MapThumbnailV4 } from './MapThumbnailV4';
import { IconCheckV4, IconCloseV4 } from './icons';

const RedeemCodeSection = lazyWithPreload(() =>
  import('../components/RedeemCodeSection').then((m) => ({ default: m.RedeemCodeSection }))
);

export function preloadSettingsV4Deps(): Promise<unknown> {
  return RedeemCodeSection.preload();
}

type SettingsTabV4Id = 'gfx' | 'controls' | 'loadout' | 'audio' | 'advanced';

const TABS_V4: ReadonlyArray<{ id: SettingsTabV4Id; label: string }> = [
  { id: 'gfx', label: 'گرافیک' },
  { id: 'controls', label: 'کنترل‌ها' },
  { id: 'loadout', label: 'سلاح و مپ' },
  { id: 'audio', label: 'صدا و آنلاین' },
  { id: 'advanced', label: 'چیت و درباره' },
];

export { UI_V4_GFX_PRESET_ORDER, UI_V4_FPS_ORDER, UI_V4_SKIN_FX_ORDER };

interface SwitchRowProps {
  id: string;
  label: string;
  helper?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const FlatSwitchRow: React.FC<SwitchRowProps> = React.memo(({ id, label, helper, checked, onChange }) => (
  <label htmlFor={id} className="uiv4-row uiv4-switch-row">
    <span className="uiv4-row-label-col">
      <span className="uiv4-row-label">{label}</span>
      {helper && <span className="uiv4-row-helper">{helper}</span>}
    </span>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      className={`uiv4-toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="uiv4-toggle-thumb" />
    </button>
  </label>
));

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueLabel: string;
  onChange: (next: number) => void;
}

const FlatSliderRow: React.FC<SliderRowProps> = React.memo(
  ({ id, label, value, min, max, step, valueLabel, onChange }) => (
    <div className="uiv4-row uiv4-slider-row">
      <div className="uiv4-slider-head">
        <label htmlFor={id} className="uiv4-row-label">
          {label}
        </label>
        <span className="uiv4-val" dir="ltr">
          {valueLabel}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="uiv4-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
);

interface SegmentedRowProps<T extends string | number> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (next: T) => void;
  testIdPrefix?: string;
}

function FlatSegmentedRow<T extends string | number>({
  label,
  value,
  options,
  onChange,
  testIdPrefix,
}: SegmentedRowProps<T>) {
  return (
    <div className="uiv4-seg-field">
      <div className="uiv4-field-label">{label}</div>
      <div className="uiv4-seg-group" role="radiogroup" aria-label={label}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={testIdPrefix ? `${testIdPrefix}-${String(opt.value)}` : undefined}
              className={`uiv4-seg-opt ${active ? 'is-active' : ''}`}
              onClick={() => onChange(opt.value)}
            >
              <bdi>{opt.label}</bdi>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface TabPanelBaseProps {
  state: UiV3StateSnapshot;
  dispatch: (action: UiV3Action) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'warn') => void;
}

const GfxTabPanel: React.FC<TabPanelBaseProps> = React.memo(({ state, dispatch }) => (
  <div className="uiv4-stack" data-testid="uiv4-panel-gfx">
    {!state.isOgMode && (
      <UiModeSwitcher3Way
        preferredUi={state.preferredUi}
        activeUi={state.activeUi}
        pendingNoticeFa={state.pendingUiSwitchNotice}
        variant="v4"
        onSelectUi={(mode) => dispatch({ type: 'SELECT_UI_MODE', mode })}
      />
    )}

    <div className="uiv4-seg-field">
      <div className="uiv4-field-head">
        <span className="uiv4-field-label">کیفیت گرافیک (کم به زیاد)</span>
        <span className="uiv4-muted">پیش‌فرض «خودکار» کیفیت مناسب دستگاه را انتخاب می‌کند</span>
      </div>
      <div className="uiv4-preset-grid" role="radiogroup" aria-label="کیفیت گرافیک" data-testid="uiv4-gfx-preset-group">
        {UI_V4_GFX_PRESET_ORDER.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={state.gfxState.preset === p.id}
            data-testid={`uiv4-gfx-preset-${p.id}`}
            className={`uiv4-seg-opt ${state.gfxState.preset === p.id ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'APPLY_GFX_PRESET', preset: p.id })}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>

    <div className="uiv4-grid-2">
      <FlatSwitchRow
        id="uiv4-opt-auto-quality"
        label="کاهش خودکار کیفیت در افت FPS"
        helper="حین بازی اگر فریم افت کند، وضوح و افکت را موقتاً پایین می‌آورد"
        checked={state.autoQuality}
        onChange={(enabled) => dispatch({ type: 'SET_AUTO_QUALITY', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-battery"
        label="ذخیره باتری"
        checked={state.batterySaver}
        onChange={(enabled) => dispatch({ type: 'SET_BATTERY_SAVER', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-lowdata"
        label="کاهش مصرف اینترنت"
        checked={state.lowDataMode}
        onChange={(enabled) => dispatch({ type: 'SET_LOW_DATA_MODE', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-bodycam"
        label="افکت دوربین بادی‌کم"
        checked={state.gfxState.bodycamFx}
        onChange={(bodycamFx) => dispatch({ type: 'UPDATE_GFX', partial: { bodycamFx } })}
      />
      <FlatSwitchRow
        id="uiv4-opt-flashlight"
        label="چراغ‌قوه سلاح"
        checked={state.gfxState.flashlightOn}
        onChange={(flashlightOn) => dispatch({ type: 'UPDATE_GFX', partial: { flashlightOn } })}
      />
      <FlatSwitchRow
        id="uiv4-opt-show-fps"
        label="نمایش FPS"
        checked={state.showFpsHud}
        onChange={(enabled) => dispatch({ type: 'SET_SHOW_FPS_HUD', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-perf-profiler"
        label="پروفایلر عملکرد (FPS / Draw Calls)"
        checked={state.showPerfProfiler}
        onChange={(enabled) => dispatch({ type: 'SET_SHOW_PERF_PROFILER', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-ads"
        label="تابلوهای داخل نقشه"
        checked={state.showAdBillboards}
        onChange={(enabled) => dispatch({ type: 'SET_SHOW_AD_BILLBOARDS', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-reduced-motion"
        label="کاهش حرکت و افکت‌ها"
        checked={state.reducedMotion}
        onChange={(enabled) => dispatch({ type: 'SET_REDUCED_MOTION', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-minimal-hud"
        label="HUD فشرده (مخفی کردن رادار و فید)"
        checked={state.uiV3Prefs.minimalHud}
        onChange={(enabled) => dispatch({ type: 'SET_MINIMAL_HUD', enabled })}
      />
      <FlatSliderRow
        id="uiv4-opt-res"
        label="مقیاس وضوح"
        value={state.gfxState.resScale}
        min={0.5}
        max={1.25}
        step={0.05}
        valueLabel={`${Math.round(state.gfxState.resScale * 100)}%`}
        onChange={(resScale) => dispatch({ type: 'UPDATE_GFX', partial: { resScale } })}
      />
      <FlatSliderRow
        id="uiv4-opt-vibrance"
        label="شدت رنگ"
        value={state.gfxState.vibrance}
        min={0.8}
        max={1.8}
        step={0.05}
        valueLabel={state.gfxState.vibrance.toFixed(2)}
        onChange={(vibrance) => dispatch({ type: 'UPDATE_GFX', partial: { vibrance } })}
      />
    </div>

    <div className="uiv4-grid-2">
      <FlatSegmentedRow
        label="سایه‌ها"
        value={state.gfxState.shadowMode}
        testIdPrefix="uiv4-shadow"
        options={[
          { value: 'off', label: 'خاموش' },
          { value: 'basic', label: 'ساده' },
          { value: 'soft', label: 'نرم' },
          { value: 'ultra', label: 'بالا' },
        ]}
        onChange={(shadowMode) => dispatch({ type: 'UPDATE_GFX', partial: { shadowMode } })}
      />
      <FlatSegmentedRow
        label="سقف FPS"
        value={state.gfxState.targetFps}
        testIdPrefix="uiv4-fps"
        options={UI_V4_FPS_ORDER.map((f) => ({ value: f, label: f === 0 ? 'Max' : String(f) }))}
        onChange={(targetFps) => dispatch({ type: 'UPDATE_GFX', partial: { targetFps } })}
      />
      <FlatSegmentedRow<ViewDistanceMode>
        label="فاصلهٔ دید"
        value={state.viewDistanceMode}
        testIdPrefix="uiv4-viewdist"
        options={[
          { value: 'near', label: 'نزدیک' },
          { value: 'med', label: 'متوسط' },
          { value: 'far', label: 'دور' },
        ]}
        onChange={(mode) => dispatch({ type: 'SET_VIEW_DISTANCE_MODE', mode })}
      />
      <FlatSegmentedRow<SkinFxMode>
        label="افکت اسکین‌ها"
        value={state.skinFxMode}
        testIdPrefix="uiv4-skinfx"
        options={UI_V4_SKIN_FX_ORDER}
        onChange={(mode) => dispatch({ type: 'SET_SKIN_FX_MODE', mode })}
      />
    </div>
  </div>
));

const ControlsTabPanel: React.FC<TabPanelBaseProps> = React.memo(({ state, dispatch, showToast }) => {
  const previewHex = getCrosshairColorHex(state.crosshairColor);
  const previewScale = Math.max(0.6, Math.min(1.5, state.crosshairSize));

  return (
    <div className="uiv4-stack" data-testid="uiv4-panel-controls">
      <div className="uiv4-action-row">
        <button
          type="button"
          data-testid="btn-open-layout-editor"
          className="uiv4-btn uiv4-btn-primary"
          onClick={() => {
            dispatch({ type: 'FEEDBACK', kind: 'tap' });
            dispatch({ type: 'OPEN_LAYOUT_EDITOR' });
          }}
        >
          ویرایش چیدمان لمسی و HUD
        </button>
        <button
          type="button"
          data-testid="btn-reset-control-layout"
          className="uiv4-btn uiv4-btn-surface"
          onClick={() => {
            dispatch({ type: 'FEEDBACK', kind: 'tap' });
            dispatch({ type: 'RESET_CONTROL_LAYOUT' });
            showToast('چیدمان دکمه‌های UI مینیمال ریست شد', 'info');
          }}
        >
          ریست چیدمان
        </button>
      </div>

      {/* بخش شخصی‌سازی نشانه‌گیر (Crosshair) */}
      <div className="uiv4-crosshair-card" data-testid="uiv4-crosshair-section">
        <div className="uiv4-crosshair-head">
          <div className="uiv4-row-label-col">
            <span className="uiv4-row-label">شخصی‌سازی نشانه‌گیر (Crosshair)</span>
            <span className="uiv4-row-helper">رنگ، شکل و اندازهٔ دقیق نشانه‌گیر در مبارزه</span>
          </div>
          <div
            className="uiv4-crosshair-preview"
            data-testid="uiv4-ch-preview"
            data-style={state.crosshairStyle}
            data-color={state.crosshairColor}
            aria-label="پیش‌نمایش نشانه‌گیر"
          >
            <div
              className={`uiv4-ch-pv-stage${state.crosshairStyle === 'dot' ? ' is-dot' : ''}`}
              style={
                {
                  '--uiv4-ch-preview-color': previewHex,
                  transform: `scale3d(${previewScale}, ${previewScale}, 1)`,
                } as React.CSSProperties
              }
            >
              <span className="uiv4-ch-pv-line is-top" />
              <span className="uiv4-ch-pv-line is-bot" />
              <span className="uiv4-ch-pv-line is-left" />
              <span className="uiv4-ch-pv-line is-right" />
              <span className="uiv4-ch-pv-dot" />
            </div>
          </div>
        </div>

        <div className="uiv4-ch-color-wrap">
          <span className="uiv4-field-label">رنگ نشانه‌گیر</span>
          <div className="uiv4-ch-swatch-row" role="radiogroup" aria-label="رنگ نشانه‌گیر">
            {CROSSHAIR_COLOR_OPTIONS.map((opt) => {
              const active = state.crosshairColor === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`uiv4-ch-color-${opt.id}`}
                  className={`uiv4-ch-swatch${active ? ' is-active' : ''}`}
                  onClick={() => {
                    dispatch({ type: 'FEEDBACK', kind: 'tap' });
                    dispatch({ type: 'SET_CROSSHAIR_COLOR', color: opt.id });
                  }}
                >
                  <span
                    className="uiv4-ch-swatch-dot"
                    style={{ backgroundColor: opt.hex }}
                    aria-hidden="true"
                  />
                  <span>{opt.labelFa}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="uiv4-grid-2">
          <FlatSegmentedRow
            label="شکل نشانه‌گیر"
            value={state.crosshairStyle}
            testIdPrefix="uiv4-ch-style"
            options={[
              { value: 'cross', label: 'صلیب' },
              { value: 'dot', label: 'نقطه' },
            ]}
            onChange={(style) => {
              dispatch({ type: 'FEEDBACK', kind: 'tap' });
              dispatch({ type: 'SET_CROSSHAIR_STYLE', style });
            }}
          />
          <FlatSliderRow
            id="uiv4-opt-ch-size"
            label="اندازه نشانه‌گیر"
            value={state.crosshairSize}
            min={0.6}
            max={1.6}
            step={0.05}
            valueLabel={`${Math.round(state.crosshairSize * 100)}%`}
            onChange={(value) => dispatch({ type: 'SET_CROSSHAIR_SIZE', value })}
          />
        </div>
      </div>

      <div className="uiv4-grid-2">
        <FlatSliderRow
          id="uiv4-opt-sens"
          label="حساسیت چرخش"
          value={state.sensitivity}
          min={0.5}
          max={6}
          step={0.05}
          valueLabel={state.sensitivity.toFixed(2)}
          onChange={(value) => dispatch({ type: 'SET_SENSITIVITY', value })}
        />
        <FlatSliderRow
          id="uiv4-opt-ads-sens"
          label="حساسیت نشانه‌گیری (ADS)"
          value={state.adsSensitivity}
          min={0.3}
          max={4}
          step={0.05}
          valueLabel={state.adsSensitivity.toFixed(2)}
          onChange={(value) => dispatch({ type: 'SET_ADS_SENSITIVITY', value })}
        />
        <FlatSliderRow
          id="uiv4-opt-hud-scale"
          label="اندازه HUD"
          value={state.hudScale}
          min={0.75}
          max={1.35}
          step={0.05}
          valueLabel={`${Math.round(state.hudScale * 100)}%`}
          onChange={(value) => dispatch({ type: 'SET_HUD_SCALE', value })}
        />
        <FlatSliderRow
          id="uiv4-opt-hud-opacity"
          label="شفافیت HUD"
          value={state.hudOpacity}
          min={0.35}
          max={1}
          step={0.05}
          valueLabel={`${Math.round(state.hudOpacity * 100)}%`}
          onChange={(value) => dispatch({ type: 'SET_HUD_OPACITY', value })}
        />
        <FlatSliderRow
          id="uiv4-opt-aim-assist-soft"
          label="قدرت کمک نشانه‌گیری"
          value={state.aimAssistStrength}
          min={0}
          max={100}
          step={5}
          valueLabel={`${state.aimAssistStrength}%`}
          onChange={(value) => dispatch({ type: 'SET_AIM_ASSIST_STRENGTH', value })}
        />
        <FlatSliderRow
          id="uiv4-opt-cam-motion"
          label="شدت تکان دوربین"
          value={state.cameraMotionIntensity}
          min={0}
          max={100}
          step={5}
          valueLabel={`${state.cameraMotionIntensity}%`}
          onChange={(value) => dispatch({ type: 'SET_CAMERA_MOTION_INTENSITY', value })}
        />
        <FlatSwitchRow
          id="uiv4-opt-lean-btns"
          label="دکمه‌های لمسی خم شدن"
          checked={state.showLeanHudButtons}
          onChange={(enabled) => dispatch({ type: 'SET_SHOW_LEAN_BUTTONS', enabled })}
        />
        <FlatSwitchRow
          id="uiv4-opt-autoreload"
          label="ریلود خودکار"
          checked={state.autoReloadEnabled}
          onChange={(enabled) => dispatch({ type: 'SET_AUTO_RELOAD', enabled })}
        />
        <FlatSwitchRow
          id="uiv4-opt-vibe"
          label="لرزش گوشی"
          checked={state.vibrationEnabled}
          onChange={(enabled) => dispatch({ type: 'SET_VIBRATION', enabled })}
        />
        <FlatSwitchRow
          id="uiv4-opt-slide"
          label="اسلاید تاکتیکی"
          checked={state.slideAlphaEnabled}
          onChange={(enabled) => dispatch({ type: 'SET_SLIDE_ALPHA', enabled })}
        />
      </div>

      <div className="uiv4-grid-2">
        <FlatSegmentedRow<HudLayoutPreset>
          label="چیدمان پیش‌فرض"
          value={state.hudLayout}
          options={[
            { value: 'standard', label: 'استاندارد' },
            { value: 'claw', label: 'چهارانگشتی' },
            { value: 'lefthanded', label: 'چپ‌دست' },
          ]}
          onChange={(preset) => dispatch({ type: 'SET_HUD_LAYOUT', preset })}
        />
        <FlatSegmentedRow<'off' | 'auto' | 'on'>
          label="کنترل لمسی"
          value={state.touchSetting}
          testIdPrefix="uiv4-touch"
          options={[
            { value: 'off', label: 'خاموش' },
            { value: 'auto', label: 'خودکار' },
            { value: 'on', label: 'روشن' },
          ]}
          onChange={(mode) => dispatch({ type: 'SET_TOUCH_SETTING', mode })}
        />
        <FlatSegmentedRow<BotDifficultyPreset>
          label="سختی بات‌ها"
          value={state.botDifficulty}
          testIdPrefix="uiv4-botdiff"
          options={[
            { value: 'weak', label: 'آسان' },
            { value: 'medium', label: 'متوسط' },
            { value: 'strong', label: 'سخت' },
            { value: 'custom', label: 'سفارشی' },
          ]}
          onChange={(difficulty) => dispatch({ type: 'SET_BOT_DIFFICULTY', difficulty })}
        />
      </div>
    </div>
  );
});

interface LoadoutTabProps extends TabPanelBaseProps {
  inMatch: boolean;
  spinAccess: { allowed: boolean; blockedMessageFa: string | null };
  redeemOpen: boolean;
  setRedeemOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const LoadoutTabPanel: React.FC<LoadoutTabProps> = React.memo(
  ({ state, dispatch, inMatch, spinAccess, redeemOpen, setRedeemOpen }) => {
    const safeOwnedIds = Array.isArray(state.cosmeticsState?.ownedIds)
      ? state.cosmeticsState.ownedIds
      : [];
    const safeEquipped = state.cosmeticsState?.equipped;

    return (
      <div className="uiv4-stack" data-testid="uiv4-panel-loadout">
        {!state.isOgMode && (
          <div className="uiv4-cosmetics-bar">
            <div className="uiv4-action-row">
              <button
                type="button"
                data-testid="btn-settings-open-skins"
                className="uiv4-btn uiv4-btn-primary"
                onClick={() => {
                  dispatch({ type: 'FEEDBACK', kind: 'tap' });
                  dispatch({ type: 'OPEN_SKINS' });
                }}
              >
                اسکین‌ها و کلکسیون
              </button>
              <button
                type="button"
                data-testid="btn-settings-open-spin"
                disabled={!spinAccess.allowed}
                className={`uiv4-btn uiv4-btn-surface ${!spinAccess.allowed ? 'is-disabled' : ''}`}
                onClick={() => {
                  if (!spinAccess.allowed) return;
                  dispatch({ type: 'FEEDBACK', kind: 'tap' });
                  dispatch({ type: 'OPEN_SPIN' });
                }}
              >
                گردونهٔ اسپین (<bdi dir="ltr">{state.cosmeticsState?.spins ?? 0}</bdi>)
              </button>
            </div>
            {!spinAccess.allowed && spinAccess.blockedMessageFa && (
              <div className="uiv4-notice" role="status" data-testid="uiv4-spin-blocked-notice">
                {spinAccess.blockedMessageFa}
              </div>
            )}
            {inMatch && (
              <div className="uiv4-muted-note">
                تغییر اسکین وسط بازی ذخیره می‌شود و بعد از پایان مسابقه اعمال می‌گردد.
              </div>
            )}
          </div>
        )}

        <div className="uiv4-seg-field">
          <div className="uiv4-field-label">انتخاب نقشه</div>
          <div className="uiv4-grid-2">
            {MAP_LIST.map((m) => {
              const selected = state.currentMap === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`uiv4-settings-map-${m.id}`}
                  className={`uiv4-map-row ${selected ? 'is-selected' : ''}`}
                  onClick={() => dispatch({ type: 'SELECT_MAP', mapId: m.id as MapId })}
                >
                  <div className="uiv4-map-row-leading">
                    <MapThumbnailV4 mapId={m.id} />
                    <span className="uiv4-map-name">{m.nameFa}</span>
                  </div>
                  <bdi dir="ltr" className="uiv4-muted">{m.nameEn}</bdi>
                </button>
              );
            })}
          </div>
        </div>

        <div className="uiv4-seg-field">
          <div className="uiv4-field-head">
            <span className="uiv4-field-label">
              انتخاب ۳ سلاح (<bdi dir="ltr">{state.loadout.length}/3</bdi>)
            </span>
            <button
              type="button"
              className="uiv4-btn uiv4-btn-ghost uiv4-btn-sm"
              onClick={() => dispatch({ type: 'RESET_LOADOUT' })}
            >
              پیش‌فرض
            </button>
          </div>
          <div className="uiv4-grid-2">
            {ALL_WEAPON_IDS.map((wid) => {
              const meta = WEAPON_CATALOG.find((w) => w.id === wid);
              if (!meta) return null;
              const idx = state.loadout.indexOf(wid);
              const selected = idx !== -1;
              return (
                <button
                  key={wid}
                  type="button"
                  aria-pressed={selected}
                  data-testid={`uiv4-settings-weapon-${wid}`}
                  className={`uiv4-weapon-row ${selected ? 'is-selected' : ''}`}
                  onClick={() => dispatch({ type: 'TOGGLE_LOADOUT_WEAPON', weaponId: wid })}
                >
                  <div className="uiv4-weapon-row-leading">
                    <span className="uiv4-weapon-icon" aria-hidden="true">
                      {state.renderWeaponIconSvg(wid)}
                    </span>
                    <bdi dir="ltr">{meta.nameEn}</bdi>
                  </div>
                  <span className={selected ? 'uiv4-slot-tag' : 'uiv4-muted'}>
                    {selected ? `اسلات ${idx + 1}` : meta.categoryFa}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {!state.isOgMode && (
          <div className="uiv4-disclosure">
            <button
              type="button"
              className="uiv4-disclosure-trigger"
              data-testid="uiv4-redeem-toggle"
              aria-expanded={redeemOpen}
              onClick={() => setRedeemOpen((v) => !v)}
            >
              <span>کد هدیه و اسکین (<bdi dir="ltr">Redeem Code</bdi>)</span>
              <span className="uiv4-muted">{redeemOpen ? 'بستن' : 'باز کردن'}</span>
            </button>
            {redeemOpen && (
              <div className="uiv4-disclosure-body">
                <SectionErrorBoundary sectionName="redeem-code">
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
                </SectionErrorBoundary>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

const AudioTabPanel: React.FC<TabPanelBaseProps> = React.memo(({ state, dispatch }) => (
  <div className="uiv4-stack" data-testid="uiv4-panel-audio">
    <div className="uiv4-grid-2">
      <FlatSwitchRow
        id="uiv4-opt-sound"
        label="صدای بازی"
        checked={state.soundEnabled}
        onChange={(enabled) => dispatch({ type: 'SET_SOUND_ENABLED', enabled })}
      />
      <FlatSliderRow
        id="uiv4-opt-footstep"
        label="بلندی صدای پا"
        value={state.footstepVolume}
        min={0}
        max={1}
        step={0.05}
        valueLabel={`${Math.round(state.footstepVolume * 100)}%`}
        onChange={(value) => dispatch({ type: 'SET_FOOTSTEP_VOLUME', value })}
      />
      <FlatSwitchRow
        id="uiv4-opt-ui-sound"
        label="صدای کلیک منو"
        checked={state.uiV3Prefs.uiClickSound}
        onChange={(enabled) => dispatch({ type: 'SET_UI_CLICK_SOUND', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-ui-haptics"
        label="لرزش لمس منو"
        checked={state.uiV3Prefs.uiHaptics}
        onChange={(enabled) => dispatch({ type: 'SET_UI_HAPTICS', enabled })}
      />
      <FlatSwitchRow
        id="uiv4-opt-show-ping"
        label="نمایش پینگ در HUD"
        checked={state.showPingHud}
        onChange={(enabled) => dispatch({ type: 'SET_SHOW_PING_HUD', enabled })}
      />
      <FlatSliderRow
        id="uiv4-opt-voice-vol"
        label="بلندی صدای چت صوتی"
        value={state.voiceState.volume}
        min={0}
        max={1}
        step={0.05}
        valueLabel={`${Math.round(state.voiceState.volume * 100)}%`}
        onChange={(value) => dispatch({ type: 'SET_VOICE_VOLUME', value })}
      />
    </div>

    <div className="uiv4-name-row">
      <label htmlFor="uiv4-player-name" className="uiv4-field-label">
        نام بازیکن آنلاین
      </label>
      <div className="uiv4-input-action">
        <input
          id="uiv4-player-name"
          type="text"
          maxLength={16}
          className="uiv4-input"
          value={state.onlinePlayerName}
          onChange={(e) =>
            dispatch({ type: 'SET_ONLINE_PLAYER_NAME', name: e.target.value })
          }
        />
        <button
          type="button"
          className="uiv4-btn uiv4-btn-surface"
          onClick={() => dispatch({ type: 'OPEN_ONLINE' })}
        >
          لابی آنلاین
        </button>
      </div>
    </div>

    <div className="uiv4-grid-2">
      <FlatSegmentedRow<VoiceMode>
        label="حالت میکروفون"
        value={state.voiceState.mode}
        options={[
          { value: 'ptt', label: 'فشار برای صحبت' },
          { value: 'open', label: 'میکروفون باز' },
        ]}
        onChange={(mode) => dispatch({ type: 'SET_VOICE_MODE', mode })}
      />
      <FlatSegmentedRow<VoiceChannelScope>
        label="کانال چت صوتی"
        value={state.voiceState.channelScope}
        options={[
          { value: 'team', label: 'فقط هم‌تیمی‌ها' },
          { value: 'all', label: 'همه بازیکنان' },
        ]}
        onChange={(scope) => dispatch({ type: 'SET_VOICE_CHANNEL_SCOPE', scope })}
      />
    </div>

    {state.voiceState.lastErrorFa && (
      <div className="uiv4-error-box" data-testid="settings-voice-error">
        {state.voiceState.lastErrorFa}
      </div>
    )}

    {state.onlineRoom && state.onlineRoom.players.length > 0 && (
      <div className="uiv4-voice-list">
        <div className="uiv4-field-label">
          بازیکنان اتاق (<bdi dir="ltr">{state.onlineRoom.players.length}</bdi>)
        </div>
        {state.onlineRoom.players.map((p) => {
          const isMe = p.id === state.localOnlinePlayerId;
          const isMuted = state.voiceState.mutedPlayerIds.includes(p.id);
          return (
            <div key={p.id} className="uiv4-voice-item">
              <span>
                {p.name}
                {isMe ? ' (شما)' : ''}
              </span>
              {!isMe ? (
                <button
                  type="button"
                  className={`uiv4-btn uiv4-btn-sm ${isMuted ? 'uiv4-btn-danger' : 'uiv4-btn-surface'}`}
                  onClick={() =>
                    dispatch({ type: 'TOGGLE_MUTE_VOICE_PLAYER', playerId: p.id })
                  }
                >
                  {isMuted ? 'فعال کردن صدا' : 'میوت'}
                </button>
              ) : (
                <span className="uiv4-muted">
                  {state.voiceState.transmitting ? 'در حال ارسال' : 'خاموش'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    )}
  </div>
));

interface AdvancedTabProps extends TabPanelBaseProps {
  confirmResetAll: boolean;
  setConfirmResetAll: React.Dispatch<React.SetStateAction<boolean>>;
  handleUnlockCheats: () => void;
}

const AdvancedTabPanel: React.FC<AdvancedTabProps> = React.memo(
  ({ state, dispatch, showToast, confirmResetAll, setConfirmResetAll, handleUnlockCheats }) => (
    <div className="uiv4-stack" data-testid="uiv4-panel-advanced">
      {state.isOgMode && (
        <div className="uiv4-action-row">
          <span className="uiv4-row-label">حالت OG فعال است</span>
          <button
            type="button"
            className="uiv4-btn uiv4-btn-danger uiv4-btn-sm"
            onClick={() => dispatch({ type: 'EXIT_OG_MODE' })}
          >
            خروج از OG
          </button>
        </div>
      )}

      <div className="uiv4-box">
        <div className="uiv4-field-head">
          <span className="uiv4-field-label">ایم‌اسیست قفل‌دار و چیت‌ها</span>
          <span className="uiv4-muted" data-testid="locked-aim-assist-readout">
            {state.cheatUnlocked
              ? `باز · ${state.cheatUnlockRemainingSec}s`
              : `قفل (${state.cheatConfig.aimAssistStrength}%)`}
          </span>
        </div>

        {!state.cheatUnlocked ? (
          <div className="uiv4-cheat-gate" data-testid="cheat-password-gate">
            <div className="uiv4-input-action">
              <input
                id="input-cheat-passcode"
                data-testid="input-cheat-passcode"
                type="password"
                className="uiv4-input"
                value={state.cheatPasswordInput}
                onChange={(e) => {
                  dispatch({ type: 'SET_CHEAT_PASSWORD_INPUT', value: e.target.value });
                  if (state.cheatPassError) {
                    dispatch({ type: 'SET_CHEAT_PASS_ERROR', message: null });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleUnlockCheats();
                  }
                }}
                placeholder="رمز بازگشایی 30 ثانیه‌ای..."
              />
              <button
                type="button"
                data-testid="btn-unlock-cheats"
                className="uiv4-btn uiv4-btn-primary"
                onClick={handleUnlockCheats}
              >
                بازگشایی
              </button>
            </div>
            {state.cheatPassError && (
              <div className="uiv4-error-box" data-testid="cheat-passcode-error">
                {state.cheatPassError}
              </div>
            )}
          </div>
        ) : (
          <div className="uiv4-stack">
            <div className="uiv4-field-head" data-testid="cheat-unlock-timer">
              <span>قفل خودکار تا {state.cheatUnlockRemainingSec} ثانیه دیگر</span>
              <button
                type="button"
                data-testid="btn-relock-cheats"
                className="uiv4-btn uiv4-btn-danger uiv4-btn-sm"
                onClick={() => dispatch({ type: 'RELOCK_CHEATS' })}
              >
                قفل فوری
              </button>
            </div>
            <div className="uiv4-grid-2">
              <FlatSwitchRow
                id="uiv4-opt-aim-on"
                label="ایم‌اسیست هوشمند"
                checked={state.cheatConfig.aimAssistEnabled}
                onChange={(aimAssistEnabled) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { aimAssistEnabled } })
                }
              />
              <FlatSliderRow
                id="uiv4-opt-aim-str"
                label="قدرت ایم‌اسیست"
                value={state.cheatConfig.aimAssistStrength}
                min={0}
                max={100}
                step={5}
                valueLabel={`${state.cheatConfig.aimAssistStrength}%`}
                onChange={(aimAssistStrength) =>
                  dispatch({
                    type: 'UPDATE_CHEATS',
                    partial: { aimAssistStrength, aimAssistEnabled: aimAssistStrength > 0 },
                  })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-aim-hs"
                label="قفل روی سر (Headshot)"
                checked={state.cheatConfig.aimAssistHeadshot}
                onChange={(aimAssistHeadshot) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { aimAssistHeadshot } })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-inf-ammo"
                label="تیر بی‌نهایت"
                checked={state.cheatConfig.infiniteAmmo}
                onChange={(infiniteAmmo) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { infiniteAmmo } })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-zero-recoil"
                label="حذف لگد سلاح"
                checked={state.cheatConfig.zeroRecoil}
                onChange={(zeroRecoil) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { zeroRecoil } })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-god"
                label="ضدضربه (God Mode)"
                checked={state.cheatConfig.godMode}
                onChange={(godMode) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { godMode } })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-esp"
                label="رادار ESP دشمنان"
                checked={state.cheatConfig.espWallhack}
                onChange={(espWallhack) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { espWallhack } })
                }
              />
              <FlatSwitchRow
                id="uiv4-opt-speed"
                label="سرعت فوق‌العاده"
                checked={state.cheatConfig.superSpeed}
                onChange={(superSpeed) =>
                  dispatch({ type: 'UPDATE_CHEATS', partial: { superSpeed } })
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* درباره و تغییرات این نسخه (A3) */}
      <div className="uiv4-box uiv4-about-card" data-testid="uiv4-about-section">
        <div className="uiv4-field-head">
          <span className="uiv4-row-label">درباره</span>
          <span className="uiv4-alpha-badge" data-testid="uiv4-about-version">
            <bdi dir="ltr">{UI_V4_FULL_LABEL}</bdi>
          </span>
        </div>
        <div className="uiv4-about-meta">
          <span>
            نسخهٔ بازی: <bdi dir="ltr">{state.appVersion}</bdi>
          </span>
          <span className="uiv4-sep" aria-hidden="true">·</span>
          <span>
            سازنده: <bdi dir="ltr">{APP_CREATOR}</bdi>
          </span>
        </div>
        <div className="uiv4-changelog-title">تغییرات این نسخه</div>
        {UI_V4_CHANGELOG.map((entry) => (
          <div
            key={entry.appVersion ? `${entry.appVersion}-${entry.label}` : entry.label}
            className="uiv4-changelog-entry"
          >
            <div className="uiv4-changelog-ver">
              {entry.appVersion ? (
                <>
                  نسخه <bdi dir="ltr">{entry.appVersion}</bdi>
                </>
              ) : (
                <bdi dir="ltr">UI 4 · {entry.label}</bdi>
              )}
            </div>
            <ul className="uiv4-changelog-list">
              {entry.itemsFa.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="uiv4-box uiv4-reset-box">
        <div>
          <div className="uiv4-row-label">بازنشانی تمام تنظیمات بازی</div>
          <div className="uiv4-muted">گرافیک، کنترل‌ها، چیدمان لمسی، صدا و سلاح‌ها</div>
        </div>
        {!confirmResetAll ? (
          <button
            type="button"
            data-testid="btn-reset-all-settings"
            className="uiv4-btn uiv4-btn-danger"
            onClick={() => setConfirmResetAll(true)}
          >
            ریست همه
          </button>
        ) : (
          <div className="uiv4-inline-actions">
            <button
              type="button"
              data-testid="btn-confirm-reset-all-settings"
              className="uiv4-btn uiv4-btn-danger"
              onClick={() => {
                dispatch({ type: 'RESET_ALL_SETTINGS' });
                setConfirmResetAll(false);
                showToast('تمام تنظیمات به پیش‌فرض برگشت', 'success');
              }}
            >
              تایید ریست
            </button>
            <button
              type="button"
              data-testid="btn-cancel-reset-all-settings"
              className="uiv4-btn uiv4-btn-surface"
              onClick={() => setConfirmResetAll(false)}
            >
              انصراف
            </button>
          </div>
        )}
      </div>
    </div>
  )
);

const SettingsModalV4Inner: React.FC = React.memo(() => {
  const { state, dispatch, showToast } = useUiV3();
  const [activeTab, setActiveTab] = useState<SettingsTabV4Id>(
    () => consumeSettingsV4InitialTab() ?? 'gfx'
  );
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const adminThemeState = useSyncExternalStore(
    subscribeUiV4AdminTheme,
    getUiV4AdminThemeState
  );

  const isPaused = state.screenState === 'paused';
  const inMatch = isMatchInProgress(state.screenState);
  const spinAccess = resolveUiV4SpinAvailability(state.screenState, !state.isOgMode);

  // CRITICAL B1 FIX: Closing Settings while paused resumes the session cleanly
  // (recalculating canvas size, rendering an immediate frame, and restarting the render loop).
  const handleClose = useCallback(() => {
    dispatch({ type: 'FEEDBACK', kind: 'cancel' });
    if (isPaused) {
      dispatch({ type: 'RESUME_SESSION' });
    } else {
      dispatch({ type: 'CLOSE_SETTINGS' });
    }
  }, [dispatch, isPaused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose]);

  const handleResetCurrentTab = useCallback(() => {
    dispatch({ type: 'FEEDBACK', kind: 'tap' });
    if (activeTab === 'gfx') {
      dispatch({ type: 'APPLY_GFX_PRESET', preset: 'auto' });
      dispatch({ type: 'UPDATE_GFX', partial: { targetFps: 60 } });
      dispatch({ type: 'SET_AUTO_QUALITY', enabled: true });
      dispatch({ type: 'SET_BATTERY_SAVER', enabled: false });
      dispatch({ type: 'SET_LOW_DATA_MODE', enabled: false });
      dispatch({ type: 'SET_VIEW_DISTANCE_MODE', mode: 'med' });
      dispatch({ type: 'SET_SHOW_FPS_HUD', enabled: false });
      dispatch({ type: 'SET_SHOW_PERF_PROFILER', enabled: false });
      dispatch({ type: 'SET_SKIN_FX_MODE', mode: 'full' });
      dispatch({ type: 'SET_SHOW_AD_BILLBOARDS', enabled: true });
      dispatch({ type: 'SET_REDUCED_MOTION', enabled: false });
      dispatch({ type: 'SET_MINIMAL_HUD', enabled: false });
      showToast('تنظیمات گرافیک ریست شد', 'info');
    } else if (activeTab === 'controls') {
      dispatch({ type: 'SET_SENSITIVITY', value: 2.65 });
      dispatch({ type: 'SET_ADS_SENSITIVITY', value: 1.35 });
      dispatch({ type: 'SET_HUD_LAYOUT', preset: 'standard' });
      dispatch({ type: 'SET_HUD_SCALE', value: 1.0 });
      dispatch({ type: 'SET_HUD_OPACITY', value: 0.95 });
      dispatch({ type: 'SET_CROSSHAIR_SIZE', value: 1.0 });
      dispatch({ type: 'SET_CROSSHAIR_STYLE', style: 'cross' });
      dispatch({ type: 'SET_CROSSHAIR_COLOR', color: 'white' });
      dispatch({ type: 'SET_SHOW_LEAN_BUTTONS', enabled: false });
      dispatch({ type: 'SET_BOT_DIFFICULTY', difficulty: 'medium' });
      dispatch({ type: 'SET_AIM_ASSIST_STRENGTH', value: 70 });
      dispatch({ type: 'SET_AUTO_RELOAD', enabled: true });
      dispatch({ type: 'SET_VIBRATION', enabled: true });
      dispatch({ type: 'SET_TOUCH_SETTING', mode: 'auto' });
      dispatch({ type: 'SET_SLIDE_ALPHA', enabled: true });
      dispatch({ type: 'SET_CAMERA_MOTION_INTENSITY', value: 65 });
      dispatch({ type: 'RESET_CONTROL_LAYOUT' });
      showToast('تنظیمات کنترل‌ها ریست شد', 'info');
    } else if (activeTab === 'loadout') {
      dispatch({ type: 'RESET_LOADOUT' });
      showToast('سلاح‌ها به پیش‌فرض برگشتند', 'info');
    } else if (activeTab === 'audio') {
      dispatch({ type: 'SET_SOUND_ENABLED', enabled: true });
      dispatch({ type: 'SET_FOOTSTEP_VOLUME', value: 0.55 });
      dispatch({ type: 'SET_UI_CLICK_SOUND', enabled: true });
      dispatch({ type: 'SET_UI_HAPTICS', enabled: true });
      dispatch({ type: 'SET_SHOW_PING_HUD', enabled: true });
      dispatch({ type: 'SET_VOICE_MODE', mode: 'ptt' });
      dispatch({ type: 'SET_VOICE_CHANNEL_SCOPE', scope: 'team' });
      dispatch({ type: 'SET_VOICE_VOLUME', value: 0.85 });
      showToast('تنظیمات صدا و آنلاین ریست شد', 'info');
    } else {
      dispatch({ type: 'RELOCK_CHEATS' });
      showToast('بخش چیت قفل شد', 'info');
    }
  }, [activeTab, dispatch, showToast]);

  const handleUnlockCheats = useCallback(() => {
    if (verifyCheatPasscode(state.cheatPasswordInput)) {
      dispatch({ type: 'UNLOCK_CHEATS' });
      showToast('قفل چیت‌ها به مدت 30 ثانیه باز شد', 'warn');
    } else {
      dispatch({
        type: 'SET_CHEAT_PASS_ERROR',
        message: 'رمز وارد شده صحیح نیست.',
      });
    }
  }, [dispatch, showToast, state.cheatPasswordInput]);

  const handleSubmitAccessCode = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const matched = tryUnlockUiV4AdminTheme(accessCodeInput);
      setAccessCodeInput('');
      if (matched) {
        dispatch({ type: 'FEEDBACK', kind: 'confirm' });
      }
    },
    [accessCodeInput, dispatch]
  );

  return (
    <div
      id="uiv4-settings-modal"
      className="uiv4-modal-backdrop uiv4-has-desert-bg"
      data-testid="uiv4-settings-modal"
      role="dialog"
      aria-modal="true"
      aria-label="تنظیمات"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="uiv4-modal-shell">
        {/* Slim <= 44px Header */}
        <header className="uiv4-modal-header" data-testid="uiv4-settings-header">
          <div className="uiv4-modal-title-group">
            <h2 className="uiv4-modal-title">{isPaused ? 'توقف · تنظیمات' : 'تنظیمات'}</h2>
            <span
              className="uiv4-alpha-corner"
              data-testid="uiv4-settings-alpha-badge"
              title={UI_V4_STAGE_NOTICE_FA}
            >
              <bdi dir="ltr">{UI_V4_STAGE_LABEL}</bdi>
            </span>
          </div>

          <div className="uiv4-modal-header-actions">
            <button
              type="button"
              className="uiv4-btn uiv4-btn-ghost uiv4-btn-sm"
              data-testid="uiv4-btn-reset-section"
              onClick={handleResetCurrentTab}
            >
              ریست این بخش
            </button>
            <button
              type="button"
              className="uiv4-btn uiv4-btn-primary uiv4-btn-sm"
              data-testid="uiv4-btn-settings-done"
              onClick={handleClose}
            >
              <IconCheckV4 size={15} />
              <span>{isPaused ? 'ادامه' : 'تایید'}</span>
            </button>
            <button
              type="button"
              className="uiv4-icon-btn"
              data-testid="uiv4-btn-settings-close"
              aria-label="بستن"
              onClick={handleClose}
            >
              <IconCloseV4 size={16} />
            </button>
          </div>
        </header>

        {/* Unclipped Compact Navigation Strip */}
        <nav className="uiv4-tabs-bar" role="tablist" aria-label="بخش‌های تنظیمات" data-testid="uiv4-settings-tabs">
          {TABS_V4.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`uiv4-tab-${tab.id}`}
                className={`uiv4-tab-btn ${active ? 'is-active' : ''}`}
                onClick={() => {
                  dispatch({ type: 'FEEDBACK', kind: 'tap' });
                  setActiveTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Slim Pause Action Strip (only when paused in-match) */}
        {isPaused && (
          <div className="uiv4-pause-bar" data-testid="uiv4-pause-quick-bar">
            <button
              type="button"
              className="uiv4-btn uiv4-btn-primary uiv4-btn-sm"
              data-testid="btn-resume-game"
              onClick={() => dispatch({ type: 'RESUME_SESSION' })}
            >
              ادامه بازی
            </button>
            <button
              type="button"
              className="uiv4-btn uiv4-btn-surface uiv4-btn-sm"
              data-testid="btn-restart-game"
              onClick={() => dispatch({ type: 'RESTART_SESSION' })}
            >
              شروع مجدد
            </button>
            <button
              type="button"
              className="uiv4-btn uiv4-btn-danger uiv4-btn-sm"
              data-testid="btn-return-title"
              onClick={() => dispatch({ type: 'RETURN_TO_TITLE' })}
            >
              خروج به منو
            </button>
          </div>
        )}

        {/* Scrollable Content (>= 80% viewport height in menu) */}
        <div className="uiv4-modal-body" data-testid="uiv4-settings-body">
          {activeTab === 'gfx' && (
            <SectionErrorBoundary sectionName="settings-gfx">
              <GfxTabPanel state={state} dispatch={dispatch} showToast={showToast} />
            </SectionErrorBoundary>
          )}
          {activeTab === 'controls' && (
            <SectionErrorBoundary sectionName="settings-controls">
              <ControlsTabPanel state={state} dispatch={dispatch} showToast={showToast} />
            </SectionErrorBoundary>
          )}
          {activeTab === 'loadout' && (
            <SectionErrorBoundary sectionName="settings-loadout">
              <LoadoutTabPanel
                state={state}
                dispatch={dispatch}
                showToast={showToast}
                inMatch={inMatch}
                spinAccess={spinAccess}
                redeemOpen={redeemOpen}
                setRedeemOpen={setRedeemOpen}
              />
            </SectionErrorBoundary>
          )}
          {activeTab === 'audio' && (
            <SectionErrorBoundary sectionName="settings-audio">
              <AudioTabPanel state={state} dispatch={dispatch} showToast={showToast} />
            </SectionErrorBoundary>
          )}
          {activeTab === 'advanced' && (
            <SectionErrorBoundary sectionName="settings-advanced">
              <AdvancedTabPanel
                state={state}
                dispatch={dispatch}
                showToast={showToast}
                confirmResetAll={confirmResetAll}
                setConfirmResetAll={setConfirmResetAll}
                handleUnlockCheats={handleUnlockCheats}
              />
            </SectionErrorBoundary>
          )}

          {/* Discreet access code input & hidden Admin Theme Preview panel (locked for regular users) */}
          <div className="uiv4-access-footer">
            {!adminThemeState.unlocked ? (
              <form
                className="uiv4-secret-gate"
                data-testid="uiv4-admin-access-gate"
                onSubmit={handleSubmitAccessCode}
              >
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  className="uiv4-secret-input"
                  data-testid="uiv4-admin-code-input"
                  aria-label="کد دسترسی"
                  placeholder="کد دسترسی..."
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="uiv4-secret-btn"
                  data-testid="uiv4-admin-code-submit"
                >
                  تایید
                </button>
              </form>
            ) : (
              <div
                className="uiv4-admin-panel"
                data-testid="uiv4-admin-theme-panel"
                data-active-theme={adminThemeState.theme}
              >
                <div className="uiv4-admin-panel-head">
                  <span className="uiv4-admin-panel-title">پنل ادمین (پیش‌نمایش تم‌ها)</span>
                  <button
                    type="button"
                    className="uiv4-admin-lock-btn"
                    data-testid="uiv4-admin-lock-btn"
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'cancel' });
                      lockUiV4AdminTheme();
                    }}
                  >
                    قفل کردن پنل ادمین
                  </button>
                </div>

                <div className="uiv4-admin-theme-grid" role="radiogroup" aria-label="انتخاب تم پیش‌نمایش منوی اصلی">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={adminThemeState.theme === 'default'}
                    data-testid="uiv4-theme-opt-default"
                    className={`uiv4-admin-theme-btn${adminThemeState.theme === 'default' ? ' is-active' : ''}`}
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      setUiV4AdminPreviewTheme('default');
                    }}
                  >
                    <span className="uiv4-admin-theme-dot is-default" aria-hidden="true" />
                    <span>تم پیش‌فرض (تاکتیکال سبزآبی)</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={adminThemeState.theme === 'christmas'}
                    data-testid="uiv4-theme-opt-christmas"
                    className={`uiv4-admin-theme-btn is-christmas${adminThemeState.theme === 'christmas' ? ' is-active' : ''}`}
                    onClick={() => {
                      dispatch({ type: 'FEEDBACK', kind: 'tap' });
                      setUiV4AdminPreviewTheme('christmas');
                    }}
                  >
                    <span className="uiv4-admin-theme-dot is-christmas" aria-hidden="true" />
                    <span>تم کریسمس (Christmas UI - آزمایشی)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export const SettingsModalV4: React.FC = React.memo(() => (
  <SectionErrorBoundary sectionName="settings-modal">
    <SettingsModalV4Inner />
  </SectionErrorBoundary>
));
