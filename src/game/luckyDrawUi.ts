/**
 * Pure UI & choreography helpers for the redesigned Tactical Lucky Draw
 * and exclusive Snowy Christmas Lucky Draw.
 * Fully decoupled from React/DOM so every rule is fast & unit-testable via node:test.
 */

import type { CosmeticCategory, CosmeticItem, CosmeticRarity } from './cosmetics';
import {
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_KATANA_CHRISTMAS_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
} from './cosmetics';
import {
  CHRISTMAS_KATANA_SPIN_BANNER_ID,
  CHRISTMAS_SNIPER_SPIN_BANNER_ID,
  CHRISTMAS_SPIN_BANNER_ID,
  type SpinBannerId,
} from './spins.config';

export const LUCKY_DRAW_BOARD_SIZE = 12;
export const SHOWCASE_CYCLE_INTERVAL_MS = 3000;

/**
 * Perimeter-first clockwise traversal order for a 4x3 (12-card) Lucky Draw grid:
 * Row 0: 0  1  2  3
 * Row 1: 4  5  6  7
 * Row 2: 8  9 10 11
 * Path goes smoothly around the outer ring, then sweeps the inner 2 cards.
 */
export const LUCKY_DRAW_CLOCKWISE_ORDER: readonly number[] = Object.freeze([
  0, 1, 2, 3, 7, 11, 10, 9, 8, 4, 5, 6,
]);

export interface LuckyDrawSpinPlan {
  readonly steps: readonly number[];
  readonly stepTimesMs: readonly number[];
  readonly totalDurationMs: number;
  readonly winSlotIndex: number;
}

export interface ActiveSpinStep {
  readonly stepIndex: number;
  readonly slotIndex: number;
  readonly progress01: number;
  readonly done: boolean;
}

export interface ChristmasDrawSnowflake {
  readonly id: number;
  readonly leftPct: number;
  readonly sizePx: number;
  readonly kind: 'dot' | 'crystal';
  readonly durationSec: number;
  readonly delaySec: number;
  readonly swayPx: number;
  readonly opacity: number;
}

export interface ChristmasShowcaseSlideMeta {
  readonly id: 'full_body' | 'holo_optic' | 'charm_lights' | 'frost_kill';
  readonly titleFa: string;
  readonly subtitleFa: string;
  readonly tagFa: string;
  readonly accentHex: string;
  readonly fallbackGradient: string;
}

/**
 * 14 ultra-lightweight deterministic snowflakes (strictly within the 12-15 budget)
 * animated exclusively with GPU translate3d() inside a contained layer.
 */
export const CHRISTMAS_DRAW_SNOWFLAKES: readonly ChristmasDrawSnowflake[] = Object.freeze([
  { id: 1, leftPct: 5, sizePx: 12, kind: 'crystal', durationSec: 8.6, delaySec: -1.4, swayPx: 14, opacity: 0.78 },
  { id: 2, leftPct: 12, sizePx: 4, kind: 'dot', durationSec: 10.2, delaySec: -5.8, swayPx: -11, opacity: 0.62 },
  { id: 3, leftPct: 19, sizePx: 6, kind: 'dot', durationSec: 7.9, delaySec: -2.9, swayPx: 12, opacity: 0.74 },
  { id: 4, leftPct: 26, sizePx: 11, kind: 'crystal', durationSec: 9.4, delaySec: -7.1, swayPx: -13, opacity: 0.7 },
  { id: 5, leftPct: 33, sizePx: 4, kind: 'dot', durationSec: 11.0, delaySec: -4.2, swayPx: 10, opacity: 0.56 },
  { id: 6, leftPct: 41, sizePx: 13, kind: 'crystal', durationSec: 8.2, delaySec: -0.7, swayPx: -14, opacity: 0.82 },
  { id: 7, leftPct: 48, sizePx: 5, kind: 'dot', durationSec: 9.8, delaySec: -6.3, swayPx: 11, opacity: 0.68 },
  { id: 8, leftPct: 56, sizePx: 5, kind: 'dot', durationSec: 10.6, delaySec: -3.5, swayPx: -12, opacity: 0.64 },
  { id: 9, leftPct: 63, sizePx: 12, kind: 'crystal', durationSec: 8.8, delaySec: -8.0, swayPx: 13, opacity: 0.76 },
  { id: 10, leftPct: 71, sizePx: 4, kind: 'dot', durationSec: 11.2, delaySec: -2.1, swayPx: -10, opacity: 0.58 },
  { id: 11, leftPct: 78, sizePx: 6, kind: 'dot', durationSec: 8.0, delaySec: -4.9, swayPx: 12, opacity: 0.72 },
  { id: 12, leftPct: 85, sizePx: 11, kind: 'crystal', durationSec: 9.2, delaySec: -6.7, swayPx: -13, opacity: 0.75 },
  { id: 13, leftPct: 91, sizePx: 5, kind: 'dot', durationSec: 10.0, delaySec: -1.6, swayPx: 9, opacity: 0.65 },
  { id: 14, leftPct: 96, sizePx: 4, kind: 'dot', durationSec: 9.0, delaySec: -5.2, swayPx: -9, opacity: 0.6 },
]);

