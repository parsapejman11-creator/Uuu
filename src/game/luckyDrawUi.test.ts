import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETIC_ITEMS,
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_KATANA_CHRISTMAS_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
  getSpinBannerItems,
} from './cosmetics';
import {
  CHRISTMAS_KATANA_SPIN_BANNER,
  CHRISTMAS_KATANA_SPIN_BANNER_ID,
  CHRISTMAS_SNIPER_SPIN_BANNER,
  CHRISTMAS_SNIPER_SPIN_BANNER_ID,
  CHRISTMAS_SPIN_BANNER,
  CHRISTMAS_SPIN_BANNER_ID,
  SPIN_BANNERS,
  getSpinBannerConfig,
  getVisibleSpinBanners,
} from './spins.config';
import {
  CHRISTMAS_DRAW_SNOWFLAKES,
  CHRISTMAS_SHOWCASE_SLIDES_META,
  LUCKY_DRAW_BOARD_SIZE,
  LUCKY_DRAW_CLOCKWISE_ORDER,
  SHOWCASE_CYCLE_INTERVAL_MS,
  advanceShowcaseSlide,
  buildLuckyDrawBoard,
  computeLuckyDrawSpinPlan,
  formatCompactGrandCaption,
  formatCompactPrizeName,
  getWeaponSliderMeta,
  isChristmasLegendaryWin,
  resolveActiveSpinStep,
  resolvePrizeIconKind,
  resolveSlideTransitionDirection,
  resolveStartOrderPos,
  resolveSwipeDelta,
  shouldShowChristmasLuckyDraw,
  stepSlideIndex,
} from './luckyDrawUi';

test('Christmas Lucky Draw visibility is strictly gated behind admin theme-christmas (parsa343501)', () => {
  assert.equal(shouldShowChristmasLuckyDraw({ unlocked: false, theme: 'default' }), false);
  assert.equal(shouldShowChristmasLuckyDraw({ unlocked: false, theme: 'christmas' }), false);
  assert.equal(shouldShowChristmasLuckyDraw({ unlocked: true, theme: 'default' }), false);
  assert.equal(shouldShowChristmasLuckyDraw({ unlocked: true, theme: 'christmas' }), true);

  assert.equal(SPIN_BANNERS.length, 6);
  const regular = getVisibleSpinBanners(false);
  assert.equal(regular.length, 6);
  assert.equal(
    regular.some(
      (b) =>
        b.id === CHRISTMAS_SPIN_BANNER_ID ||
        b.id === CHRISTMAS_SNIPER_SPIN_BANNER_ID ||
        b.id === CHRISTMAS_KATANA_SPIN_BANNER_ID
    ),
    false
  );

  const christmas = getVisibleSpinBanners(true);
  assert.equal(christmas.length, 9);
  assert.equal(christmas[0].id, CHRISTMAS_SPIN_BANNER_ID);
  assert.equal(christmas[1].id, CHRISTMAS_SNIPER_SPIN_BANNER_ID);
  assert.equal(christmas[2].id, CHRISTMAS_KATANA_SPIN_BANNER_ID);
  assert.equal(CHRISTMAS_SPIN_BANNER.featuredItemId, LEGENDARY_AK47_CHRISTMAS_ID);
  assert.equal(CHRISTMAS_SNIPER_SPIN_BANNER.featuredItemId, LEGENDARY_SNIPER_CHRISTMAS_ID);
  assert.equal(CHRISTMAS_KATANA_SPIN_BANNER.featuredItemId, LEGENDARY_KATANA_CHRISTMAS_ID);
  assert.equal(getSpinBannerConfig(CHRISTMAS_SPIN_BANNER_ID).featuredItemId, LEGENDARY_AK47_CHRISTMAS_ID);
  assert.equal(
    getSpinBannerConfig(CHRISTMAS_SNIPER_SPIN_BANNER_ID).featuredItemId,
    LEGENDARY_SNIPER_CHRISTMAS_ID
  );
  assert.equal(
    getSpinBannerConfig(CHRISTMAS_KATANA_SPIN_BANNER_ID).featuredItemId,
    LEGENDARY_KATANA_CHRISTMAS_ID
  );
});

test('Christmas showcase metadata & snowflake budgets satisfy 60fps mobile constraints', () => {
  assert.equal(SHOWCASE_CYCLE_INTERVAL_MS, 3000);
  assert.equal(CHRISTMAS_SHOWCASE_SLIDES_META.length, 4);
  assert.equal(advanceShowcaseSlide(0, 4), 1);
  assert.equal(advanceShowcaseSlide(3, 4), 0);
  assert.equal(advanceShowcaseSlide(0, 1), 0);

  // Strictly within 12-15 snowflakes budget
  assert.ok(CHRISTMAS_DRAW_SNOWFLAKES.length >= 12 && CHRISTMAS_DRAW_SNOWFLAKES.length <= 15);
  for (const flake of CHRISTMAS_DRAW_SNOWFLAKES) {
    assert.ok(flake.leftPct > 0 && flake.leftPct < 100);
    assert.ok(flake.durationSec >= 7);
  }
});

