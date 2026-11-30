/**
 * Single source of truth for UI 4 «مینیمال» versioning and changelog.
 *
 * Stage progression (15 total versions):
 *  - Alpha: Alpha 1 .. Alpha 5
 *  - Beta:  Beta 1  .. Beta 5
 *  - Final: نهایی 1 .. نهایی 5
 *
 * To bump the UI 4 version, ONLY edit `UI_V4_VERSION` and prepend a new entry to `UI_V4_CHANGELOG`.
 * Both the UI labels (switcher, corner badges, About section) and PWA cache ID in vite.config.ts
 * derive automatically from this file.
 */

export type UiV4VersionStage = 'alpha' | 'beta' | 'final';
export type UiV4VersionNumber = 1 | 2 | 3 | 4 | 5;

export interface UiV4VersionSpec {
  stage: UiV4VersionStage;
  number: UiV4VersionNumber;
}

export type UiV4ChangelogCategory = 'fixes' | 'ui' | 'features';

export interface UiV4ChangelogSection {
  category: UiV4ChangelogCategory;
  titleFa: string;
  badgeEn: string;
  itemsFa: readonly string[];
}

export interface UiV4ChangelogEntry {
  version: UiV4VersionSpec;
  appVersion?: string;
  label: string;
  itemsFa: readonly string[];
  sections?: readonly UiV4ChangelogSection[];
}

/** CURRENT UI 4 VERSION — edit ONLY this object to bump version */
export const UI_V4_VERSION: UiV4VersionSpec = {
  stage: 'alpha',
  number: 1,
};

export function formatUiV4StageLabel(spec: UiV4VersionSpec = UI_V4_VERSION): string {
  const num = Math.max(1, Math.min(5, Math.floor(spec.number)));
  if (spec.stage === 'alpha') return `Alpha ${num}`;
  if (spec.stage === 'beta') return `Beta ${num}`;
  return `نهایی ${num}`;
}

export function formatUiV4FullLabel(spec: UiV4VersionSpec = UI_V4_VERSION): string {
  return `UI 4 · ${formatUiV4StageLabel(spec)}`;
}

export function formatUiV4OptionLabelFa(spec: UiV4VersionSpec = UI_V4_VERSION): string {
  return `مینیمال · ${formatUiV4StageLabel(spec)}`;
}

/** ASCII-safe cache tag automatically read by vite.config.ts to refresh PWA cache on every bump */
export function formatUiV4CacheTag(spec: UiV4VersionSpec = UI_V4_VERSION): string {
  const num = Math.max(1, Math.min(5, Math.floor(spec.number)));
  return `v4-${spec.stage}-${num}`;
}

export function getNextUiV4Version(spec: UiV4VersionSpec): UiV4VersionSpec | null {
  if (spec.number < 5) {
    return { stage: spec.stage, number: (spec.number + 1) as UiV4VersionNumber };
  }
  if (spec.stage === 'alpha') return { stage: 'beta', number: 1 };
  if (spec.stage === 'beta') return { stage: 'final', number: 1 };
  return null;
}

export const UI_V4_STAGE = UI_V4_VERSION.stage;
export const UI_V4_STAGE_LABEL = formatUiV4StageLabel(UI_V4_VERSION);
export const UI_V4_FULL_LABEL = formatUiV4FullLabel(UI_V4_VERSION);
export const UI_V4_TITLE_FA = 'مینیمال';
export const UI_V4_OPTION_LABEL_FA = formatUiV4OptionLabelFa(UI_V4_VERSION);
export const UI_V4_CACHE_TAG = formatUiV4CacheTag(UI_V4_VERSION);

export const UI_V4_STAGE_NOTICE_FA =
  UI_V4_VERSION.stage === 'alpha'
    ? `رابط مینیمال در نسخهٔ آزمایشی (${UI_V4_STAGE_LABEL}) است — کاملاً تخت، سبک و سریع بدون بلور.`
    : UI_V4_VERSION.stage === 'beta'
      ? `رابط مینیمال در نسخهٔ بتا (${UI_V4_STAGE_LABEL}) است.`
      : `رابط مینیمال نسخهٔ پایدار (${UI_V4_STAGE_LABEL}).`;

