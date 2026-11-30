/**
 * Pure, unit-testable state & step metadata helpers for the manual UI 4 «راهنما» Tour.
 * Strictly user-initiated via the top-bar Help button — ZERO automatic timers or intervals.
 *
 * ZERO React/DOM/Three.js imports.
 */

export type UiV4GuideStep = 1 | 2 | 3;

export const UI_V4_GUIDE_TOTAL_STEPS = 3;

export interface UiV4GuideStepConfig {
  readonly step: UiV4GuideStep;
  readonly badgeFa: string;
  readonly titleFa: string;
  readonly bodyFa: string;
  readonly nextLabelFa: string;
}

export const UI_V4_GUIDE_STEPS: readonly UiV4GuideStepConfig[] = Object.freeze([
  {
    step: 1,
    badgeFa: 'مرحله ۱ از ۳',
    titleFa: 'نوار دسترسی سریع',
    bodyFa: 'آمار، کد هدیه، اخبار و تنظیمات صدا در این نوار قرار دارند.',
    nextLabelFa: 'بعدی',
  },
  {
    step: 2,
    badgeFa: 'مرحله ۲ از ۳',
    titleFa: 'تعویض سریع سلاح‌ها',
    bodyFa: 'برای تعویض سریع اسلحه در هر اسلات، مستقیم روی تفنگها بزنید.',
    nextLabelFa: 'بعدی',
  },
  {
    step: 3,
    badgeFa: 'مرحله ۳ از ۳',
    titleFa: 'مود و سختی بات‌ها',
    bodyFa: 'از اینجا مود بازی آفلاین (تیم دث‌مچ، اسنایپر یا همه علیه همه) و درجه سختی بات‌ها را سریع تغییر دهید.',
    nextLabelFa: 'پایان',
  },
]);

export function startUiV4Guide(): UiV4GuideStep {
  return 1;
}

export function getNextUiV4GuideStep(current: UiV4GuideStep | null): UiV4GuideStep | null {
  if (current === 1) return 2;
  if (current === 2) return 3;
  return null;
}

export function getUiV4GuideStepMeta(step: UiV4GuideStep): UiV4GuideStepConfig {
  return UI_V4_GUIDE_STEPS.find((item) => item.step === step) ?? UI_V4_GUIDE_STEPS[0];
}