export const CHRISTMAS_SHOWCASE_SLIDES_META: readonly ChristmasShowcaseSlideMeta[] = Object.freeze([
  {
    id: 'full_body',
    titleFa: 'نمای کامل بدنه آبنبات‌چوبی',
    subtitleFa: 'یاقوتی براق، سفید برفی و قطعات طلای صیقلی',
    tagFa: 'زاویه ۱ از ۴',
    accentHex: '#7dd3fc',
    fallbackGradient: 'linear-gradient(135deg, #102042 0%, #3b0d24 55%, #0c172e 100%)',
  },
  {
    id: 'holo_optic',
    titleFa: 'دوربین هولوگرافیک اختصاصی',
    subtitleFa: 'قاب سفید و طلایی با رتیکل درخشان دانه برف',
    tagFa: 'زاویه ۲ از ۴',
    accentHex: '#38bdf8',
    fallbackGradient: 'linear-gradient(135deg, #0b1b3a 0%, #15355a 50%, #0d162c 100%)',
  },
  {
    id: 'charm_lights',
    titleFa: 'آویز زنگوله طلایی و ریسه لوله',
    subtitleFa: 'نشان سه‌بعدی برف تپنده و چراغانی ریز کریسمس',
    tagFa: 'زاویه ۳ از ۴',
    accentHex: '#fbbf24',
    fallbackGradient: 'linear-gradient(135deg, #2d0d1d 0%, #3f280c 52%, #0e1830 100%)',
  },
  {
    id: 'frost_kill',
    titleFa: 'افکت شلیک و کشتن یخی-طلایی',
    subtitleFa: 'شعله دهانه کریستالی و ردگلوله یخی-طلایی',
    tagFa: 'زاویه ۴ از ۴',
    accentHex: '#93c5fd',
    fallbackGradient: 'linear-gradient(135deg, #091d3b 0%, #164e63 50%, #1c1936 100%)',
  },
]);

const RARITY_PRIORITY: Readonly<Record<CosmeticRarity, number>> = {
  mythic: 0,
  legendary: 1,
  epic: 2,
  rare: 3,
  common: 4,
};

/**
 * Strict gate: Christmas Snowy Lucky Draw & Auto-Cycling Showcase Banner
 * are ONLY visible when Admin theme-christmas (parsa343501) is active.
 */
export function shouldShowChristmasLuckyDraw(adminThemeState: {
  unlocked: boolean;
  theme: string;
}): boolean {
  return Boolean(adminThemeState.unlocked && adminThemeState.theme === 'christmas');
}

/**
 * Checks whether a spin win should trigger the icy-gold Christmas Legendary reveal & jingle bell fanfare.
 */
