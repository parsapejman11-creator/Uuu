import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_UI_V3_PREFERENCES,
  UI_V3_CONTROL_LAYOUT_STORAGE_KEY,
  UI_V3_PREFS_STORAGE_KEY,
  isValidAppUiVersion,
  loadUiV3Preferences,
  loadV3ControlLayout,
  normalizeActiveUiVersion,
  resolveThreeWayUiSwitch,
  saveUiV3Preferences,
  saveV3ControlLayout,
} from '../ui-v3/uiV3Store';
import { resolveHudV3ControlsStyle } from '../ui-v3/hudV3Helpers';
import {
  DAILY_MISSIONS_STORAGE_KEY,
  UI_V4_BOT_DIFFICULTY_CYCLE,
  UI_V4_CACHE_TAG,
  UI_V4_CHANGELOG,
  UI_V4_CONTROL_LAYOUT_STORAGE_KEY,
  UI_V4_DAILY_MISSIONS,
  UI_V4_DESERT_BG_HD,
  UI_V4_DESERT_BG_LITE,
  UI_V4_FPS_ORDER,
  UI_V4_FULL_LABEL,
  UI_V4_GFX_PRESET_ORDER,
  UI_V4_GUIDE_STEPS,
  UI_V4_GUIDE_TOTAL_STEPS,
  UI_V4_MENU_BG_INTERVAL_MS,
  UI_V4_OPTION_LABEL_FA,
  UI_V4_PERSIAN_TILE_BG,
  UI_V4_QUICK_LOADOUT_SLOTS,
  UI_V4_SKIN_FX_ORDER,
  UI_V4_SPIN_BLOCKED_MSG_FA,
  UI_V4_STAGE,
  UI_V4_STAGE_LABEL,
  UI_V4_VERSION,
  OFFLINE_GAME_MODE_CYCLE,
  OFFLINE_GAME_MODE_STORAGE_KEY,
  claimDailyMissionReward,
  computeUiV4ViewportBudget,
  consumeSettingsV4InitialTab,
  createFreshDailyMissionsState,
  formatUiV4CacheTag,
  formatUiV4ShortWeaponName,
  formatUiV4StageLabel,
  getDailyMissionsView,
  getNextOfflineGameMode,
  getNextUiV4BotDifficulty,
  getNextUiV4GuideStep,
  getNextUiV4MenuBgIndex,
  getNextUiV4Version,
  getOfflineGameModeMeta,
  getUiV4BotDifficultyMeta,
  getUiV4GuideStepMeta,
  getUiV4QuickLoadoutSlotMeta,
  getUiV4QuickLoadoutSlotWeapons,
  getUiV4SidebarPanelIndex,
  loadDailyMissionsState,
  loadOfflineGameMode,
  loadV4ControlLayout,
  normalizeOfflineGameMode,
  recordDailyMissionEvent,
  replaceUiV4LoadoutSlot,
  requestSettingsV4InitialTab,
  resetV4ControlLayoutStorage,
  resolveOfflineBotModeProfile,
  resolveOfflineModeWeaponIndices,
  resolveUiV4DesertBackdropUrl,
  resolveUiV4MenuBackdrops,
  resolveUiV4SidebarSwitchDirection,
  resolveUiV4SpinAvailability,
  saveDailyMissionsState,
  saveOfflineGameMode,
  saveV4ControlLayout,
  selectNearestFfaTarget,
  shouldRunUiV4MenuBgTimer,
  startUiV4Guide,
  UI_V4_CHRISTMAS_LIGHTS,
  UI_V4_CHRISTMAS_SNOWFLAKES,
  getUiV4AdminThemeState,
  lockUiV4AdminTheme,
  setUiV4AdminPreviewTheme,
  syncBodyChristmasThemeClass,
  tryUnlockUiV4AdminTheme,
  verifyUiV4AdminPasscode,
  toggleUiV4QuickLoadoutSlot,
  toggleUiV4SidebarPanel,
} from './uiV4Store';
import { WEAPON_CATALOG, type WeaponId } from '../game/rules';
import {
  ALL_SETTINGS_STORAGE_KEYS,
  CROSSHAIR_COLOR_OPTIONS,
  HUD_CROSSHAIR_COLOR_STORAGE_KEY,
  getCrosshairColorHex,
  getDefaultControlLayout,
  hasSavedCrosshairColor,
  loadCrosshairColor,
  normalizeCrosshairColor,
  resolveEffectiveCrosshairColor,
  saveCrosshairColor,
} from '../game/controlLayout';
import { getUiSoundProfile, triggerUiFeedback, type UiFeedbackKind } from '../utils/uiFeedback';
import {
  LEGENDARY_AK47_ID,
  LEGENDARY_RPG_ID,
  MYTHIC_M249_ID,
  awardFreeSpins,
  createInitialCosmeticsState,
  unlockCosmeticItem,
  validateCosmeticsState,
  type CosmeticsState,
} from '../game/cosmetics';
import {
  createInitialRedeemLockoutState,
  recordRedeemFailure,
  verifyRedeemCodeServer,
} from '../game/redeem';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

test('UI v4 Alpha 1 version constants, 15-step progression, and cache tag', () => {
  assert.deepEqual(UI_V4_VERSION, { stage: 'alpha', number: 1 });
  assert.equal(UI_V4_STAGE, 'alpha');
  assert.equal(UI_V4_STAGE_LABEL, 'Alpha 1');
  assert.equal(UI_V4_FULL_LABEL, 'UI 4 · Alpha 1');
  assert.equal(UI_V4_OPTION_LABEL_FA, 'مینیمال · Alpha 1');
  assert.equal(UI_V4_CACHE_TAG, 'v4-alpha-1');
  assert.equal(UI_V4_SPIN_BLOCKED_MSG_FA, 'اسپین فقط از منوی اصلی و بعد از پایان بازی در دسترسه');
  assert.ok(UI_V4_CHANGELOG.length >= 5 && UI_V4_CHANGELOG[0].appVersion === 'v1.0.6');
  assert.equal(UI_V4_CHANGELOG[1].appVersion, 'v1.0.5');
  assert.equal(UI_V4_CHANGELOG[2].appVersion, 'v1.0.4');
  assert.equal(UI_V4_CHANGELOG[3].appVersion, 'v1.0.3');
  assert.equal(UI_V4_CHANGELOG[4].label, 'Alpha 1');

  // Walk all 15 versions: Alpha 1..5 -> Beta 1..5 -> نهایی 1..5 -> null
  const labels: string[] = [];
  const tags: string[] = [];
  let cur: typeof UI_V4_VERSION | null = { stage: 'alpha', number: 1 };
  while (cur) {
    labels.push(formatUiV4StageLabel(cur));
    tags.push(formatUiV4CacheTag(cur));
    cur = getNextUiV4Version(cur);
  }
  assert.equal(labels.length, 15);
  assert.equal(labels[0], 'Alpha 1');
  assert.equal(labels[4], 'Alpha 5');
  assert.equal(labels[5], 'Beta 1');
  assert.equal(labels[9], 'Beta 5');
  assert.equal(labels[10], 'نهایی 1');
  assert.equal(labels[14], 'نهایی 5');
  assert.equal(tags[14], 'v4-final-5');
});

test('3-way UI switcher validation, default legacy, and v2 migration', () => {
  assert.equal(DEFAULT_UI_V3_PREFERENCES.uiMode, 'legacy');
  assert.equal(isValidAppUiVersion('legacy'), true);
  assert.equal(isValidAppUiVersion('v3'), true);
  assert.equal(isValidAppUiVersion('v4'), true);
  assert.equal(isValidAppUiVersion('v2'), false);
  assert.equal(normalizeActiveUiVersion('v4'), 'v4');
  assert.equal(normalizeActiveUiVersion('v3'), 'v3');
  assert.equal(normalizeActiveUiVersion('v2'), 'legacy');
  assert.equal(normalizeActiveUiVersion('unknown'), 'legacy');
});

test('UI v4 preference persistence with versioned schema & corrupt storage resilience', () => {
  const store = createMemoryStorage();
  saveUiV3Preferences({ ...DEFAULT_UI_V3_PREFERENCES, uiMode: 'v4' }, store);
  const loaded = loadUiV3Preferences(store);
  assert.equal(loaded.uiMode, 'v4');
  assert.equal(loaded.version, DEFAULT_UI_V3_PREFERENCES.version);

  // Corrupt JSON falls back safely to legacy default
  const corruptStore = createMemoryStorage({ [UI_V3_PREFS_STORAGE_KEY]: '{broken-json' });
  const recovered = loadUiV3Preferences(corruptStore);
  assert.equal(recovered.uiMode, 'legacy');

  // Throwing storage never crashes
  const throwingStorage = {
    getItem: () => {
      throw new Error('Quota/SecurityError');
    },
    setItem: () => {
      throw new Error('Quota/SecurityError');
    },
  };
  assert.equal(loadUiV3Preferences(throwingStorage).uiMode, 'legacy');
  assert.equal(saveUiV3Preferences({ ...DEFAULT_UI_V3_PREFERENCES, uiMode: 'v4' }, throwingStorage).uiMode, 'v4');
});

test('3-way UI switch applies immediately on title and defers mid-match', () => {
  const fromTitle = resolveThreeWayUiSwitch('legacy', 'v4', 'title');
  assert.equal(fromTitle.nextActiveUi, 'v4');
  assert.equal(fromTitle.nextPreferredUi, 'v4');
  assert.equal(fromTitle.deferred, false);
  assert.equal(fromTitle.noticeFa, null);

  const midMatchPaused = resolveThreeWayUiSwitch('v4', 'v3', 'paused');
  assert.equal(midMatchPaused.nextActiveUi, 'v4');
  assert.equal(midMatchPaused.nextPreferredUi, 'v3');
  assert.equal(midMatchPaused.deferred, true);
  assert.ok(midMatchPaused.noticeFa && midMatchPaused.noticeFa.length > 0);

  const midMatchSame = resolveThreeWayUiSwitch('v4', 'v4', 'playing');
  assert.equal(midMatchSame.deferred, false);
  assert.equal(midMatchSame.noticeFa, null);
});

