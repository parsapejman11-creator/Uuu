import React from 'react';
import {
  UI_V3_OPTION_LABEL_FA,
  UI_V3_STAGE_LABEL,
  UI_V3_STAGE_NOTICE_FA,
  type AppUiVersionId,
} from './uiV3Store';
import {
  UI_V4_OPTION_LABEL_FA,
  UI_V4_STAGE_LABEL,
  UI_V4_STAGE_NOTICE_FA,
} from '../ui-v4/uiV4Store';

interface UiModeSwitcher3WayProps {
  preferredUi: AppUiVersionId;
  activeUi: AppUiVersionId;
  pendingNoticeFa: string | null;
  variant: 'legacy' | 'v3' | 'v4';
  onSelectUi: (next: AppUiVersionId) => void;
}

export const UiModeSwitcher3Way: React.FC<UiModeSwitcher3WayProps> = React.memo(
  ({ preferredUi, activeUi, pendingNoticeFa, variant, onSelectUi }) => {
    const activeStageNotice =
      preferredUi === 'v4'
        ? UI_V4_STAGE_NOTICE_FA
        : preferredUi === 'v3'
          ? UI_V3_STAGE_NOTICE_FA
          : null;
    const activeStageLabel =
      preferredUi === 'v4'
        ? UI_V4_STAGE_LABEL
        : preferredUi === 'v3'
          ? UI_V3_STAGE_LABEL
          : null;

    if (variant === 'v4') {
      return (
        <div
          className="uiv4-switcher-box"
          data-testid="ui-version-switcher"
          data-active-ui={activeUi}
          data-preferred-ui={preferredUi}
          dir="rtl"
        >
          <div className="uiv4-switcher-head">
            <span className="uiv4-row-label">انتخاب رابط کاربری</span>
            {activeStageLabel && (
              <span
                className="uiv4-alpha-badge"
                data-testid="ui-switch-alpha-tag"
                title={activeStageNotice ?? undefined}
              >
                <bdi dir="ltr">{activeStageLabel}</bdi>
              </span>
            )}
          </div>
          <div className="uiv4-switcher-grid" role="radiogroup" aria-label="انتخاب رابط کاربری">
            <button
              type="button"
              role="radio"
              aria-checked={preferredUi === 'legacy'}
              data-testid="btn-select-ui-legacy"
              className={`uiv4-switcher-btn ${preferredUi === 'legacy' ? 'is-active' : ''}`}
              onClick={() => onSelectUi('legacy')}
            >
              UI قدیمی
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={preferredUi === 'v3'}
              data-testid="btn-select-ui-v3"
              title={UI_V3_STAGE_NOTICE_FA}
              className={`uiv4-switcher-btn ${preferredUi === 'v3' ? 'is-active' : ''}`}
              onClick={() => onSelectUi('v3')}
            >
              {UI_V3_OPTION_LABEL_FA}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={preferredUi === 'v4'}
              data-testid="btn-select-ui-v4"
              title={UI_V4_STAGE_NOTICE_FA}
              className={`uiv4-switcher-btn ${preferredUi === 'v4' ? 'is-active' : ''}`}
              onClick={() => onSelectUi('v4')}
            >
              {UI_V4_OPTION_LABEL_FA}
            </button>
          </div>
          {pendingNoticeFa && (
            <div className="uiv4-notice" role="status" data-testid="ui-switch-pending-notice">
              {pendingNoticeFa}
            </div>
          )}
        </div>
      );
    }

    if (variant === 'legacy') {
      return (
        <div
          className="legacy-ui-switch-bar"
          data-testid="ui-version-switcher"
          data-active-ui={activeUi}
          data-preferred-ui={preferredUi}
          dir="rtl"
        >
          <div className="legacy-ui-switch-head">
            <div className="legacy-ui-switch-label">
              <span>نسخهٔ رابط کاربری</span>
              {activeStageLabel && (
                <span
                  className="legacy-ui-alpha-mark"
                  data-testid="ui-switch-alpha-tag"
                  title={activeStageNotice ?? undefined}
                >
                  {activeStageLabel}
                </span>
              )}
            </div>
            <div className="legacy-ui-segmented legacy-ui-segmented-3way" role="radiogroup" aria-label="انتخاب رابط کاربری">
              <button
                type="button"
                role="radio"
                aria-checked={preferredUi === 'legacy'}
                data-testid="btn-select-ui-legacy"
                className={`legacy-ui-seg-btn ${preferredUi === 'legacy' ? 'active' : ''}`}
                onClick={() => onSelectUi('legacy')}
              >
                UI قدیمی
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={preferredUi === 'v3'}
                data-testid="btn-select-ui-v3"
                title={UI_V3_STAGE_NOTICE_FA}
                className={`legacy-ui-seg-btn ${preferredUi === 'v3' ? 'active' : ''}`}
                onClick={() => onSelectUi('v3')}
              >
                {UI_V3_OPTION_LABEL_FA}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={preferredUi === 'v4'}
                data-testid="btn-select-ui-v4"
                title={UI_V4_STAGE_NOTICE_FA}
                className={`legacy-ui-seg-btn ${preferredUi === 'v4' ? 'active' : ''}`}
                onClick={() => onSelectUi('v4')}
              >
                {UI_V4_OPTION_LABEL_FA}
              </button>
            </div>
          </div>
          {pendingNoticeFa ? (
            <div className="legacy-ui-switch-note is-pending" role="status" data-testid="ui-switch-pending-notice">
              {pendingNoticeFa}
            </div>
          ) : activeStageNotice ? (
            <div className="legacy-ui-switch-note">{activeStageNotice}</div>
          ) : null}
        </div>
      );
    }

    return (
      <div
        className="uiv3-switcher-box"
        data-testid="ui-version-switcher"
        data-active-ui={activeUi}
        data-preferred-ui={preferredUi}
        dir="rtl"
      >
        <div className="uiv3-switcher-head">
          <div className="uiv3-switcher-title-row">
            <span className="uiv3-setting-title">انتخاب رابط کاربری</span>
            {activeStageLabel && (
              <span
                className="uiv3-stage-pill"
                data-testid="ui-switch-alpha-tag"
                title={activeStageNotice ?? undefined}
              >
                {activeStageLabel}
              </span>
            )}
          </div>
          <span className="uiv3-setting-desc uiv3-switcher-one-line">
            تغییر میان UI قدیمی، لیکوید گلس و مینیمال بدون تغییر در منطق بازی
          </span>
        </div>
        <div className="uiv3-segmented-3way" role="radiogroup" aria-label="انتخاب رابط کاربری">
          <button
            type="button"
            role="radio"
            aria-checked={preferredUi === 'legacy'}
            data-testid="btn-select-ui-legacy"
            className={`uiv3-seg-btn ${preferredUi === 'legacy' ? 'is-active' : ''}`}
            onClick={() => onSelectUi('legacy')}
          >
            UI قدیمی
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={preferredUi === 'v3'}
            data-testid="btn-select-ui-v3"
            title={UI_V3_STAGE_NOTICE_FA}
            className={`uiv3-seg-btn ${preferredUi === 'v3' ? 'is-active' : ''}`}
            onClick={() => onSelectUi('v3')}
          >
            {UI_V3_OPTION_LABEL_FA}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={preferredUi === 'v4'}
            data-testid="btn-select-ui-v4"
            title={UI_V4_STAGE_NOTICE_FA}
            className={`uiv3-seg-btn ${preferredUi === 'v4' ? 'is-active' : ''}`}
            onClick={() => onSelectUi('v4')}
          >
            {UI_V4_OPTION_LABEL_FA}
          </button>
        </div>
        {pendingNoticeFa && (
          <div className="uiv3-pending-notice" role="status" data-testid="ui-switch-pending-notice">
            {pendingNoticeFa}
          </div>
        )}
      </div>
    );
  }
);