export function isChristmasLegendaryWin(
  bannerId: SpinBannerId,
  item: Pick<CosmeticItem, 'id' | 'rarity'>
): boolean {
  return (
    item.id === LEGENDARY_AK47_CHRISTMAS_ID ||
    item.id === LEGENDARY_SNIPER_CHRISTMAS_ID ||
    item.id === LEGENDARY_KATANA_CHRISTMAS_ID ||
    ((bannerId === CHRISTMAS_SPIN_BANNER_ID ||
      bannerId === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
      bannerId === CHRISTMAS_KATANA_SPIN_BANNER_ID) &&
      item.rarity === 'legendary')
  );
}

/**
 * Advances the auto-cycling showcase slide index cleanly.
 */
export function advanceShowcaseSlide(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? Math.floor(currentIndex) : 0;
  return ((safeCurrent + 1) % totalSlides + totalSlides) % totalSlides;
}

/**
 * Builds a deterministic 12-card Tactical Lucky Draw board from any banner's full item pool.
 * - Slot 0 is always the banner's Grand Prize (`featuredItemId`).
 * - Remaining slots are sorted by rarity (Epic -> Rare -> Common) for clear visual hierarchy.
 * - When `guaranteedItemId` is supplied (the cryptographic outcome of `executeLuckySpin`),
 *   it is guaranteed to be placed on the board so the highlight runner always lands on the exact winner.
 */
export function buildLuckyDrawBoard(
  pool: readonly CosmeticItem[],
  featuredItemId: string,
  guaranteedItemId?: string | null,
  maxSlots = LUCKY_DRAW_BOARD_SIZE
): CosmeticItem[] {
  if (pool.length === 0) return [];
  const cap = Math.max(1, Math.min(maxSlots, pool.length));

  const featured = pool.find((item) => item.id === featuredItemId) ?? pool[0];
  const rest = pool
    .filter((item) => item.id !== featured.id)
    .sort((a, b) => RARITY_PRIORITY[a.rarity] - RARITY_PRIORITY[b.rarity]);

  const board: CosmeticItem[] = [featured, ...rest.slice(0, cap - 1)];

  if (guaranteedItemId && !board.some((item) => item.id === guaranteedItemId)) {
    const winner = pool.find((item) => item.id === guaranteedItemId);
    if (winner) {
      let replaceIdx = -1;
      for (let i = board.length - 1; i >= 1; i--) {
        if (board[i].rarity === winner.rarity) {
          replaceIdx = i;
          break;
        }
      }
      if (replaceIdx === -1) {
        replaceIdx = board.length - 1;
      }
      board[replaceIdx] = winner;
    }
  }

  return board;
}

/**
 * Resolves the traversal order index matching a given grid slot index (0..11)
 * so consecutive spins start seamlessly from the tile where the previous spin landed.
 */
export function resolveStartOrderPos(activeSlotIndex: number | null | undefined, boardLength: number): number {
  if (activeSlotIndex === null || activeSlotIndex === undefined || !Number.isFinite(activeSlotIndex)) {
    return 0;
  }
  const safeLen = Math.max(1, Math.floor(boardLength));
  if (safeLen === LUCKY_DRAW_BOARD_SIZE) {
    const idx = LUCKY_DRAW_CLOCKWISE_ORDER.indexOf(Math.floor(activeSlotIndex));
    return idx >= 0 ? idx : 0;
  }
  const clamped = Math.floor(activeSlotIndex);
  return clamped >= 0 && clamped < safeLen ? clamped : 0;
}

/**
 * Computes a smooth ease-out highlight traversal plan around the Lucky Draw grid.
 * Starts crisp & brisk, decelerates smoothly with a power-curve ease-out,
 * and stops dead-center on `winSlotIndex`.
 */