test('UI v4 touch layout storage is completely isolated from UI v3 storage', () => {
  const store = createMemoryStorage();
  assert.notEqual(UI_V4_CONTROL_LAYOUT_STORAGE_KEY, UI_V3_CONTROL_LAYOUT_STORAGE_KEY);

  const v3Layout = getDefaultControlLayout('standard');
  v3Layout.fire = { ...v3Layout.fire, xPct: 77, yPct: 66 };
  saveV3ControlLayout(v3Layout, store);

  const v4Layout = getDefaultControlLayout('standard');
  v4Layout.fire = { ...v4Layout.fire, xPct: 82, yPct: 54 };
  saveV4ControlLayout(v4Layout, store);

  assert.equal(loadV3ControlLayout('standard', store).fire.xPct, 77);
  assert.equal(loadV4ControlLayout('standard', store).fire.xPct, 82);

  resetV4ControlLayoutStorage(store);
  assert.equal(loadV3ControlLayout('standard', store).fire.xPct, 77);
  assert.equal(loadV4ControlLayout('standard', store).fire.xPct, getDefaultControlLayout('standard').fire.xPct);
});

test('UI v4 controls always resolve to flat classic style without touching UI v3 glass selector', () => {
  assert.equal(resolveHudV3ControlsStyle({ uiVersion: 'v4', controlsStyle: 'glass' }), 'classic');
  assert.equal(resolveHudV3ControlsStyle({ uiVersion: 'v4', controlsStyle: 'classic' }), 'classic');
  assert.equal(resolveHudV3ControlsStyle({ uiVersion: 'v3', controlsStyle: 'glass' }), 'glass');
  assert.equal(resolveHudV3ControlsStyle({ uiVersion: 'v3', controlsStyle: 'classic' }), 'classic');
});

test('UI v4 Spin availability: allowed on title & gameover, blocked mid-match with exact Persian notice', () => {
  assert.deepEqual(resolveUiV4SpinAvailability('title', true), { allowed: true, blockedMessageFa: null });
  assert.deepEqual(resolveUiV4SpinAvailability('gameover', true), { allowed: true, blockedMessageFa: null });

  const playing = resolveUiV4SpinAvailability('playing', true);
  assert.equal(playing.allowed, false);
  assert.equal(playing.blockedMessageFa, UI_V4_SPIN_BLOCKED_MSG_FA);

  const paused = resolveUiV4SpinAvailability('paused', true);
  assert.equal(paused.allowed, false);
  assert.equal(paused.blockedMessageFa, UI_V4_SPIN_BLOCKED_MSG_FA);

  const ogDisabled = resolveUiV4SpinAvailability('title', false);
  assert.equal(ogDisabled.allowed, false);
});

test('UI v4 viewport budget satisfies header <= 44px and content >= 80% on landscape mobile viewports', () => {
  // 667x375, 800x360, 932x430 with 36px mobile landscape header + 26px status bar (or 34px tabs)
  const menu360 = computeUiV4ViewportBudget(360, 36, 26);
  assert.equal(menu360.withinBudget, true);
  assert.ok(menu360.contentPct >= 80);

  const settings360 = computeUiV4ViewportBudget(360, 36, 34);
  assert.equal(settings360.withinBudget, true);
  assert.ok(settings360.contentPct >= 80);

  const menu375 = computeUiV4ViewportBudget(375, 36, 26);
  assert.equal(menu375.withinBudget, true);

  const menu430 = computeUiV4ViewportBudget(430, 44, 26);
  assert.equal(menu430.withinBudget, true);
});

test('UI v4 CSS strictly forbids backdrop-filter blur, CSS filter, mix-blend-mode, and external CDN fonts', () => {
  const cssPath = path.resolve(import.meta.dirname, 'ui-v4.css');
  const rawCss = fs.readFileSync(cssPath, 'utf-8');
  const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');

  assert.equal(/backdrop-filter\s*:\s*(?!none\b)\S/i.test(css), false, 'ui-v4.css must not use backdrop-filter blur');
  assert.equal(/mix-blend-mode\s*:/i.test(css), false, 'ui-v4.css must not use mix-blend-mode');
  assert.equal(/(?:^|[;\s{])filter\s*:\s*(?!none\b)\S/im.test(css), false, 'ui-v4.css must not use CSS filter effects');
  assert.equal(/@import\s+url\(|fonts\.googleapis|https?:\/\//i.test(css), false, 'ui-v4.css must not load external CDN fonts');
  const keyframeNames = Array.from(css.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/gi)).map((m) => m[1]);
  assert.deepEqual(
    keyframeNames,
    [
      'uiv4-bg-ken-burns-pan',
      'uiv4-stagger-rise',
      'uiv4-map-swap-out',
      'uiv4-map-swap-in',
      'uiv4-chip-icon-pop',
      'uiv4-spin-badge-pulse',
      'uiv4-target-dart-fly',
      'uiv4-target-board-hit',
      'uiv4-target-dart-strike',
      'uiv4-target-board-recoil',
      'uiv4-sound-wave-pulse',
      'uiv4-ambient-glow',
      'uiv4-start-sheen',
      'uiv4-backdrop-fade-in',
      'uiv4-modal-zoom-in',
      'uiv4-rotate-phone',
      'uiv4-rotate-teal',
      'uiv4-rotate-arrow',
      'uiv4-hint-ring-pulse',
      'uiv4-hint-chip-nudge',
      'uiv4-hint-chip-glow',
      'uiv4-tour-card-enter',
      'uiv4-menu-launch-zoom',
      'uiv4-shutter-veil-in',
      'uiv4-shutter-blade-close',
      'uiv4-snow-fall',
      'uiv4-xmas-light-twinkle',
    ],
    'ui-v4.css may only define lightweight GPU-only transform/opacity keyframes'
  );
});

test('UI v4 desert backdrop resolves HD/Lite WebP on menus only, never on gameplay HUD, and stays <= 150KB', () => {
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: true, gfxPreset: 'high', batterySaver: false, viewportWidth: 1280 }),
    null
  );
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: false, gfxPreset: 'high', batterySaver: false, viewportWidth: 1280 }),
    UI_V4_DESERT_BG_HD
  );
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: false, gfxPreset: 'lite', batterySaver: false, viewportWidth: 1280 }),
    UI_V4_DESERT_BG_LITE
  );
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: false, gfxPreset: 'potato', batterySaver: false, viewportWidth: 1280 }),
    UI_V4_DESERT_BG_LITE
  );
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: false, gfxPreset: 'high', batterySaver: true, viewportWidth: 1280 }),
    UI_V4_DESERT_BG_LITE
  );
  assert.equal(
    resolveUiV4DesertBackdropUrl({ isPlayingHudOnly: false, gfxPreset: 'high', batterySaver: false, viewportWidth: 667 }),
    UI_V4_DESERT_BG_LITE
  );

  const publicDir = path.resolve(import.meta.dirname, '../../public');
  const hdStat = fs.statSync(path.join(publicDir, 'ui-v4/desert-bg-1280.webp'));
  const liteStat = fs.statSync(path.join(publicDir, 'ui-v4/desert-bg-640.webp'));
  assert.ok(hdStat.size > 1000 && hdStat.size <= 150 * 1024, `HD WebP size ${hdStat.size} exceeds 150KB`);
  assert.ok(liteStat.size > 500 && liteStat.size <= 60 * 1024, `Lite WebP size ${liteStat.size} exceeds 60KB`);
});

test('Self-hosted Vazirmatn fonts exist locally (<= 110KB total) and index.html uses zero CDN font links', () => {
  const rootDir = path.resolve(import.meta.dirname, '../..');
  const regStat = fs.statSync(path.join(rootDir, 'public/fonts/Vazirmatn-Regular.woff2'));
  const boldStat = fs.statSync(path.join(rootDir, 'public/fonts/Vazirmatn-Bold.woff2'));
  assert.ok(regStat.size > 5000 && boldStat.size > 5000);
  assert.ok(regStat.size + boldStat.size <= 110 * 1024, `Total font size ${regStat.size + boldStat.size} too large`);

  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
  assert.equal(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr/i.test(html), false, 'index.html must not reference font CDNs');
  assert.ok(html.includes('./fonts/Vazirmatn-Regular.woff2'));
  assert.ok(html.includes('./fonts/Vazirmatn-Bold.woff2'));
});

test('UI v4 option ordering is strictly lowest -> highest (RTL right-to-left) with 60 FPS included', () => {
  assert.deepEqual(
    UI_V4_GFX_PRESET_ORDER.map((o) => o.id),
    ['auto', 'potato', 'lite', 'low', 'med', 'high', 'ultra', 'promax', 'ultramax']
  );
  assert.deepEqual([...UI_V4_FPS_ORDER], [30, 45, 60, 90, 120, 0]);
  assert.deepEqual(
    UI_V4_SKIN_FX_ORDER.map((o) => o.value),
    ['off', 'simple', 'full']
  );
});