export const UI_V4_CHANGELOG: readonly UiV4ChangelogEntry[] = [
  {
    version: { stage: 'alpha', number: 1 },
    appVersion: 'v1.0.6',
    label: 'v1.0.6',
    sections: [
      {
        category: 'ui',
        titleFa: 'بازطراحی گردونه و پیش‌نمایش سلاح‌ها',
        badgeEn: 'Spin Redesign & 60fps',
        itemsFa: [
          'بازطراحی کامل بخش «گردونه اسپین» به ساختار دو مرحله‌ای (ویترین گردونه‌ها و صفحه اختصاصی گردونه) با چیدمان فشرده و بدون اسکرول روی موبایل.',
          'جایگزینی پیش‌نمایش سه‌بعدی زنده داخل منوی اسپین با اسلایدر ۷ زاویه کم‌حجم از مدل واقعی سلاح‌های گرم (به همراه نمای واقعی داخل دوربین هنگام نشانه / ADS) و ۶ زاویه برای کاتانا.',
          'حفظ ۶۰ فریم‌برثانیه در موبایل با رندر آف‌اسکرین تک‌باره تصاویر و اجرای تمام انیمیشن‌ها فقط با Transform و Opacity.',
        ],
      },
      {
        category: 'fixes',
        titleFa: 'بررسی کدبیس و رفع باگ‌ها',
        badgeEn: 'Audit & Bug Fixes',
        itemsFa: [
          'رفع تداخل تایمر تغییر مرحله هنگام جابه‌جایی سریع بین تب‌های گردونه، اسکین‌ها و کد ردیم.',
          'بهبود کنترل لمسی چرخش سلاح در پیش‌نمایش سه‌بعدی هنگام قطع ناگهانی لمس (Pointer Cancel) روی موبایل.',
          'بازبینی کامل کدها و اطمینان از پاک‌سازی کامل انیمیشن‌های منو هنگام ورود به مسابقه.',
        ],
      },
    ],
    itemsFa: [
      'بازطراحی کامل بخش «گردونه اسپین» به ساختار دو مرحله‌ای (ویترین گردونه‌ها و صفحه اختصاصی گردونه) با چیدمان فشرده و بدون اسکرول روی موبایل.',
      'جایگزینی پیش‌نمایش سه‌بعدی زنده داخل منوی اسپین با اسلایدر ۷ زاویه کم‌حجم از مدل واقعی سلاح‌های گرم (به همراه نمای واقعی داخل دوربین هنگام نشانه / ADS) و ۶ زاویه برای کاتانا.',
      'حفظ ۶۰ فریم‌برثانیه در موبایل با رندر آف‌اسکرین تک‌باره تصاویر و اجرای تمام انیمیشن‌ها فقط با Transform و Opacity.',
      'رفع تداخل تایمر تغییر مرحله هنگام جابه‌جایی سریع بین تب‌های گردونه، اسکین‌ها و کد ردیم.',
      'بهبود کنترل لمسی چرخش سلاح در پیش‌نمایش سه‌بعدی هنگام قطع ناگهانی لمس (Pointer Cancel) روی موبایل.',
      'بازبینی کامل کدها و اطمینان از پاک‌سازی کامل انیمیشن‌های منو هنگام ورود به مسابقه.',
    ],
  },
  {
    version: { stage: 'alpha', number: 1 },
    appVersion: 'v1.0.5',
    label: 'v1.0.5',
    sections: [
      {
        category: 'features',
        titleFa: 'امکانات جدید',
        badgeEn: 'New Features',
        itemsFa: [
          'افزوده شدن افکت‌های صوتی سبک و تاکتیکال (Web Audio API) برای تعامل با دکمه‌های منو و جوایز.',
          'اضافه شدن انتخاب سریع مود بازی آفلاین (تیم دث‌مچ، فقط اسنایپر و همه علیه همه) در صفحه اصلی.',
          'اضافه شدن بخش شخصی‌سازی رنگ، شکل و اندازه نشانه‌گیر (Crosshair) در تنظیمات.',
        ],
      },
      {
        category: 'ui',
        titleFa: 'بهبود رابط کاربری و بهینه‌سازی',
        badgeEn: 'UI & Mobile FPS',
        itemsFa: [
          'اضافه شدن دکمه «راهنما» در نوار بالا برای آموزش انیمیشنی و مرحله‌به‌مرحله بخش‌های منو.',
          'بهینه‌سازی تخصصی رندرینگ و حافظه برای اجرای روان‌تر و کاهش لگ روی موبایل.',
          'غیرفعال شدن بخش بازی و آنلاین در منوی قدیمی لیکوئید گلس (UI 3) و کاهش افکت‌های سنگین آن برای رفع لگ؛ برای تجربه کامل بازی از منوی جدید (UI 4) استفاده کنید.',
        ],
      },
    ],
    itemsFa: [
      'افزوده شدن افکت‌های صوتی سبک و تاکتیکال (Web Audio API) برای تعامل با دکمه‌های منو و جوایز.',
      'اضافه شدن انتخاب سریع مود بازی آفلاین (تیم دث‌مچ، فقط اسنایپر و همه علیه همه) در صفحه اصلی.',
      'اضافه شدن بخش شخصی‌سازی رنگ، شکل و اندازه نشانه‌گیر (Crosshair) در تنظیمات.',
      'اضافه شدن دکمه «راهنما» در نوار بالا برای آموزش انیمیشنی و مرحله‌به‌مرحله بخش‌های منو.',
      'بهینه‌سازی تخصصی رندرینگ و حافظه برای اجرای روان‌تر و کاهش لگ روی موبایل.',
      'غیرفعال شدن بخش بازی و آنلاین در منوی قدیمی لیکوئید گلس (UI 3) و کاهش افکت‌های سنگین آن برای رفع لگ؛ برای تجربه کامل بازی از منوی جدید (UI 4) استفاده کنید.',
    ],
  },
  {
    version: { stage: 'alpha', number: 1 },
    appVersion: 'v1.0.4',
    label: 'v1.0.4',
    sections: [
      {
        category: 'features',
        titleFa: 'امکانات جدید',
        badgeEn: 'New Features',
        itemsFa: [
          'اضافه شدن دکمه تغییر سریع درجه سختی بات‌ها (آسان، متوسط، سخت) در صفحه اصلی.',
          'اضافه شدن بخش «ماموریت‌ها» به جای تب تکراری سلاح‌ها با امکان دریافت اسپین رایگان.',
        ],
      },
      {
        category: 'ui',
        titleFa: 'بازطراحی و بهبود ظاهر',
        badgeEn: 'UI Polish',
        itemsFa: [
          'اصلاح و یکپارچه‌سازی اتصال نوار بالا و نوار عمودی سمت چپ منو.',
        ],
      },
    ],
    itemsFa: [
      'اضافه شدن دکمه تغییر سریع درجه سختی بات‌ها (آسان، متوسط، سخت) در صفحه اصلی.',
      'اضافه شدن بخش «ماموریت‌ها» به جای تب تکراری سلاح‌ها با امکان دریافت اسپین رایگان.',
      'اصلاح و یکپارچه‌سازی اتصال نوار بالا و نوار عمودی سمت چپ منو.',
    ],
  },
  {
    version: { stage: 'alpha', number: 1 },
    appVersion: 'v1.0.3',
    label: 'v1.0.3',
    sections: [
      {
        category: 'features',
        titleFa: 'امکانات جدید',
        badgeEn: 'New Features',
        itemsFa: [
          'اضافه شدن منوی کشویی انتخاب سریع سلاح‌ها در صفحه اصلی.',
          'اضافه شدن پس‌زمینه پویا با تغییر خودکار و سبک.',
        ],
      },
      {
        category: 'ui',
        titleFa: 'بازطراحی و بهبود ظاهر',
        badgeEn: 'UI Polish',
        itemsFa: [
          'بازطراحی آیکون‌های بخش آنلاین، صفحه چرخش گوشی و یکدست‌سازی تم منو.',
          'ارتقای انیمیشن‌های منو و آیکون‌ها با بهینه‌سازی کامل برای موبایل (بدون افت FPS).',
        ],
      },
      {
        category: 'fixes',
        titleFa: 'بررسی و رفع باگ‌ها',
        badgeEn: 'Audit & Fixes',
        itemsFa: [
          'بررسی کامل کدها، بهینه‌سازی مصرف GPU در بازی و رفع باگ‌های جزئی.',
        ],
      },
    ],
    itemsFa: [
      'اضافه شدن منوی کشویی انتخاب سریع سلاح‌ها در صفحه اصلی.',
      'بازطراحی آیکون‌های بخش آنلاین، صفحه چرخش گوشی و یکدست‌سازی تم منو.',
      'ارتقای انیمیشن‌های منو و آیکون‌ها با بهینه‌سازی کامل برای موبایل (بدون افت FPS).',
      'اضافه شدن پس‌زمینه پویا، بررسی کامل کدها و رفع باگ‌های جزئی.',
    ],
  },
  {
    version: { stage: 'alpha', number: 1 },
    appVersion: 'v1.0.2',
    label: 'Alpha 1',
    sections: [
      {
        category: 'fixes',
        titleFa: 'رفع باگ‌ها',
        badgeEn: 'Bug Fixes',
        itemsFa: [
          'رفع باگ باز ماندن دوربین/اسکوپ اسلحه روی صفحه آمار پایان مسابقه.',
          'رفع تداخل (Overlap) بنر شروع راند و شمارش معکوس (۳-۲-۱) در بخش آنلاین.',
        ],
      },
      {
        category: 'ui',
        titleFa: 'بازطراحی و بهبود ظاهر',
        badgeEn: 'UI Redesign',
        itemsFa: [
          'بازطراحی کامل صفحه آمار پایان مسابقه و بخش رأی‌گیری مپ.',
          'ارتقای ظاهر اسکوربورد تیم‌های آلفا و براوو در بالای صفحه آنلاین.',
          'بهینه‌سازی ظاهر منوی اصلی، یکپارچه‌سازی بخش تنظیمات و سلاح‌ها، و تغییر استایل دکمه شروع آفلاین.',
        ],
      },
      {
        category: 'features',
        titleFa: 'امکانات جدید',
        badgeEn: 'New Features',
        itemsFa: [
          'اضافه شدن نوار ابزار عمودی سمت چپ منو (آمار، کد هدیه، اخبار و کنترل سریع) با انیمیشن کشویی نرم و بهینه برای موبایل.',
          'اضافه شدن نشانگر نوتیفیکیشن قرمز روی دکمه اسپین.',
        ],
      },
    ],
    itemsFa: [
      'رفع باگ باز ماندن دوربین/اسکوپ اسلحه روی صفحه آمار پایان مسابقه.',
      'رفع تداخل (Overlap) بنر شروع راند و شمارش معکوس (۳-۲-۱) در بخش آنلاین.',
      'بازطراحی کامل صفحه آمار پایان مسابقه و بخش رأی‌گیری مپ.',
      'ارتقای ظاهر اسکوربورد تیم‌های آلفا و براوو در بالای صفحه آنلاین.',
      'بهینه‌سازی ظاهر منوی اصلی، یکپارچه‌سازی بخش تنظیمات و سلاح‌ها، و تغییر استایل دکمه شروع آفلاین.',
      'اضافه شدن نوار ابزار عمودی سمت چپ منو (آمار، کد هدیه، اخبار و کنترل سریع) با انیمیشن کشویی نرم و بهینه برای موبایل.',
      'اضافه شدن نشانگر نوتیفیکیشن قرمز روی دکمه اسپین.',
    ],
  },
];