export function computeLuckyDrawSpinPlan(params: {
  boardLength: number;
  winSlotIndex: number;
  rarity: CosmeticRarity;
  startOrderPos?: number;
  reducedMotion?: boolean;
}): LuckyDrawSpinPlan {
  const safeLen = Math.max(1, Math.floor(params.boardLength));
  const safeWin = Math.max(0, Math.min(safeLen - 1, Math.floor(params.winSlotIndex)));

  if (params.reducedMotion || safeLen === 1) {
    return {
      steps: [safeWin],
      stepTimesMs: [0],
      totalDurationMs: 120,
      winSlotIndex: safeWin,
    };
  }

  // Build valid traversal order for the actual board length
  const order =
    safeLen === LUCKY_DRAW_BOARD_SIZE
      ? LUCKY_DRAW_CLOCKWISE_ORDER
      : Array.from({ length: safeLen }, (_, idx) => idx);

  const startPos = ((Math.floor(params.startOrderPos ?? 0) % safeLen) + safeLen) % safeLen;
  const winPos = Math.max(0, order.indexOf(safeWin));
  const fullLaps = params.rarity === 'mythic' || params.rarity === 'legendary' ? 4 : 3;
  const deltaToWin = (winPos - startPos + safeLen) % safeLen;
  const totalHops = fullLaps * safeLen + (deltaToWin === 0 ? safeLen : deltaToWin);

  const totalDurationMs =
    params.rarity === 'mythic'
      ? 3650
      : params.rarity === 'legendary'
        ? 3400
        : 2950;

  const steps: number[] = [];
  const stepTimesMs: number[] = [];

  // Map each hop index i in [0..totalHops] to a timestamp using ease-in of time (= ease-out of velocity!)
  // Velocity is high when progress is small, and slows smoothly toward the final landing hop.
  const exponent = 2.65;
  for (let i = 0; i <= totalHops; i++) {
    const orderIdx = (startPos + i) % safeLen;
    steps.push(order[orderIdx]);
    const u = i / totalHops;
    // Blend 12% linear base + 88% power curve so opening hops stay lively & readable (~40ms)
    // while the final 6 hops decelerate dramatically (~160ms -> 240ms -> 340ms)
    const timeRatio = 0.14 * u + 0.86 * Math.pow(u, exponent);
    stepTimesMs.push(Math.round(timeRatio * totalDurationMs));
  }
  stepTimesMs[0] = 0;
  stepTimesMs[stepTimesMs.length - 1] = totalDurationMs;

  return {
    steps,
    stepTimesMs,
    totalDurationMs,
    winSlotIndex: safeWin,
  };
}

/**
 * Resolves the currently illuminated board slot at `elapsedMs` in O(log N) / fast scan.
 */
export function resolveActiveSpinStep(plan: LuckyDrawSpinPlan, elapsedMs: number): ActiveSpinStep {
  const lastIdx = plan.steps.length - 1;
  if (lastIdx <= 0 || elapsedMs >= plan.totalDurationMs) {
    return {
      stepIndex: Math.max(0, lastIdx),
      slotIndex: plan.winSlotIndex,
      progress01: 1,
      done: true,
    };
  }
  const safeElapsed = Math.max(0, elapsedMs);
  let lo = 0;
  let hi = lastIdx;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (plan.stepTimesMs[mid] <= safeElapsed) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return {
    stepIndex: lo,
    slotIndex: plan.steps[lo],
    progress01: Math.min(1, safeElapsed / Math.max(1, plan.totalDurationMs)),
    done: lo >= lastIdx,
  };
}

export type PrizeIconKind =
  | 'ak47'
  | 'sniper'
  | 'lmg'
  | 'shotgun'
  | 'katana'
  | 'rpg'
  | 'tracer'
  | 'flash'
  | 'frame'
  | 'badge'
  | 'kill_icon'
  | 'crosshair';