test('Redeem & cosmetics state resilience: empty, legacy owned[], corrupt JSON, undefined ownedIds, and server verifier', async () => {
  // 1. Empty / null / primitive / corrupt shapes never throw
  const fromNull = validateCosmeticsState(null);
  assert.ok(Array.isArray(fromNull.ownedIds));
  assert.equal(fromNull.ownedIds.length, 0);

  const fromEmptyObj = validateCosmeticsState({});
  assert.ok(Array.isArray(fromEmptyObj.ownedIds));

  // 2. Old-version migration: legacy `owned` field instead of `ownedIds`
  const fromLegacy = validateCosmeticsState({
    owned: [LEGENDARY_AK47_ID, 'nonexistent_old_item'],
    equipped: { ak47_skin: LEGENDARY_AK47_ID, rpg_skin: LEGENDARY_RPG_ID },
  });
  assert.deepEqual(fromLegacy.ownedIds, [LEGENDARY_AK47_ID]);
  assert.equal(fromLegacy.equipped.ak47_skin, LEGENDARY_AK47_ID);
  assert.equal(fromLegacy.equipped.rpg_skin, null); // unowned dropped safely

  // 3. unlockCosmeticItem never throws even when state.ownedIds is undefined (corrupt runtime state)
  const brokenState = { ...createInitialCosmeticsState(), ownedIds: undefined } as unknown as CosmeticsState;
  const unlockRes = unlockCosmeticItem(brokenState, MYTHIC_M249_ID);
  assert.equal(unlockRes.unlocked, true);
  assert.equal(unlockRes.alreadyOwned, false);
  assert.ok(unlockRes.state.ownedIds.includes(MYTHIC_M249_ID));

  // Re-unlocking same item is idempotent
  const dupRes = unlockCosmeticItem(unlockRes.state, MYTHIC_M249_ID);
  assert.equal(dupRes.alreadyOwned, true);
  assert.equal(dupRes.unlocked, false);

  // 4. Redeem lockout failure tracking & server verifier (valid + invalid)
  const lockout0 = createInitialRedeemLockoutState();
  const lockoutRes = recordRedeemFailure(lockout0, 10_000);
  assert.equal(lockoutRes.nextState.failedAttempts, 1);
  assert.equal(lockoutRes.lockedNow, false);

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true, rewardId: LEGENDARY_RPG_ID }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const validRes = await verifyRedeemCodeServer('TEST-VALID-CODE');
    assert.equal(validRes.status, 'ok');
    if (validRes.status === 'ok') {
      assert.equal(validRes.rewardId, LEGENDARY_RPG_ID);
    }

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false, error: 'INVALID_CODE', messageFa: 'کد نامعتبر است.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const invalidRes = await verifyRedeemCodeServer('BAD-CODE');
    assert.equal(invalidRes.status, 'invalid');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('UI v4 menu helpers: pending Settings tab is single-use and short weapon chip labels stay compact', () => {
  assert.equal(consumeSettingsV4InitialTab(), null);
  requestSettingsV4InitialTab('loadout');
  assert.equal(consumeSettingsV4InitialTab(), 'loadout');
  assert.equal(consumeSettingsV4InitialTab(), null);

  assert.equal(formatUiV4ShortWeaponName('ak47', 'AK-47 Tactical'), 'AK-47');
  assert.equal(formatUiV4ShortWeaponName('sniper', 'AWM .338 Lapua'), 'AWM');
  assert.equal(formatUiV4ShortWeaponName('pistol', 'G18 Tactical'), 'G18');
  assert.equal(formatUiV4ShortWeaponName('deagle', 'Desert Eagle .50AE'), 'Deagle');
  assert.equal(formatUiV4ShortWeaponName('custom_gun', 'Vector .45 ACP'), 'Vector');
});

test('UI v4 left sidebar panel toggle & GPU-only slide transition enforcement', () => {
  assert.equal(toggleUiV4SidebarPanel(null, 'stats'), 'stats');
  assert.equal(toggleUiV4SidebarPanel('stats', 'stats'), null);
  assert.equal(toggleUiV4SidebarPanel('stats', 'redeem'), 'redeem');
  assert.equal(toggleUiV4SidebarPanel('redeem', 'news'), 'news');
  assert.equal(toggleUiV4SidebarPanel('news', 'news'), null);

  const cssPath = path.resolve(import.meta.dirname, 'ui-v4.css');
  const css = fs.readFileSync(cssPath, 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

  // Verify sliding panels ONLY animate GPU properties (transform, opacity) and NEVER width/left/margin/backdrop-filter
  const selectorMatch = css.match(/\.uiv4-menu-selector\s*\{[^}]*\}/);
  const sidePanelMatch = css.match(/\.uiv4-side-panel\s*\{[^}]*\}/);
  assert.ok(selectorMatch && sidePanelMatch, 'Sliding panel rules must exist in ui-v4.css');

  for (const block of [selectorMatch[0], sidePanelMatch[0]]) {
    const tr = block.match(/transition\s*:\s*([^;]+);/i);
    assert.ok(tr, 'Sliding panel must declare GPU transition');
    assert.equal(/\b(width|left|right|margin|padding|backdrop-filter)\b/i.test(tr[1]), false);
    assert.ok(tr[1].includes('transform') && tr[1].includes('opacity'));
  }
});

test('Online HUD center stage prevents banner/countdown overlap and upgrades tactical scoreboard with GPU-only pulse', () => {
  const indexCss = fs.readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const v4Css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const hudV4Tsx = fs.readFileSync(path.resolve(import.meta.dirname, 'HudV4Overlays.tsx'), 'utf-8');

  // Shared vertical flexbox stage with 12px gap
  const stageBlock = indexCss.match(/\.hud-center-stage\s*\{[^}]*\}/);
  assert.ok(stageBlock, '.hud-center-stage must be defined in index.css');
  assert.ok(stageBlock[0].includes('flex-direction: column') && stageBlock[0].includes('gap: 12px'));

  // Countdown has no heavy box, no duplicate round label, and GPU-only scale/opacity pulse
  assert.equal(hudV4Tsx.includes('uiv4-hud-countdown-label'), false, 'RoundCountdownV4 must not render duplicate round label');
  const countdownBox = v4Css.match(/\.uiv4-hud-countdown\s*\{[^}]*\}/);
  const countdownDigit = v4Css.match(/\.uiv4-hud-countdown-digit\s*\{[^}]*\}/);
  assert.ok(countdownBox && countdownDigit);
  assert.ok(countdownBox[0].includes('background: transparent') && countdownBox[0].includes('border: none'));
  assert.ok(countdownDigit[0].includes('transition:') && countdownDigit[0].includes('transform') && countdownDigit[0].includes('opacity'));

  // Tactical segmented scoreboard with distinct Alpha blue, Bravo red, and darker separated center
  const alphaBlock = v4Css.match(/\.uiv4-hud-team\.is-alpha\s*\{[^}]*\}/);
  const bravoBlock = v4Css.match(/\.uiv4-hud-team\.is-bravo\s*\{[^}]*\}/);
  const centerBlock = v4Css.match(/\.uiv4-hud-round-center\s*\{[^}]*\}/);
  assert.ok(alphaBlock && bravoBlock && centerBlock);
  assert.ok(alphaBlock[0].includes('#3b82f6') && bravoBlock[0].includes('#ef4444'));
  assert.ok(centerBlock[0].includes('background:') && centerBlock[0].includes('border-inline-start'));
});

test('Patch Notes include v1.0.6 at top plus v1.0.5, v1.0.4, v1.0.3 & Alpha 1 preserved and Post-Match overlay z-index sits strictly above HUD & Scope layers', () => {
  const pkgJson = JSON.parse(
    fs.readFileSync(path.resolve(import.meta.dirname, '../../package.json'), 'utf-8')
  ) as { version?: string };
  assert.equal(pkgJson.version, '1.0.6');

  const v106 = UI_V4_CHANGELOG[0];
  assert.ok(v106 && v106.appVersion === 'v1.0.6' && Array.isArray(v106.sections));
  assert.deepEqual(
    v106.sections.map((s) => s.category),
    ['ui', 'fixes']
  );
  assert.ok(v106.sections[0].itemsFa[0].includes('دو مرحله‌ای'));
  assert.ok(v106.sections[0].itemsFa[1].includes('ADS'));
  assert.ok(v106.sections[0].itemsFa[2].includes('۶۰ فریم‌برثانیه'));
  assert.ok(v106.sections[1].itemsFa[0].includes('تداخل تایمر'));
  assert.ok(v106.sections[1].itemsFa[1].includes('Pointer Cancel'));
  assert.equal(v106.itemsFa.length, 6);

  const latest = UI_V4_CHANGELOG[1];
  assert.ok(latest && latest.appVersion === 'v1.0.5' && Array.isArray(latest.sections));
  assert.deepEqual(
    latest.sections.map((s) => s.category),
    ['features', 'ui']
  );
  assert.ok(latest.sections[0].itemsFa[0].includes('Web Audio API'));
  assert.ok(latest.sections[0].itemsFa[1].includes('فقط اسنایپر'));
  assert.ok(latest.sections[0].itemsFa[2].includes('Crosshair'));
  assert.ok(latest.sections[1].itemsFa[0].includes('دکمه «راهنما»'));
  assert.ok(latest.sections[1].itemsFa[1].includes('بهینه‌سازی'));
  assert.ok(latest.sections[1].itemsFa[2].includes('لیکوئید گلس (UI 3)'));
  assert.equal(latest.itemsFa.length, 6);

  const v104 = UI_V4_CHANGELOG[2];
  assert.ok(v104 && v104.appVersion === 'v1.0.4' && Array.isArray(v104.sections));
  assert.deepEqual(
    v104.sections.map((s) => s.category),
    ['features', 'ui']
  );
  assert.ok(v104.sections[0].itemsFa[0].includes('سختی بات‌ها'));
  assert.ok(v104.sections[0].itemsFa[1].includes('ماموریت‌ها'));
  assert.ok(v104.sections[1].itemsFa[0].includes('اتصال نوار بالا و نوار عمودی سمت چپ'));
  assert.equal(v104.itemsFa.length, 3);

  const v103 = UI_V4_CHANGELOG[3];
  assert.ok(v103 && v103.appVersion === 'v1.0.3' && Array.isArray(v103.sections));
  assert.deepEqual(
    v103.sections.map((s) => s.category),
    ['features', 'ui', 'fixes']
  );

  const prev = UI_V4_CHANGELOG[4];
  assert.ok(prev && Array.isArray(prev.sections), 'Previous Alpha 1 entry must remain preserved');
  assert.deepEqual(
    prev.sections.map((s) => s.category),
    ['fixes', 'ui', 'features']
  );
  assert.ok(prev.sections[0].itemsFa[0].includes('اسکوپ'));

  const indexCss = fs.readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const matchOverlayBlock = indexCss.match(/\.match-result-overlay\s*\{[^}]*\}/);
  const tempestBlock = indexCss.match(/\.tempest-sight-overlay\s*\{[^}]*\}/);
  assert.ok(matchOverlayBlock && tempestBlock);
  const matchZ = Number(matchOverlayBlock[0].match(/z-index:\s*(\d+)/)?.[1] ?? 0);
  const tempestZ = Number(tempestBlock[0].match(/z-index:\s*(\d+)/)?.[1] ?? 0);
  assert.ok(matchZ >= 90 && matchZ > tempestZ, `Expected .match-result-overlay z-index (${matchZ}) > .tempest-sight-overlay (${tempestZ})`);
});