test('buildLuckyDrawBoard always keeps Grand Prize first and preserves exact guaranteed winner slot', () => {
  const akPool = getSpinBannerItems('ak47_inferno');
  const lastCommon = akPool[akPool.length - 1];
  const board = buildLuckyDrawBoard(akPool, 'ak_inferno_reaper', lastCommon.id, LUCKY_DRAW_BOARD_SIZE);

  assert.equal(board.length, LUCKY_DRAW_BOARD_SIZE);
  assert.equal(board[0].id, 'ak_inferno_reaper');
  assert.equal(
    board.some((item) => item.id === lastCommon.id),
    true
  );

  const xmasPool = getSpinBannerItems(CHRISTMAS_SPIN_BANNER_ID);
  const xmasBoard = buildLuckyDrawBoard(
    xmasPool,
    LEGENDARY_AK47_CHRISTMAS_ID,
    LEGENDARY_AK47_CHRISTMAS_ID,
    LUCKY_DRAW_BOARD_SIZE
  );
  assert.equal(xmasBoard.length, 12);
  assert.equal(xmasBoard[0].id, LEGENDARY_AK47_CHRISTMAS_ID);
});

test('computeLuckyDrawSpinPlan decelerates smoothly (ease-out) and lands on exact winner slot', () => {
  assert.equal(LUCKY_DRAW_CLOCKWISE_ORDER.length, 12);
  assert.equal(new Set(LUCKY_DRAW_CLOCKWISE_ORDER).size, 12);

  const plan = computeLuckyDrawSpinPlan({
    boardLength: 12,
    winSlotIndex: 7,
    rarity: 'legendary',
    startOrderPos: 0,
    reducedMotion: false,
  });

  assert.equal(plan.steps[plan.steps.length - 1], 7);
  assert.equal(plan.stepTimesMs[0], 0);
  assert.equal(plan.stepTimesMs[plan.stepTimesMs.length - 1], plan.totalDurationMs);

  // Verify monotonically increasing hop intervals (ease-out deceleration toward the end)
  const firstHopMs = plan.stepTimesMs[2] - plan.stepTimesMs[1];
  const lastHopMs =
    plan.stepTimesMs[plan.stepTimesMs.length - 1] - plan.stepTimesMs[plan.stepTimesMs.length - 2];
  assert.ok(lastHopMs > firstHopMs * 2.5, `Expected ease-out slowdown: first=${firstHopMs}, last=${lastHopMs}`);

  const mid = resolveActiveSpinStep(plan, plan.totalDurationMs * 0.5);
  assert.equal(mid.done, false);

  const end = resolveActiveSpinStep(plan, plan.totalDurationMs + 50);
  assert.equal(end.done, true);
  assert.equal(end.slotIndex, 7);

  // Reduced motion snaps immediately
  const rmPlan = computeLuckyDrawSpinPlan({
    boardLength: 12,
    winSlotIndex: 5,
    rarity: 'epic',
    reducedMotion: true,
  });
  assert.equal(rmPlan.steps.length, 1);
  assert.equal(rmPlan.steps[0], 5);
});

test('isChristmasLegendaryWin detects Candy Cane Sovereign, Frostbite Sovereign, and Christmas banner legendary wins', () => {
  const candyCane = COSMETIC_ITEMS.find((i) => i.id === LEGENDARY_AK47_CHRISTMAS_ID)!;
  const frostbite = COSMETIC_ITEMS.find((i) => i.id === LEGENDARY_SNIPER_CHRISTMAS_ID)!;
  const inferno = COSMETIC_ITEMS.find((i) => i.id === 'ak_inferno_reaper')!;
  const common = COSMETIC_ITEMS.find((i) => i.id === 'tracer_cyan')!;

  assert.equal(isChristmasLegendaryWin(CHRISTMAS_SPIN_BANNER_ID, candyCane), true);
  assert.equal(isChristmasLegendaryWin(CHRISTMAS_SNIPER_SPIN_BANNER_ID, frostbite), true);
  assert.equal(isChristmasLegendaryWin('ak47_inferno', inferno), false);
  assert.equal(isChristmasLegendaryWin(CHRISTMAS_SPIN_BANNER_ID, common), false);
  assert.equal(isChristmasLegendaryWin(CHRISTMAS_SNIPER_SPIN_BANNER_ID, common), false);
});