const CATEGORY_TO_ICON_KIND: Readonly<Record<CosmeticCategory, PrizeIconKind>> = {
  ak47_skin: 'ak47',
  sniper_skin: 'sniper',
  m249_skin: 'lmg',
  shotgun_skin: 'shotgun',
  katana_skin: 'katana',
  rpg_skin: 'rpg',
  tracer_color: 'tracer',
  muzzle_flash: 'flash',
  crosshair_color: 'crosshair',
  name_frame: 'frame',
  name_badge: 'badge',
  kill_icon: 'kill_icon',
};

/** Maps any cosmetic prize category to a distinct tactical SVG icon kind (no repetitive + fallbacks). */
export function resolvePrizeIconKind(category: CosmeticCategory): PrizeIconKind {
  return CATEGORY_TO_ICON_KIND[category] ?? 'badge';
}

const COMPACT_PRIZE_LABELS: Readonly<Record<string, string>> = {
  ak_candy_cane_sovereign: 'AK-47 کندی کین',
  ak_inferno_reaper: 'AK-47 اینفرنو',
  awm_void_piercer: 'اسنایپ ووید',
  awm_frostbite_sovereign: 'AWM یخزده',
  m249_tempest_aegis: 'تیربار تمپست',
  spas12_eclipse_breacher: 'شاتگان اکلیپس',
  katana_sakura_moonblade: 'کاتانا ساکورا',
  katana_frostbite_sovereign: 'کاتانا یخزده',
  rpg_nova_dragon: 'آرپی‌جی نُوا',
};

/** Returns a short, complete label for 12-card tiles so names stay legible without awkward cutoffs. */
export function formatCompactPrizeName(item: Pick<CosmeticItem, 'id' | 'nameFa'>): string {
  return COMPACT_PRIZE_LABELS[item.id] ?? item.nameFa;
}

/** Condenses any banner subtitle into a crisp 1-line summary (<= 64 chars) to preserve 100vh fit. */
export function formatCompactGrandCaption(subtitleFa: string, maxChars = 64): string {
  const clean = subtitleFa.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const clauses = clean.split('،');
  let out = clauses[0].trim();
  for (let i = 1; i < clauses.length; i++) {
    const candidate = `${out}، ${clauses[i].trim()}`;
    if (candidate.length <= maxChars) {
      out = candidate;
    } else {
      break;
    }
  }
  if (out.length <= maxChars) return out;
  return `${out.slice(0, maxChars - 1).trim()}…`;
}

export type LuckyDrawStage = 'showcase' | 'draw';

export type WeaponShowcaseAngleId =
  | 'full'
  | 'three_quarter'
  | 'optic'
  | 'detail'
  | 'fire'
  | 'kill'
  | 'ads_view';

export interface WeaponSlideMeta {
  readonly id: WeaponShowcaseAngleId;
  readonly titleFa: string;
  readonly subtitleFa: string;
  readonly badgeFa: string;
}

interface WeaponAngleDescriptions {
  readonly full: string;
  readonly three_quarter: string;
  readonly optic: string;
  readonly detail: string;
  readonly fire: string;
  readonly kill: string;
  readonly ads_view?: string;
}