test('UI v4 dual-layer menu background playlist, 20s timer gating, and GPU-only Ken Burns pan + crossfade rules', () => {
  assert.equal(UI_V4_MENU_BG_INTERVAL_MS, 20_000);

  // Menu playlist includes Desert + Persian Geometric Tile; gameplay returns empty
  const hdList = resolveUiV4MenuBackdrops({
    isPlayingHudOnly: false,
    gfxPreset: 'high',
    batterySaver: false,
    viewportWidth: 1280,
  });
  assert.deepEqual(hdList, [
    { id: 'desert', url: UI_V4_DESERT_BG_HD },
    { id: 'persian-tile', url: UI_V4_PERSIAN_TILE_BG },
  ]);

  const liteList = resolveUiV4MenuBackdrops({
    isPlayingHudOnly: false,
    gfxPreset: 'lite',
    batterySaver: false,
    viewportWidth: 1280,
  });
  assert.equal(liteList[0].url, UI_V4_DESERT_BG_LITE);
  assert.equal(liteList[1].url, UI_V4_PERSIAN_TILE_BG);

  assert.deepEqual(
    resolveUiV4MenuBackdrops({
      isPlayingHudOnly: true,
      gfxPreset: 'high',
      batterySaver: false,
      viewportWidth: 1280,
    }),
    []
  );

  // Attached Persian geometric asset exists in public/
  const publicDir = path.resolve(import.meta.dirname, '../../public');
  const tileStat = fs.statSync(
    path.join(publicDir, 'assets/aistudio/img_theme_persian_tile_1795807291623_09490764.jpg')
  );
  assert.ok(tileStat.size > 10_000, 'Persian geometric tile asset must exist');

  // Index cycling wraps cleanly
  assert.equal(getNextUiV4MenuBgIndex(0, 2), 1);
  assert.equal(getNextUiV4MenuBgIndex(1, 2), 0);
  assert.equal(getNextUiV4MenuBgIndex(0, 1), 0);
  assert.equal(getNextUiV4MenuBgIndex(-1, 2), 1);

  // Timer ONLY runs on main menu ('title') when tab is visible and >= 2 backdrops exist
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'title', isDocumentHidden: false, backdropCount: 2 }),
    true
  );
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'playing', isDocumentHidden: false, backdropCount: 2 }),
    false
  );
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'paused', isDocumentHidden: false, backdropCount: 2 }),
    false
  );
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'gameover', isDocumentHidden: false, backdropCount: 2 }),
    false
  );
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'title', isDocumentHidden: true, backdropCount: 2 }),
    false
  );
  assert.equal(
    shouldRunUiV4MenuBgTimer({ screenState: 'title', isDocumentHidden: false, backdropCount: 1 }),
    false
  );

  // CSS enforces GPU-only opacity (1.5s ease-in-out) + Ken Burns pan (scale(1.07), +/-2.4% translate3d, 20s ease-in-out) + gameplay pause/hide
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bgLayer = css.match(/\.uiv4-bg-layer\s*\{[^}]*\}/);
  const bgLayerActive = css.match(/\.uiv4-bg-layer\.is-active\s*\{[^}]*\}/);
  const kenBurnsKf = css.match(/@keyframes\s+uiv4-bg-ken-burns-pan\s*\{[\s\S]*?\n\}/);
  assert.ok(bgLayer && bgLayerActive && kenBurnsKf, '.uiv4-bg-layer and @keyframes uiv4-bg-ken-burns-pan rules must exist');
  assert.ok(bgLayer[0].includes('scale(1.07)') && bgLayer[0].includes('opacity: 0'));
  assert.ok(bgLayer[0].includes('transition: opacity 1.5s ease-in-out'));
  assert.ok(bgLayer[0].includes('animation: uiv4-bg-ken-burns-pan 20s ease-in-out infinite'));
  assert.ok(bgLayerActive[0].includes('opacity: 1'));
  assert.ok(kenBurnsKf[0].includes('translate3d(-2.4%, 0, 0) scale(1.07)'));
  assert.ok(kenBurnsKf[0].includes('translate3d(2.4%, 0, 0) scale(1.07)'));
  assert.equal(/background-position|left|top/i.test(kenBurnsKf[0]), false, 'Ken Burns pan must strictly animate transform only');
  assert.ok(css.includes('.uiv4-main-menu[data-screen-state="playing"] .uiv4-bg-layer'));
  assert.ok(css.includes('animation-play-state: paused'));
  assert.ok(css.includes('.uiv4-main-menu[data-screen-state="playing"] .uiv4-bg-stage'));
  assert.ok(css.includes('display: none'));
  // Ensure fixed mobile drawer header class exists (no typo .uiv4-side-panel-head)
  assert.equal(css.includes('.uiv4-side-panel-head {'), false);
});

test('Left sidebar sliding indicator & vertical tab-switch direction + GPU-only transitions', () => {
  assert.equal(getUiV4SidebarPanelIndex(null), -1);
  assert.equal(getUiV4SidebarPanelIndex('stats'), 0);
  assert.equal(getUiV4SidebarPanelIndex('redeem'), 1);
  assert.equal(getUiV4SidebarPanelIndex('news'), 2);

  // Opening/closing/same panel => 'none' (preserves horizontal open/close animation untouched)
  assert.equal(resolveUiV4SidebarSwitchDirection(null, 'stats'), 'none');
  assert.equal(resolveUiV4SidebarSwitchDirection('stats', null), 'none');
  assert.equal(resolveUiV4SidebarSwitchDirection('redeem', 'redeem'), 'none');

  // Switching to a lower button => 'down' (enters from +14px -> 0)
  assert.equal(resolveUiV4SidebarSwitchDirection('stats', 'redeem'), 'down');
  assert.equal(resolveUiV4SidebarSwitchDirection('stats', 'news'), 'down');
  assert.equal(resolveUiV4SidebarSwitchDirection('redeem', 'news'), 'down');

  // Switching to an upper button => 'up' (enters from -14px -> 0)
  assert.equal(resolveUiV4SidebarSwitchDirection('news', 'redeem'), 'up');
  assert.equal(resolveUiV4SidebarSwitchDirection('news', 'stats'), 'up');
  assert.equal(resolveUiV4SidebarSwitchDirection('redeem', 'stats'), 'up');

  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const indicatorBlock = css.match(/\.uiv4-rail-indicator\s*\{[^}]*\}/);
  const contentBlock = css.match(/\.uiv4-side-panel-content\s*\{[^}]*\}/);
  const prepDownBlock = css.match(/\.uiv4-side-panel-content\.is-prep-down\s*\{[^}]*\}/);
  const prepUpBlock = css.match(/\.uiv4-side-panel-content\.is-prep-up\s*\{[^}]*\}/);
  assert.ok(indicatorBlock && contentBlock && prepDownBlock && prepUpBlock);

  assert.ok(indicatorBlock[0].includes('0.25s cubic-bezier(0.22, 1, 0.36, 1)'));
  assert.ok(contentBlock[0].includes('0.22s cubic-bezier(0.22, 1, 0.36, 1)'));
  assert.ok(prepDownBlock[0].includes('translate3d(0, 14px, 0)') && prepDownBlock[0].includes('opacity: 0'));
  assert.ok(prepUpBlock[0].includes('translate3d(0, -14px, 0)') && prepUpBlock[0].includes('opacity: 0'));
});

test('Quick Loadout Drawer: per-slot weapon categories, slot replacement/swap, toggle, and GPU-only CSS enforcement', () => {
  // 1. All 3 slots cover all 10 weapons in WEAPON_CATALOG with zero overlap between slot categories
  assert.equal(UI_V4_QUICK_LOADOUT_SLOTS.length, 3);
  const allSlotIds = UI_V4_QUICK_LOADOUT_SLOTS.flatMap((s) => s.weaponIds);
  assert.equal(new Set(allSlotIds).size, allSlotIds.length, 'Slot categories must be disjoint');
  assert.equal(allSlotIds.length, WEAPON_CATALOG.length, 'All catalog weapons must belong to a slot');

  assert.ok(getUiV4QuickLoadoutSlotMeta(0).weaponIds.includes('ak47'));
  assert.ok(getUiV4QuickLoadoutSlotMeta(1).weaponIds.includes('sniper'));
  assert.ok(getUiV4QuickLoadoutSlotMeta(2).weaponIds.includes('pistol'));

  // 2. Each slot returns ONLY its own category weapons for standard loadout
  const baseLoadout: WeaponId[] = ['ak47', 'sniper', 'pistol'];
  assert.deepEqual(
    getUiV4QuickLoadoutSlotWeapons(0, baseLoadout).map((w) => w.id),
    ['ak47', 'm4a1', 'mp5', 'shotgun', 'lmg']
  );
  assert.deepEqual(
    getUiV4QuickLoadoutSlotWeapons(1, baseLoadout).map((w) => w.id),
    ['sniper', 'rpg']
  );
  assert.deepEqual(
    getUiV4QuickLoadoutSlotWeapons(2, baseLoadout).map((w) => w.id),
    ['pistol', 'deagle', 'katana']
  );
  assert.equal(formatUiV4ShortWeaponName('mp5', 'MP5-SD Navy'), 'MP5-SD');

  // 3. Toggle helper: click closed -> opens; click same -> closes; click different -> switches directly
  assert.equal(toggleUiV4QuickLoadoutSlot(null, 0), 0);
  assert.equal(toggleUiV4QuickLoadoutSlot(0, 0), null);
  assert.equal(toggleUiV4QuickLoadoutSlot(0, 2), 2);
  assert.equal(toggleUiV4QuickLoadoutSlot(2, 1), 1);

  // 4. Pure slot replacement updates exact slot index without mutating input, and swaps cleanly on cross-slot duplicate
  const replacedPrimary = replaceUiV4LoadoutSlot(baseLoadout, 0, 'm4a1');
  assert.deepEqual(replacedPrimary, ['m4a1', 'sniper', 'pistol']);
  assert.deepEqual(baseLoadout, ['ak47', 'sniper', 'pistol']);

  const replacedHeavy = replaceUiV4LoadoutSlot(replacedPrimary, 1, 'rpg');
  assert.deepEqual(replacedHeavy, ['m4a1', 'rpg', 'pistol']);

  const replacedSidearm = replaceUiV4LoadoutSlot(replacedHeavy, 2, 'deagle');
  assert.deepEqual(replacedSidearm, ['m4a1', 'rpg', 'deagle']);

  const swapped = replaceUiV4LoadoutSlot(['ak47', 'sniper', 'pistol'], 0, 'sniper');
  assert.deepEqual(swapped, ['sniper', 'ak47', 'pistol']);

  // 5. CSS enforces GPU-only transform + opacity with cubic-bezier(0.22, 1, 0.36, 1) and NEVER height/top/margin/backdrop-filter
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const stackBlock = css.match(/\.uiv4-actions-primary-stack\s*\{[^}]*\}/);
  const stackOutBlock = css.match(/\.uiv4-actions-primary-stack\.is-dimmed-out\s*\{[^}]*\}/);
  const drawerBlock = css.match(/\.uiv4-quick-loadout-drawer\s*\{[^}]*\}/);
  const drawerOpenBlock = css.match(/\.uiv4-quick-loadout-drawer\.is-open\s*\{[^}]*\}/);
  const activeChipBlock = css.match(/\.uiv4-loadout-chip\.is-slot-active\s*\{[^}]*\}/);

  assert.ok(stackBlock && stackOutBlock && drawerBlock && drawerOpenBlock && activeChipBlock);

  for (const block of [stackBlock[0], drawerBlock[0]]) {
    const tr = block.match(/transition\s*:\s*([^;]+);/i);
    assert.ok(tr, 'Quick Loadout animated block must declare GPU transition');
    assert.equal(/\b(height|width|top|bottom|left|right|margin|padding|backdrop-filter)\b/i.test(tr[1]), false);
    assert.ok(tr[1].includes('transform') && tr[1].includes('opacity'));
    assert.ok(tr[1].includes('cubic-bezier(0.22, 1, 0.36, 1)'));
  }

  assert.ok(stackOutBlock[0].includes('scale(0.94)') && stackOutBlock[0].includes('opacity: 0') && stackOutBlock[0].includes('pointer-events: none'));
  assert.ok(drawerBlock[0].includes('translate3d(0, 24px, 0)') && drawerBlock[0].includes('opacity: 0') && drawerBlock[0].includes('pointer-events: none'));
  assert.ok(drawerOpenBlock[0].includes('translate3d(0, 0, 0)') && drawerOpenBlock[0].includes('opacity: 1') && drawerOpenBlock[0].includes('pointer-events: auto'));
  assert.ok(activeChipBlock[0].includes('45, 212, 191'), 'Active slot chip must be highlighted with Teal border');
});