test('Prize SVG icon mapping, compact tile labels, and 1-line caption formatter cover all categories cleanly', () => {
  assert.equal(resolvePrizeIconKind('ak47_skin'), 'ak47');
  assert.equal(resolvePrizeIconKind('tracer_color'), 'tracer');
  assert.equal(resolvePrizeIconKind('muzzle_flash'), 'flash');
  assert.equal(resolvePrizeIconKind('name_frame'), 'frame');
  assert.equal(resolvePrizeIconKind('name_badge'), 'badge');
  assert.equal(resolvePrizeIconKind('kill_icon'), 'kill_icon');
  assert.equal(resolvePrizeIconKind('crosshair_color'), 'crosshair');

  const candyCane = COSMETIC_ITEMS.find((i) => i.id === LEGENDARY_AK47_CHRISTMAS_ID)!;
  assert.equal(formatCompactPrizeName(candyCane), 'AK-47 کندی کین');

  const compactCaption = formatCompactGrandCaption(CHRISTMAS_SPIN_BANNER.subtitleFa);
  assert.ok(compactCaption.length <= 64);
  assert.ok(compactCaption.length >= 12);
});

test('Weapon slider metadata provides 7 slides (with Active ADS View) for firearms and 6 slides for melee Katana', () => {
  const firearmIds = [
    LEGENDARY_AK47_CHRISTMAS_ID,
    LEGENDARY_SNIPER_CHRISTMAS_ID,
    'ak_inferno_reaper',
    'awm_void_piercer',
    'm249_tempest_aegis',
    'spas12_eclipse_breacher',
    'rpg_nova_dragon',
  ];

  for (const weaponId of firearmIds) {
    const slides = getWeaponSliderMeta(weaponId);
    assert.equal(slides.length, 7, `Expected 7 slides for firearm ${weaponId}`);
    assert.deepEqual(
      slides.map((s) => s.id),
      ['full', 'three_quarter', 'optic', 'detail', 'fire', 'kill', 'ads_view']
    );
    for (const slide of slides) {
      assert.ok(slide.titleFa.length > 0);
      assert.ok(slide.subtitleFa.length > 0);
      assert.ok(slide.badgeFa.includes('/۷'));
    }
  }

  const katanaSlides = getWeaponSliderMeta('katana_sakura_moonblade');
  assert.equal(katanaSlides.length, 6, 'Melee Katana must remain at 6 slides without ADS view');
  assert.deepEqual(
    katanaSlides.map((s) => s.id),
    ['full', 'three_quarter', 'optic', 'detail', 'fire', 'kill']
  );
  for (const slide of katanaSlides) {
    assert.ok(slide.titleFa.length > 0);
    assert.ok(slide.subtitleFa.length > 0);
    assert.ok(slide.badgeFa.includes('/۶'));
  }

  assert.equal(stepSlideIndex(0, 1, 6), 1);
  assert.equal(stepSlideIndex(5, 1, 6), 0);
  assert.equal(stepSlideIndex(0, -1, 6), 5);
  assert.equal(stepSlideIndex(0, 1, 1), 0);

  assert.equal(resolveSwipeDelta(200, 150, 32), 1);
  assert.equal(resolveSwipeDelta(150, 200, 32), -1);
  assert.equal(resolveSwipeDelta(150, 165, 32), 0);
});

test('resolveStartOrderPos and resolveSlideTransitionDirection handle consecutive spins and wrapped slides', () => {
  // LUCKY_DRAW_CLOCKWISE_ORDER is [0, 1, 2, 3, 7, 11, 10, 9, 8, 4, 5, 6]
  assert.equal(resolveStartOrderPos(null, 12), 0);
  assert.equal(resolveStartOrderPos(undefined, 12), 0);
  assert.equal(resolveStartOrderPos(7, 12), 4);
  assert.equal(resolveStartOrderPos(11, 12), 5);
  assert.equal(resolveStartOrderPos(6, 12), 11);
  assert.equal(resolveStartOrderPos(99, 12), 0);
  assert.equal(resolveStartOrderPos(3, 6), 3);

  // Explicit delta takes precedence (used by arrow buttons and swipes)
  assert.equal(resolveSlideTransitionDirection(0, 6, 7, -1), -1);
  assert.equal(resolveSlideTransitionDirection(6, 0, 7, 1), 1);

  // Shortest wrapped path when jumping via dots
  assert.equal(resolveSlideTransitionDirection(6, 0, 7), 1);
  assert.equal(resolveSlideTransitionDirection(0, 6, 7), -1);
  assert.equal(resolveSlideTransitionDirection(1, 3, 7), 1);
  assert.equal(resolveSlideTransitionDirection(4, 2, 7), -1);
  assert.equal(resolveSlideTransitionDirection(2, 2, 7), 1);
});