const WEAPON_SLIDE_DESCRIPTIONS: Readonly<Record<string, WeaponAngleDescriptions>> = {
  ak_candy_cane_sovereign: {
    full: 'نمای کامل بدنه یاقوتی-برفی، قنداق طرح آبنبات و لوله طلایی در بازی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه و ریسه چراغانی ریز روی محافظ دست',
    optic: 'نمای نزدیک دوربین هولوگرافیک اختصاصی با رتیکل درخشان دانه برف',
    detail: 'نمای نزدیک آویز زنگوله طلایی، نشان برفی بدنه و خشاب آبنباتی',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک با شعله ستاره‌ای یخی-طلایی و پاشش جرقه‌های برفی',
    ads_view: 'نمای واقعی داخل دوربین هولوگرافیک هنگام ایم (ADS) با رتیکل درخشان دانه برف',
  },
  ak_inferno_reaper: {
    full: 'نمای کامل بدنه مشکی ابسیدین با رگه‌های گدازه و حکاکی طلایی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه با حلقه‌های طلایی و کانال گدازه روی لوله',
    optic: 'نمای نزدیک دوربین رفلکس اختصاصی ابسیدین-طلایی و نقطه نشانه‌گیری',
    detail: 'نمای نزدیک نشان الماسی طلایی، خشاب حکاکی‌شده و بدنه میانی',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک اینفرنو با جرقه‌های آتشین و امواج انرژی نارنجی',
    ads_view: 'نمای واقعی داخل دوربین رفلکس ابسیدین هنگام ایم (ADS) و نقطه آتشین مرکز',
  },
  awm_void_piercer: {
    full: 'نمای کامل اسنایپر دوربرد با شاسی سفید-کربنی، دوپایه و لوله سنگین',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه خطوط پلاسما و محافظ لبه کیهانی',
    optic: 'نمای نزدیک دوربین تاکتیکی ۸x با لنز رنگین‌کمانی و رینگ بنفش',
    detail: 'نمای نزدیک هسته انرژی معلق وسط بدنه، گلنگدن و خشاب نوری',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک پرتو پلاسمای فیروزه‌ای-بنفش و حلقه شوک کیهانی',
    ads_view: 'نمای واقعی زوم ۸x داخل لنز اسکوپ کیهانی با کراس‌هیر هولوگرافیک',
  },
  awm_frostbite_sovereign: {
    full: 'نمای کامل اسنایپر یخ‌زده با بدنه نقره‌ای-برفی و کریستال‌های یخ سه‌بعدی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه رگه‌های درخشان یخی و لوله تیتانیوم یخ‌زده',
    optic: 'نمای نزدیک دوربین باز هولوگرافیک چیپ‌مانند با فریم نورانی آبی یخی',
    detail: 'نمای نزدیک آویز دانه برف متحرک، کریستال‌های یخ بدنه و خشاب بلوری',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک خط یخی شفاف با جرقه برفی و افکت خردشدن یخ هنگام کشتن',
    ads_view: 'نمای واقعی دوربین باز هولوگرافیک (بدون محدودیت دید محیطی) هنگام ایم (ADS)',
  },
  m249_tempest_aegis: {
    full: 'نمای کامل تیربار میتیک کرومی-سرخ با دوپایه کرومی و لوله خنک‌شونده',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه باله‌های هولوگرافیک و کاور بالایی سفید',
    optic: 'نمای نزدیک دوربین رفلکس بال‌دار میتیک با رتیکل لوزی آبی-سرخ',
    detail: 'نمای نزدیک نوار فشنگ درخشان، جعبه‌فشنگ صدتایی و نمایشگر کیل',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک رگبار طوفانی با قوس‌های برقی آبی و جرقه‌های سرخ',
    ads_view: 'نمای واقعی بازشده دوربین هولوگرافیک بال‌دار هنگام ایم (ADS) و رتیکل لوزی',
  },
  spas12_eclipse_breacher: {
    full: 'نمای کامل شاتگان میتیک مشکی-طلایی با محافظ حرارتی و قنداق طلایی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه خطوط خورشیدی بدنه و پمپ تاکتیکی طلایی',
    optic: 'نمای نزدیک دوربین هولوگرافیک ماه‌گرفتگی با حلقه درخشان طلایی',
    detail: 'نمای نزدیک هسته سیاه‌چاله چرخان، حلقه‌های کسوف و نمایشگر کیل',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک ساچمه‌های طلایی با موج شوک ابرنواختری و جرقه‌ها',
    ads_view: 'نمای واقعی بازشده دوربین هولوگرافیک ماه‌گرفتگی هنگام ایم (ADS) و حلقه طلایی',
  },
  katana_sakura_moonblade: {
    full: 'نمای کامل تیغه خمیده فولاد دمشقی با لبه نوری صورتی و دسته ابریشمی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه انحنای تیغه، منگوله ابریشمی و رون‌های ماه',
    optic: 'نمای نزدیک لبه برنده نورانی ساکورا، نقش دمشقی و طوق رزگلد',
    detail: 'نمای نزدیک محافظ تسوبا نیلوفر رزگلد و بافت الماسی دسته کاتانا',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای ضربه برش درخشان به همراه گرداب گلبرگ‌های ساکورا',
  },
  katana_frostbite_sovereign: {
    full: 'نمای کامل تیغه خمیده کریستال یخی و سفید برفی با نقش دانه برف درخشان',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه کریستال‌های یخ روی تیغه و لبه نقره‌ای-آبی',
    optic: 'نمای نزدیک محافظ تسوبا دانه برف شش‌پر طلایی-نقره‌ای و نگین یاقوتی',
    detail: 'نمای نزدیک دسته آبنبات‌چوبی یاقوتی-سفید و آویز زنگوله طلایی متحرک',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور همراه با رد ضربه هلالی یخی',
    kill: 'نمای افکت کشتن انجماد و خردشدن تکه‌های کریستال یخ روی زمین',
  },
  rpg_nova_dragon: {
    full: 'نمای کامل راکت‌انداز اژدها با کلاهک پلاسمای زمردی و اگزوز طلایی',
    three_quarter: 'زاویه سه‌رخ ۴۵ درجه بالک‌های اژدها و رگه‌های سبز روی لوله',
    optic: 'نمای نزدیک مگسک و قوس نشانه‌گیری طلایی با نقطه زمردی مرکز',
    detail: 'نمای نزدیک هسته زمردی چرخان با رینگ‌های ژیروسکوپی طلایی کلاهک',
    fire: 'نمای واقعی اول‌شخص در دست اپراتور (دقیقاً مشابه حالت داخل مچ)',
    kill: 'نمای شلیک راکت با رد پلاسمای زمردی و انفجار جرقه‌های طلایی',
    ads_view: 'نمای واقعی ایم‌گرفته (ADS) داخل قوس هدف‌گیری اژدها با نشانگر زمردی',
  },
};