test('Main Menu icon micro-animations & upgraded spring/stagger/sheen: GPU-only rules and paused off-menu', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

  // 1. Settings gear rotates 60deg with spring easing and backface-visibility: hidden
  const gearBase = css.match(/\.uiv4-settings-gear-icon\s*\{[^}]*\}/);
  const gearHover = css.match(/\.uiv4-card-settings-row:hover\s+\.uiv4-settings-gear-icon[^{]*\{[^}]*\}/);
  assert.ok(gearBase && gearHover);
  assert.ok(gearBase[0].includes('0.3s cubic-bezier(0.34, 1.45, 0.64, 1)'));
  assert.ok(gearBase[0].includes('backface-visibility: hidden'));
  assert.ok(gearHover[0].includes('rotate(60deg)'));

  // 2. Spin wheel rotates 180deg + red badge has gentle 2s GPU-only scale(1 -> 1.12 -> 1) pulse paused off-menu/hidden
  const spinHover = css.match(/\.uiv4-btn-spin:hover\s+\.uiv4-icon-spin-wheel[^{]*\{[^}]*\}/);
  const pulseKeyframes = css.match(/@keyframes\s+uiv4-spin-badge-pulse\s*\{[\s\S]*?\n\}/);
  const spinBadge = css.match(/\.uiv4-spin-badge\s*\{[^}]*\}/);
  const spinPaused = css.match(/\.uiv4-main-menu\.is-tab-hidden\s+\.uiv4-spin-badge[\s\S]*?\{[^}]*\}/);
  assert.ok(spinHover && pulseKeyframes && spinBadge && spinPaused);
  assert.ok(spinHover[0].includes('rotate(180deg)'));
  assert.ok(pulseKeyframes[0].includes('scale3d(1, 1, 1)') && pulseKeyframes[0].includes('scale3d(1.12, 1.12, 1)'));
  assert.equal(/box-shadow|filter|blur|background/i.test(pulseKeyframes[0]), false);
  assert.ok(spinBadge[0].includes('uiv4-spin-badge-pulse 2s'));
  assert.ok(spinPaused[0].includes('animation-play-state: paused') && spinPaused[0].includes('.uiv4-start-sheen-bar'));

  // 3. Start Offline play icon scales 1.12 & nudges -2px left + Start Light Sheen (translate3d + skewX, 5.5s, GPU-only)
  const startHover = css.match(/\.uiv4-btn-start:hover\s+\.uiv4-icon-start-play[^{]*\{[^}]*\}/);
  const sheenKeyframes = css.match(/@keyframes\s+uiv4-start-sheen\s*\{[\s\S]*?\n\}/);
  const sheenBar = css.match(/(?:^|\n)\.uiv4-start-sheen-bar\s*\{[^}]*\}/);
  assert.ok(startHover && sheenKeyframes && sheenBar);
  assert.ok(startHover[0].includes('translate3d(-2px, 0, 0) scale3d(1.12, 1.12, 1)'));
  assert.ok(sheenKeyframes[0].includes('translate3d(') && sheenKeyframes[0].includes('skewX(-22deg)'));
  assert.ok(sheenBar[0].includes('uiv4-start-sheen 5.5s'));

  // 4. Online, Training, Skins (-6deg), and OG icons have smooth spring GPU hover/active transforms
  const onlineHover = css.match(/\.uiv4-btn-online:hover\s+\.uiv4-icon-online[^{]*\{[^}]*\}/);
  const trainingHover = css.match(/\.uiv4-btn-training:hover\s+\.uiv4-icon-training[^{]*\{[^}]*\}/);
  const skinsHover = css.match(/\.uiv4-btn-skins:hover\s+\.uiv4-icon-skins[^{]*\{[^}]*\}/);
  const ogHover = css.match(/\.uiv4-btn-og:hover\s+\.uiv4-og-icon[^{]*\{[^}]*\}/);
  assert.ok(onlineHover && trainingHover && skinsHover && ogHover);
  assert.ok(skinsHover[0].includes('rotate(-6deg)'));
  assert.ok(trainingHover[0].includes('scale3d(1.14, 1.14, 1)'));

  // 5. Left vertical sidebar icons & Fullscreen button scale 1.12 on hover and 0.92 on active press
  const railHover = css.match(/\.uiv4-rail-btn:hover\s+svg\s*\{[^}]*\}/);
  const railActive = css.match(/\.uiv4-rail-btn:active\s+svg\s*\{[^}]*\}/);
  const fsHover = css.match(/\.uiv4-btn-fullscreen:hover\s+\.uiv4-fullscreen-icon\s*\{[^}]*\}/);
  const fsActive = css.match(/\.uiv4-btn-fullscreen:active\s+\.uiv4-fullscreen-icon\s*\{[^}]*\}/);
  assert.ok(railHover && railActive && fsHover && fsActive);
  assert.ok(railHover[0].includes('scale3d(1.12, 1.12, 1)') && railActive[0].includes('scale3d(0.92, 0.92, 1)'));
  assert.ok(fsHover[0].includes('scale3d(1.12, 1.12, 1)') && fsActive[0].includes('scale3d(0.92, 0.92, 1)'));

  // 6. Staggered 35ms item entrance + tactile 0.1s scale(0.96) touch feedback + spring release curve
  const staggerBlock = css.match(/\.uiv4-stagger-item\s*\{[^}]*\}/);
  const btnBlock = css.match(/\.uiv4-btn\s*\{[^}]*\}/);
  const activeTouchBlock = css.match(/\.uiv4-map-row:active[\s\S]*?\{[^}]*\}/);
  assert.ok(staggerBlock && btnBlock && activeTouchBlock);
  assert.ok(staggerBlock[0].includes('uiv4-stagger-rise') && staggerBlock[0].includes('35ms'));
  assert.ok(btnBlock[0].includes('cubic-bezier(0.34, 1.45, 0.64, 1)'));
  assert.ok(activeTouchBlock[0].includes('scale3d(0.96, 0.96, 1)') && activeTouchBlock[0].includes('0.1s'));
});

test('RotatePromptV4 redesign: 2.4s GPU-only phone/teal/arrow animations, smooth fade-out, and paused off-portrait', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

  const kfPhone = css.match(/@keyframes\s+uiv4-rotate-phone\s*\{[\s\S]*?\n\}/);
  const kfTeal = css.match(/@keyframes\s+uiv4-rotate-teal\s*\{[\s\S]*?\n\}/);
  const kfArrow = css.match(/@keyframes\s+uiv4-rotate-arrow\s*\{[\s\S]*?\n\}/);
  assert.ok(kfPhone && kfTeal && kfArrow);

  assert.ok(kfPhone[0].includes('rotate(-90deg)') && kfPhone[0].includes('rotate(0deg)'));
  assert.ok(kfTeal[0].includes('opacity: 0') && kfTeal[0].includes('opacity: 1'));
  assert.ok(kfArrow[0].includes('opacity:') && kfArrow[0].includes('transform:'));
  for (const kf of [kfPhone[0], kfTeal[0], kfArrow[0]]) {
    assert.equal(/box-shadow|filter|blur|color|stroke|border|background/i.test(kf), false);
  }

  const wrapBlock = css.match(/(?:^|\n)\.uiv4-rotate-phone-wrap\s*\{[^}]*\}/);
  const tealBlock = Array.from(css.matchAll(/\.uiv4-rotate-phone-teal\s*\{[^}]*\}/g)).find((m) =>
    m[0].includes('animation:')
  );
  const arrowBlock = css.match(/(?:^|\n)\.uiv4-rotate-arrow\s*\{[^}]*\}/);
  const runningBlock = css.match(/@media\s*\(max-width:\s*540px\)\s*and\s*\(orientation:\s*portrait\)\s*\{[\s\S]*?\n\}/);
  assert.ok(wrapBlock && tealBlock && arrowBlock && runningBlock);

  assert.ok(wrapBlock[0].includes('2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite') && wrapBlock[0].includes('animation-play-state: paused'));
  assert.equal(wrapBlock[0].includes('will-change'), false, 'Rotate phone wrapper must NOT keep GPU will-change in landscape/gameplay');
  assert.ok(tealBlock[0].includes('2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite') && tealBlock[0].includes('animation-play-state: paused'));
  assert.equal(tealBlock[0].includes('will-change'), false, 'Rotate phone teal overlay must NOT keep GPU will-change in landscape/gameplay');
  assert.ok(arrowBlock[0].includes('2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite') && arrowBlock[0].includes('animation-play-state: paused'));
  assert.equal(arrowBlock[0].includes('will-change'), false, 'Rotate arrow must NOT keep GPU will-change in landscape/gameplay');
  assert.ok(runningBlock[0].includes('animation-play-state: running') && runningBlock[0].includes(':not(.is-tab-hidden)') && runningBlock[0].includes('will-change: transform, opacity'));
  assert.ok(css.includes('transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1)'));
});