const ANGLE_META_MELEE: ReadonlyArray<{
  id: Exclude<WeaponShowcaseAngleId, 'ads_view'>;
  titleFa: string;
  badgeFa: string;
}> = [
  { id: 'full', titleFa: 'نمای کامل از بغل', badgeFa: '۱/۶' },
  { id: 'three_quarter', titleFa: 'زاویه سه‌رخ (۴۵°)', badgeFa: '۲/۶' },
  { id: 'optic', titleFa: 'لبه تیغه و نقش دمشقی', badgeFa: '۳/۶' },
  { id: 'detail', titleFa: 'تسوبا و دسته کاتانا', badgeFa: '۴/۶' },
  { id: 'fire', titleFa: 'نمای اول‌شخص', badgeFa: '۵/۶' },
  { id: 'kill', titleFa: 'ضربه و افکت ساکورا', badgeFa: '۶/۶' },
];

const ANGLE_META_FROSTBITE_KATANA: ReadonlyArray<{
  id: Exclude<WeaponShowcaseAngleId, 'ads_view'>;
  titleFa: string;
  badgeFa: string;
}> = [
  { id: 'full', titleFa: 'نمای کامل تیغه کریستالی', badgeFa: '۱/۶' },
  { id: 'three_quarter', titleFa: 'زاویه سه‌رخ (۴۵°)', badgeFa: '۲/۶' },
  { id: 'optic', titleFa: 'محافظ دانه برف و تیغه', badgeFa: '۳/۶' },
  { id: 'detail', titleFa: 'دسته آبنباتی و زنگوله طلایی', badgeFa: '۴/۶' },
  { id: 'fire', titleFa: 'نمای اول‌شخص و رد یخی', badgeFa: '۵/۶' },
  { id: 'kill', titleFa: 'افکت خردشدن یخ هنگام کشتن', badgeFa: '۶/۶' },
];