test('v1.0.4 Quick Bot Difficulty cycling, Daily Missions progression/claiming/localStorage, and GPU-only CSS', () => {
  // 1. Bot Difficulty cycles cleanly Easy ('weak') -> Medium ('medium') -> Hard ('strong') -> Easy
  assert.deepEqual(UI_V4_BOT_DIFFICULTY_CYCLE, ['weak', 'medium', 'strong']);
  assert.equal(getNextUiV4BotDifficulty('weak'), 'medium');
  assert.equal(getNextUiV4BotDifficulty('medium'), 'strong');
  assert.equal(getNextUiV4BotDifficulty('strong'), 'weak');
  assert.equal(getNextUiV4BotDifficulty('custom'), 'weak');

  assert.deepEqual(getUiV4BotDifficultyMeta('weak'), { labelFa: 'آسان', tone: 'easy', level: 1 });
  assert.deepEqual(getUiV4BotDifficultyMeta('medium'), { labelFa: 'متوسط', tone: 'medium', level: 2 });
  assert.deepEqual(getUiV4BotDifficultyMeta('strong'), { labelFa: 'سخت', tone: 'hard', level: 3 });

  // 2. Daily Missions: 3 missions, localStorage persistence, new-day reset, corrupt fallback, and single-claim +1 spin
  assert.equal(UI_V4_DAILY_MISSIONS.length, 3);
  const store = createMemoryStorage();
  const day1 = '2026-11-28';
  const day2 = '2026-11-29';

  let mState = loadDailyMissionsState(day1, store);
  assert.equal(mState.dateKey, day1);
  assert.deepEqual(mState.progress, { offline_kills: 0, headshots: 0, online_round_win: 0 });

  // Progress offline kills (target 5), headshots (target 3), online round win (target 1)
  for (let i = 0; i < 6; i += 1) {
    mState = recordDailyMissionEvent(mState, { type: 'offline_kill', amount: 1 }, day1).state;
  }
  mState = recordDailyMissionEvent(mState, { type: 'headshot', amount: 2 }, day1).state;
  mState = recordDailyMissionEvent(mState, { type: 'online_round_win', amount: 1 }, day1).state;
  saveDailyMissionsState(mState, store);

  // Reload from storage on same day -> progress persists
  const reloaded = loadDailyMissionsState(day1, store);
  assert.equal(reloaded.progress.offline_kills, 5);
  assert.equal(reloaded.progress.headshots, 2);
  assert.equal(reloaded.progress.online_round_win, 1);

  const viewBefore = getDailyMissionsView(reloaded, day1);
  assert.equal(viewBefore.claimableCount, 2);
  assert.equal(viewBefore.items[0].canClaim, true);
  assert.equal(viewBefore.items[1].canClaim, false);
  assert.equal(viewBefore.items[2].canClaim, true);

  // Cannot claim incomplete mission
  const badClaim = claimDailyMissionReward(reloaded, 'headshots', day1);
  assert.equal(badClaim.grantedSpins, 0);

  // Claim completed mission grants +1 spin once and updates CosmeticsState cleanly
  const claim1 = claimDailyMissionReward(reloaded, 'offline_kills', day1);
  assert.equal(claim1.grantedSpins, 1);
  const claim1Repeat = claimDailyMissionReward(claim1.state, 'offline_kills', day1);
  assert.equal(claim1Repeat.grantedSpins, 0);

  const cos0 = createInitialCosmeticsState();
  const cos1 = awardFreeSpins(cos0, claim1.grantedSpins);
  assert.equal(cos1.spins, cos0.spins + 1);

  // New calendar day resets cleanly; corrupt JSON falls back cleanly
  const nextDayState = loadDailyMissionsState(day2, store);
  assert.equal(nextDayState.dateKey, day2);
  assert.deepEqual(nextDayState.progress, { offline_kills: 0, headshots: 0, online_round_win: 0 });
  const corruptStore = createMemoryStorage({ [DAILY_MISSIONS_STORAGE_KEY]: '{broken-json' });
  assert.deepEqual(loadDailyMissionsState(day1, corruptStore), createFreshDailyMissionsState(day1));

  // 3. CSS enforces GPU-only scale3d(0.95) touch feedback and scaleX() progress bar
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const botActive = css.match(/\.uiv4-botdiff-chip:active\s*\{[^}]*\}/);
  const fillBlock = css.match(/\.uiv4-mission-progress-fill\s*\{[^}]*\}/);
  const claimActive = css.match(/\.uiv4-mission-claim-btn:active\s*\{[^}]*\}/);
  assert.ok(botActive && fillBlock && claimActive);
  assert.ok(botActive[0].includes('scale3d(0.95, 0.95, 1)'));
  assert.ok(claimActive[0].includes('scale3d(0.95, 0.95, 1)'));
  assert.ok(fillBlock[0].includes('transition: transform') && !fillBlock[0].includes('transition: width') && !fillBlock[0].includes('transition: all'));

  // 4. Top Bar & Left Rail share identical background token and seamless L-corner hairline
  const headerBlock = css.match(/(?:^|\n)\.uiv4-header\s*\{[^}]*\}/);
  const headerAfter = css.match(/(?:^|\n)\.uiv4-header::after\s*\{[^}]*\}/);
  const railBlock = css.match(/(?:^|\n)\.uiv4-left-rail\s*\{[^}]*\}/);
  assert.ok(headerBlock && headerAfter && railBlock);
  assert.ok(headerBlock[0].includes('background: var(--uiv4-chrome-bg)'));
  assert.ok(headerBlock[0].includes('border-bottom: none'));
  assert.ok(railBlock[0].includes('background: var(--uiv4-chrome-bg)'));
  assert.ok(headerAfter[0].includes('left: 47px'));
});

test('v1.0.5 Offline Game Mode cycling, storage resilience, Sniper weapon lock, FFA targeting, Crosshair colors, and Web Audio mute gating', () => {
  // 1. Offline Game Mode cycle & metadata
  assert.deepEqual(OFFLINE_GAME_MODE_CYCLE, ['tdm', 'sniper', 'ffa']);
  assert.equal(getNextOfflineGameMode('tdm'), 'sniper');
  assert.equal(getNextOfflineGameMode('sniper'), 'ffa');
  assert.equal(getNextOfflineGameMode('ffa'), 'tdm');
  assert.equal(normalizeOfflineGameMode('invalid-mode'), 'tdm');
  assert.equal(getOfflineGameModeMeta('tdm').shortFa, 'تیم دث‌مچ');
  assert.equal(getOfflineGameModeMeta('sniper').shortFa, 'فقط اسنایپر');
  assert.equal(getOfflineGameModeMeta('ffa').shortFa, 'همه علیه همه');

  // Storage round-trip & corrupt fallback
  const modeStore = createMemoryStorage();
  assert.equal(loadOfflineGameMode(modeStore), 'tdm');
  saveOfflineGameMode('sniper', modeStore);
  assert.equal(loadOfflineGameMode(modeStore), 'sniper');
  saveOfflineGameMode('ffa', modeStore);
  assert.equal(loadOfflineGameMode(modeStore), 'ffa');
  assert.equal(loadOfflineGameMode(createMemoryStorage({ [OFFLINE_GAME_MODE_STORAGE_KEY]: 'corrupt' })), 'tdm');

  // Sniper Only locks player weapon list to sniper index and boosts sniper bot stats
  const sniperIdx = WEAPON_CATALOG.findIndex((w) => w.id === 'sniper');
  assert.ok(sniperIdx >= 0);
  assert.deepEqual(resolveOfflineModeWeaponIndices('sniper', [0, sniperIdx, 2], sniperIdx), [sniperIdx]);
  assert.deepEqual(resolveOfflineModeWeaponIndices('tdm', [0, sniperIdx, 2], sniperIdx), [0, sniperIdx, 2]);
  assert.deepEqual(resolveOfflineModeWeaponIndices('ffa', [0, sniperIdx, 2], sniperIdx), [0, sniperIdx, 2]);

  const sniperBot = resolveOfflineBotModeProfile('sniper');
  assert.equal(sniperBot.forceSniperBot, true);
  assert.equal(sniperBot.friendlyFireBetweenBots, false);
  assert.ok(sniperBot.dmgMult > 1.5 && sniperBot.bulletSpeedMult > 1.4);

  const ffaBot = resolveOfflineBotModeProfile('ffa');
  assert.equal(ffaBot.forceSniperBot, false);
  assert.equal(ffaBot.friendlyFireBetweenBots, true);

  // FFA target selector picks closest live opponent (bot vs player, ignoring self & dead bots)
  const ffaTargetBot = selectNearestFfaTarget(
    0,
    0,
    0,
    30,
    0,
    true,
    [
      { alive: true, x: 0, z: 0 }, // self (index 0) ignored
      { alive: false, x: 2, z: 0 }, // dead ignored
      { alive: true, x: 8, z: 0 }, // closest alive enemy bot
    ]
  );
  assert.deepEqual(ffaTargetBot, { kind: 'bot', index: 2, distSq: 64 });

  const ffaTargetPlayer = selectNearestFfaTarget(
    0,
    0,
    0,
    5,
    0,
    true,
    [
      { alive: true, x: 0, z: 0 },
      { alive: true, x: 18, z: 0 },
    ]
  );
  assert.deepEqual(ffaTargetPlayer, { kind: 'player', distSq: 25 });

  // 2. Crosshair color presets, persistence, reset inclusion & cosmetic fallback priority
  assert.deepEqual(
    CROSSHAIR_COLOR_OPTIONS.map((c) => c.id),
    ['white', 'teal', 'neon_green', 'red', 'yellow']
  );
  assert.equal(getCrosshairColorHex('teal'), '#2dd4bf');
  assert.equal(getCrosshairColorHex('neon_green'), '#39ff14');
  assert.equal(normalizeCrosshairColor('unknown'), 'white');
  assert.ok(ALL_SETTINGS_STORAGE_KEYS.includes(HUD_CROSSHAIR_COLOR_STORAGE_KEY));

  const chStore = createMemoryStorage();
  assert.equal(hasSavedCrosshairColor(chStore), false);
  assert.equal(
    resolveEffectiveCrosshairColor({
      selectedColor: 'white',
      hasExplicitCustomColor: false,
      cosmeticColorHex: '#ff2a55',
    }),
    '#ff2a55'
  );
  saveCrosshairColor('neon_green', chStore);
  assert.equal(hasSavedCrosshairColor(chStore), true);
  assert.equal(loadCrosshairColor(chStore), 'neon_green');
  assert.equal(
    resolveEffectiveCrosshairColor({
      selectedColor: 'neon_green',
      hasExplicitCustomColor: true,
      cosmeticColorHex: '#ff2a55',
    }),
    '#39ff14'
  );

  // 3. Web Audio UI sound profiles & strict mute gating
  const tapSound = getUiSoundProfile('tap');
  const primarySound = getUiSoundProfile('primary');
  assert.ok(tapSound.durationSec <= 0.025 && primarySound.secondaryChirp);

  const playedKinds: UiFeedbackKind[] = [];
  const hapticKinds: UiFeedbackKind[] = [];
  triggerUiFeedback(
    'primary',
    { soundEnabled: true, uiClickSound: true, vibrationEnabled: true, uiHaptics: true, reducedMotion: false },
    (k) => playedKinds.push(k),
    (k) => hapticKinds.push(k)
  );
  assert.deepEqual(playedKinds, ['primary']);
  assert.deepEqual(hapticKinds, ['primary']);

  // Muted via Left Sidebar sound toggle OR Settings click sound toggle => zero audio
  triggerUiFeedback(
    'tap',
    { soundEnabled: false, uiClickSound: true, vibrationEnabled: false, uiHaptics: true, reducedMotion: false },
    (k) => playedKinds.push(k),
    (k) => hapticKinds.push(k)
  );
  triggerUiFeedback(
    'primary',
    { soundEnabled: true, uiClickSound: false, vibrationEnabled: false, uiHaptics: true, reducedMotion: false },
    (k) => playedKinds.push(k),
    (k) => hapticKinds.push(k)
  );
  assert.deepEqual(playedKinds, ['primary']);
  assert.deepEqual(hapticKinds, ['primary']);

  // 4. CSS checks for v1.0.5 GPU-only offline mode chip & crosshair customization card
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const modeActive = css.match(/\.uiv4-offmode-chip:active\s*\{[^}]*\}/);
  const crosshairCard = css.match(/\.uiv4-crosshair-card\s*\{[^}]*\}/);
  const swatchRow = css.match(/\.uiv4-ch-swatch-row\s*\{[^}]*\}/);
  assert.ok(modeActive && crosshairCard && swatchRow);
  assert.ok(modeActive[0].includes('scale3d(0.95, 0.95, 1)'));
});

test('Manual Top-Bar Help Button & 3-Step Animated Tour: zero auto-timer, exact Persian copy, and GPU-only CSS', () => {
  // 1. 3-step manual tour metadata & exact step progression
  assert.equal(UI_V4_GUIDE_TOTAL_STEPS, 3);
  assert.equal(UI_V4_GUIDE_STEPS.length, 3);
  assert.equal(startUiV4Guide(), 1);
  assert.equal(getNextUiV4GuideStep(1), 2);
  assert.equal(getNextUiV4GuideStep(2), 3);
  assert.equal(getNextUiV4GuideStep(3), null);
  assert.equal(getNextUiV4GuideStep(null), null);

  assert.equal(getUiV4GuideStepMeta(1).bodyFa, 'آمار، کد هدیه، اخبار و تنظیمات صدا در این نوار قرار دارند.');
  assert.equal(getUiV4GuideStepMeta(2).bodyFa, 'برای تعویض سریع اسلحه در هر اسلات، مستقیم روی تفنگها بزنید.');
  assert.ok(getUiV4GuideStepMeta(3).bodyFa.includes('مود') && getUiV4GuideStepMeta(3).bodyFa.includes('سختی بات‌ها'));

  // 2. MainMenuV4 places «راهنما» directly beside OG in header-actions & has ZERO automatic hint timers
  const menuTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'MainMenuV4.tsx'), 'utf-8');
  const helpBtnIdx = menuTsx.indexOf('data-testid="uiv4-btn-help"');
  const ogBtnIdx = menuTsx.indexOf('data-testid="btn-open-og-event"');
  assert.ok(helpBtnIdx > 0 && ogBtnIdx > helpBtnIdx, 'Help button must sit directly right (before in RTL DOM) of OG button');
  assert.equal(menuTsx.includes('25_000'), false, 'No 25s auto-hint timer may remain in MainMenuV4');
  assert.equal(menuTsx.includes('previewHint'), false, 'No auto-hint state may remain in MainMenuV4');

  // 3. CSS checks: Help button scale3d(0.95) active feedback & GPU-only tour animations (zero box-shadow/filter/blur)
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const helpBtnBlock = css.match(/\.uiv4-header\s+\.uiv4-btn-help\s*\{[^}]*\}/);
  const helpActiveBlock = css.match(/\.uiv4-header\s+\.uiv4-btn-help:active\s*\{[^}]*\}/);
  const tourCardBlock = css.match(/(?:^|\n)\.uiv4-tour-card\s*\{[^}]*\}/);
  const tourBackdrop = css.match(/(?:^|\n)\.uiv4-tour-backdrop\s*\{[^}]*\}/);
  const kfEnter = css.match(/@keyframes\s+uiv4-tour-card-enter\s*\{[\s\S]*?\n\}/);
  const kfRing = css.match(/@keyframes\s+uiv4-hint-ring-pulse\s*\{[\s\S]*?\n\}/);
  const kfNudge = css.match(/@keyframes\s+uiv4-hint-chip-nudge\s*\{[\s\S]*?\n\}/);
  const kfGlow = css.match(/@keyframes\s+uiv4-hint-chip-glow\s*\{[\s\S]*?\n\}/);
  assert.ok(helpBtnBlock && helpActiveBlock && tourCardBlock && tourBackdrop && kfEnter && kfRing && kfNudge && kfGlow);

  assert.ok(helpActiveBlock[0].includes('scale3d(0.95, 0.95, 1)'));
  assert.ok(tourBackdrop[0].includes('transition: opacity'));
  for (const kf of [kfEnter[0], kfRing[0], kfNudge[0], kfGlow[0]]) {
    assert.equal(/box-shadow|filter|blur|backdrop-filter/i.test(kf), false);
  }
});

test('v1.0.5 Menu Craft Upgrade: dynamic Bot/Mode icons, Training dart-bullseye SVG, Tour de-jank, Modal zoom & gameplay pause', () => {
  const iconsTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'icons.tsx'), 'utf-8');
  const menuTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'MainMenuV4.tsx'), 'utf-8');
  const sidebarTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'LeftSidebarDrawerV4.tsx'), 'utf-8');
  const loadoutTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'QuickLoadoutDrawerV4.tsx'), 'utf-8');
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

  // 1. Dynamic Bot Difficulty & Offline Mode SVG icons wired in MainMenuV4
  assert.ok(iconsTsx.includes('export const IconBotDifficultyV4'));
  assert.ok(iconsTsx.includes('data-diff-icon="weak"') && iconsTsx.includes('data-diff-icon="medium"') && iconsTsx.includes('data-diff-icon="strong"'));
  assert.ok(iconsTsx.includes('export const IconOfflineModeV4'));
  assert.ok(iconsTsx.includes('data-mode-icon="tdm"') && iconsTsx.includes('data-mode-icon="ffa"') && iconsTsx.includes('data-mode-icon="sniper"'));
  assert.ok(menuTsx.includes('<IconBotDifficultyV4') && menuTsx.includes('<IconOfflineModeV4'));

  // 2. Training icon split into two independent GPU-composited <svg> layers inside .uiv4-target-stage (zero SVG <g> repaint)
  assert.ok(iconsTsx.includes('uiv4-target-stage') && iconsTsx.includes("'uiv4-target-board'") && iconsTsx.includes("'uiv4-target-dart'"));
  assert.equal(css.includes('transform-box: fill-box'), false, 'Training target animation must use independent SVG GPU layers, not SVG <g> transform-box');
  for (const kfName of [
    'uiv4-target-dart-fly',
    'uiv4-target-board-hit',
    'uiv4-target-dart-strike',
    'uiv4-target-board-recoil',
    'uiv4-chip-icon-pop',
    'uiv4-ambient-glow',
    'uiv4-modal-zoom-in',
    'uiv4-backdrop-fade-in',
  ]) {
    const kf = css.match(new RegExp(`@keyframes\\s+${kfName}\\s*\\{[\\s\\S]*?\\n\\}`));
    assert.ok(kf, `Expected @keyframes ${kfName}`);
    assert.equal(/box-shadow|filter|blur|backdrop-filter|width|height|top|left/i.test(kf[0]), false, `${kfName} must be strictly GPU transform/opacity`);
  }

  // 3. Help Tour de-jank: permanent z-index: auto on .uiv4-menu-body, keyed tour card, zero Frame-2 remount hooks
  const menuBodyBlock = css.match(/(?:^|\n)\.uiv4-menu-body\s*\{[^}]*\}/);
  assert.ok(menuBodyBlock && menuBodyBlock[0].includes('z-index: auto'));
  assert.equal(css.includes('.uiv4-menu-body.is-tour-active'), false);
  assert.ok(menuTsx.includes('key={`tour-step-${activeGuideMeta.step}`}'));
  assert.equal(sidebarTsx.includes('setOpenSeq'), false);
  assert.equal(loadoutTsx.includes('setStaggerSeq'), false);

  // 4. Staggered maps/missions tab switching + modal zoom-in + complete body[data-state="playing"] animation pause
  assert.ok(menuTsx.includes('key={`maps-${tabSwitchSeq}`}') && menuTsx.includes('key={`missions-${tabSwitchSeq}`}'));
  const modalShell = css.match(/(?:^|\n)\.uiv4-modal-shell\s*\{[^}]*\}/);
  assert.ok(modalShell && modalShell[0].includes('uiv4-modal-zoom-in'));
  const playingPause = css.match(/body\[data-state="playing"\][\s\S]*?\{[^}]*\}/);
  assert.ok(playingPause);
  for (const sel of [
    '.uiv4-target-dart',
    '.uiv4-target-board',
    '.uiv4-btn-start-tactical::before',
    '.uiv4-map-row.is-selected::before',
    '.uiv4-loadout-chip.is-slot-active::before',
  ]) {
    assert.ok(playingPause[0].includes(sel), `Gameplay pause block must pause ${sel}`);
  }
});