const ANGLE_META_FIREARM: ReadonlyArray<{
  id: WeaponShowcaseAngleId;
  titleFa: string;
  badgeFa: string;
}> = [
  { id: 'full', titleFa: 'نمای کامل از بغل', badgeFa: '۱/۷' },
  { id: 'three_quarter', titleFa: 'زاویه سه‌رخ (۴۵°)', badgeFa: '۲/۷' },
  { id: 'optic', titleFa: 'دوربین / مگسک (ADS)', badgeFa: '۳/۷' },
  { id: 'detail', titleFa: 'خشاب، آویز و بدنه', badgeFa: '۴/۷' },
  { id: 'fire', titleFa: 'نمای اول‌شخص', badgeFa: '۵/۷' },
  { id: 'kill', titleFa: 'شلیک و افکت اختصاصی', badgeFa: '۶/۷' },
  { id: 'ads_view', titleFa: 'نمای واقعی داخل دوربین (ADS)', badgeFa: '۷/۷' },
];

export function weaponHasAdsSlide(featuredItemId: string): boolean {
  return (
    featuredItemId !== 'katana_sakura_moonblade' &&
    featuredItemId !== LEGENDARY_KATANA_CHRISTMAS_ID
  );
}

/**
 * Returns 7 multi-angle showcase slide descriptors (including Active ADS Scope View) for firearms,
 * and 6 slides for melee weapons (like Katana) that have no ADS scope.
 */
export function getWeaponSliderMeta(featuredItemId: string): readonly WeaponSlideMeta[] {
  const desc =
    WEAPON_SLIDE_DESCRIPTIONS[featuredItemId] ?? WEAPON_SLIDE_DESCRIPTIONS.ak_inferno_reaper;
  if (!weaponHasAdsSlide(featuredItemId)) {
    const meleeTemplates =
      featuredItemId === LEGENDARY_KATANA_CHRISTMAS_ID
        ? ANGLE_META_FROSTBITE_KATANA
        : ANGLE_META_MELEE;
    return meleeTemplates.map((tpl) => ({
      id: tpl.id,
      titleFa: tpl.titleFa,
      subtitleFa: desc[tpl.id],
      badgeFa: tpl.badgeFa,
    }));
  }
  return ANGLE_META_FIREARM.map((tpl) => ({
    id: tpl.id,
    titleFa: tpl.titleFa,
    subtitleFa: desc[tpl.id] ?? desc.optic,
    badgeFa: tpl.badgeFa,
  }));
}

/** Steps circularly across slides by delta (+1, -1, etc.). */
export function stepSlideIndex(currentIndex: number, delta: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? Math.floor(currentIndex) : 0;
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return (((safeCurrent + safeDelta) % totalSlides) + totalSlides) % totalSlides;
}

/** Resolves horizontal touch/pointer swipe direction beyond thresholdPx. */
export function resolveSwipeDelta(startX: number, endX: number, thresholdPx = 32): -1 | 0 | 1 {
  const dx = endX - startX;
  if (Math.abs(dx) < thresholdPx) return 0;
  return dx < 0 ? 1 : -1;
}

/**
 * Resolves directional slide direction (1 = forward/next, -1 = backward/prev)
 * across wrapped carousels so clicking dots or wrapping 7->1 animates smoothly.
 */
export function resolveSlideTransitionDirection(
  prevIndex: number,
  nextIndex: number,
  totalSlides: number,
  explicitDelta?: number
): -1 | 1 {
  if (explicitDelta !== undefined && explicitDelta !== 0) {
    return explicitDelta > 0 ? 1 : -1;
  }
  if (totalSlides <= 1 || prevIndex === nextIndex) return 1;
  const forwardDist = (nextIndex - prevIndex + totalSlides) % totalSlides;
  const backwardDist = (prevIndex - nextIndex + totalSlides) % totalSlides;
  return forwardDist <= backwardDist ? 1 : -1;
}