test('v1.0.5 Main Menu Visual Polish Enhancements: Clean Online button, Map cross-swap, Animated speaker, and Bodycam shutter', () => {
  const iconsTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'icons.tsx'), 'utf-8');
  const menuTsx = fs.readFileSync(path.resolve(import.meta.dirname, 'MainMenuV4.tsx'), 'utf-8');
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

  // 1. Online button stays clean with no green status dot
  assert.equal(menuTsx.includes('uiv4-online-live-dot'), false);
  assert.equal(css.includes('uiv4-online-live-dot'), false);

  // 2. Selected Map smooth vertical cross-swap (~0.25s)
  assert.ok(menuTsx.includes('uiv4-selected-map-stage') && menuTsx.includes('uiv4-selected-map-slot is-leaving') && menuTsx.includes('uiv4-selected-map-active-slot'));
  const swapOut = css.match(/@keyframes\s+uiv4-map-swap-out\s*\{[\s\S]*?\n\}/);
  const swapIn = css.match(/@keyframes\s+uiv4-map-swap-in\s*\{[\s\S]*?\n\}/);
  assert.ok(swapOut && swapIn);
  assert.ok(swapOut[0].includes('translate3d(0, -6px, 0)') && swapIn[0].includes('translate3d(0, 6px, 0)'));

  // 3. Multi-layer GPU-composited Speaker icon (body + pulsing waves + smooth red mute X)
  assert.ok(iconsTsx.includes('uiv4-sound-stage') && iconsTsx.includes('uiv4-sound-wave-1') && iconsTsx.includes('uiv4-sound-wave-2') && iconsTsx.includes('uiv4-sound-mute-x'));
  const muteXRule = css.match(/(?:^|\n)\.uiv4-sound-mute-x\s*\{[^}]*\}/);
  assert.ok(muteXRule && muteXRule[0].includes('#f87171'));

  // 4. Fast Bodycam Shutter launch transition (~0.32s), unmounted & hidden in gameplay
  assert.ok(menuTsx.includes('data-testid="uiv4-launch-shutter"') && menuTsx.includes("handleTriggerLaunch('START_OFFLINE')") && menuTsx.includes("handleTriggerLaunch('OPEN_TRAINING')"));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-launch-shutter') && css.includes('display: none !important'));

  // 5. All new keyframes are strictly GPU transform/opacity and new infinite animations pause in gameplay
  for (const kfName of [
    'uiv4-map-swap-out',
    'uiv4-map-swap-in',
    'uiv4-sound-wave-pulse',
    'uiv4-menu-launch-zoom',
    'uiv4-shutter-veil-in',
    'uiv4-shutter-blade-close',
  ]) {
    const kf = css.match(new RegExp(`@keyframes\\s+${kfName}\\s*\\{[\\s\\S]*?\\n\\}`));
    assert.ok(kf, `Expected @keyframes ${kfName}`);
    assert.equal(/box-shadow|filter|blur|backdrop-filter|width|height|top|left/i.test(kf[0]), false, `${kfName} must be strictly GPU transform/opacity`);
  }

  const playingPause = css.match(/body\[data-state="playing"\][\s\S]*?\{[^}]*\}/);
  assert.ok(playingPause);
  for (const sel of [
    '.uiv4-sound-wave-1',
    '.uiv4-sound-wave-2',
  ]) {
    assert.ok(playingPause[0].includes(sel), `Gameplay pause block must pause ${sel}`);
  }
});

test('Hidden Admin Theme Preview: case-insensitive parsa343501 unlock, Christmas theme isolation, 60fps snow & lock reset', () => {
  // Always start cleanly locked
  lockUiV4AdminTheme();
  assert.deepEqual(getUiV4AdminThemeState(), { unlocked: false, theme: 'default' });

  // Case-insensitive & trimmed passcode verification; wrong codes rejected silently
  assert.equal(verifyUiV4AdminPasscode('parsa343501'), true);
  assert.equal(verifyUiV4AdminPasscode('PARSA343501'), true);
  assert.equal(verifyUiV4AdminPasscode('  PaRsA343501  '), true);
  assert.equal(verifyUiV4AdminPasscode('wrong123'), false);
  assert.equal(verifyUiV4AdminPasscode(''), false);

  // Cannot activate Christmas theme while locked
  assert.equal(tryUnlockUiV4AdminTheme('badcode'), false);
  setUiV4AdminPreviewTheme('christmas');
  assert.deepEqual(getUiV4AdminThemeState(), { unlocked: false, theme: 'default' });

  // Unlocking opens admin preview while keeping default theme until selected
  assert.equal(tryUnlockUiV4AdminTheme('PaRsA343501'), true);
  assert.deepEqual(getUiV4AdminThemeState(), { unlocked: true, theme: 'default' });

  // Mock body.classList toggles theme-christmas cleanly on switch and removes it on lock
  const classes = new Set<string>();
  const mockDoc = {
    body: {
      classList: {
        toggle: (token: string, force?: boolean) => {
          const on = force !== undefined ? force : !classes.has(token);
          if (on) classes.add(token);
          else classes.delete(token);
          return on;
        },
      },
    },
  };

  const xmasState = setUiV4AdminPreviewTheme('christmas');
  assert.deepEqual(xmasState, { unlocked: true, theme: 'christmas' });
  syncBodyChristmasThemeClass(xmasState, mockDoc);
  assert.equal(classes.has('theme-christmas'), true);

  const lockedState = lockUiV4AdminTheme();
  assert.deepEqual(lockedState, { unlocked: false, theme: 'default' });
  syncBodyChristmasThemeClass(lockedState, mockDoc);
  assert.equal(classes.has('theme-christmas'), false);

  // Mobile 60fps budget: 15..18 lightweight flakes (orb + crystal, sm/md) & 12 fairy lights
  assert.ok(UI_V4_CHRISTMAS_SNOWFLAKES.length >= 15 && UI_V4_CHRISTMAS_SNOWFLAKES.length <= 18);
  assert.ok(UI_V4_CHRISTMAS_SNOWFLAKES.some((f) => f.kind === 'orb'));
  assert.ok(UI_V4_CHRISTMAS_SNOWFLAKES.some((f) => f.kind === 'crystal'));
  assert.ok(UI_V4_CHRISTMAS_SNOWFLAKES.some((f) => f.sizeTier === 'sm'));
  assert.ok(UI_V4_CHRISTMAS_SNOWFLAKES.some((f) => f.sizeTier === 'md'));

  assert.ok(UI_V4_CHRISTMAS_LIGHTS.length >= 12);
  for (const color of ['red', 'gold', 'green', 'ice'] as const) {
    assert.ok(UI_V4_CHRISTMAS_LIGHTS.some((b) => b.color === color), `Expected fairy-light color ${color}`);
  }

  // Strictly GPU-only: snow = translate3d only, lights = opacity only, both containers have contain: layout style paint + pointer-events: none
  const css = fs.readFileSync(path.resolve(import.meta.dirname, 'ui-v4.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const snowKf = css.match(/@keyframes\s+uiv4-snow-fall\s*\{[\s\S]*?\n\}/);
  const lightKf = css.match(/@keyframes\s+uiv4-xmas-light-twinkle\s*\{[\s\S]*?\n\}/);
  const snowLayer = css.match(/(?:^|\n)\.uiv4-xmas-snow-layer\s*\{[^}]*\}/);
  const lightsBar = css.match(/(?:^|\n)\.uiv4-xmas-lights-bar\s*\{[^}]*\}/);
  assert.ok(snowKf && lightKf && snowLayer && lightsBar);
  assert.ok(snowKf[0].includes('translate3d('));
  assert.equal(/box-shadow|text-shadow|filter|blur|backdrop-filter|width|height|top|left/i.test(snowKf[0]), false);
  assert.ok(lightKf[0].includes('opacity:'));
  assert.equal(/transform|scale|box-shadow|text-shadow|filter|blur|backdrop-filter|width|height|top|left/i.test(lightKf[0]), false);
  assert.ok(snowLayer[0].includes('pointer-events: none') && snowLayer[0].includes('contain: layout style paint'));
  assert.ok(lightsBar[0].includes('pointer-events: none') && lightsBar[0].includes('contain: layout style paint'));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-xmas-snow-layer'));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-xmas-lights-bar'));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-xmas-decor'));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-xmas-flake'));
  assert.ok(css.includes('body[data-state="playing"] .uiv4-xmas-bulb'));
  assert.ok(css.includes('body.theme-christmas .uiv4-main-menu .uiv4-rail-btn'));
  assert.ok(css.includes('body.theme-christmas .uiv4-main-menu .uiv4-loadout-chip'));
  assert.ok(css.includes('body.theme-christmas .uiv4-main-menu .uiv4-map-row'));

  // Zero mention of Christmas or admin inside Patch Notes / Changelog
  const changelogBlob = JSON.stringify(UI_V4_CHANGELOG);
  assert.equal(/کریسمس|christmas|ادمین|parsa343501/i.test(changelogBlob), false);
});






