import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHRISTMAS_EVENT_MISSIONS,
  CHRISTMAS_EVENT_STORAGE_KEY,
  EPIC_M249_SAKURA_CRIMSON_HEX,
  EPIC_M249_SAKURA_ID,
  EPIC_M249_SAKURA_IMAGE_URL,
  EPIC_M249_SAKURA_PINK_HEX,
  claimChristmasEventMission,
  claimChristmasGrandReward,
  computeChristmasFrostLensOpacity,
  createFreshChristmasEventState,
  getChristmasEventView,
  loadChristmasEventState,
  recordChristmasEventProgress,
  sanitizeChristmasEventState,
  saveChristmasEventState,
} from './christmasEvent';
import {
  COSMETIC_ITEM_BY_ID,
  createInitialCosmeticsState,
  equipCosmeticItem,
  getSpinBannerItems,
  unlockCosmeticItem,
} from './cosmetics';
import { SPIN_BANNERS } from './spins.config';

describe('Christmas Frostbite Bodycam Lens Opacity', () => {
  it('stays completely invisible (0) when Christmas theme is off, in menu, or godMode is active', () => {
    assert.equal(
      computeChristmasFrostLensOpacity({
        isChristmasActive: false,
        isPlaying: true,
        hp: 20,
        maxHp: 100,
        damageFlash01: 1,
      }),
      0
    );
    assert.equal(
      computeChristmasFrostLensOpacity({
        isChristmasActive: true,
        isPlaying: false,
        hp: 10,
        maxHp: 100,
        damageFlash01: 1,
      }),
      0
    );
    assert.equal(
      computeChristmasFrostLensOpacity({
        isChristmasActive: true,
        isPlaying: true,
        hp: 15,
        maxHp: 100,
        damageFlash01: 1,
        godMode: true,
      }),
      0
    );
  });

  it('stays 0 at full HP with no damage hit, and rises progressively on damage burst or low HP', () => {
    assert.equal(
      computeChristmasFrostLensOpacity({
        isChristmasActive: true,
        isPlaying: true,
        hp: 100,
        maxHp: 100,
        damageFlash01: 0,
      }),
      0
    );

    const onHitAtFullHp = computeChristmasFrostLensOpacity({
      isChristmasActive: true,
      isPlaying: true,
      hp: 85,
      maxHp: 100,
      damageFlash01: 0.9,
    });
    assert.ok(onHitAtFullHp > 0.7 && onHitAtFullHp <= 0.94);

    const midLowHp = computeChristmasFrostLensOpacity({
      isChristmasActive: true,
      isPlaying: true,
      hp: 50,
      maxHp: 100,
      damageFlash01: 0,
    });
    const criticalHp = computeChristmasFrostLensOpacity({
      isChristmasActive: true,
      isPlaying: true,
      hp: 15,
      maxHp: 100,
      damageFlash01: 0,
    });
    assert.ok(midLowHp > 0.15);
    assert.ok(criticalHp > midLowHp);
    assert.ok(criticalHp <= 0.94);
  });
});

describe('Hidden Christmas Event Missions & Grand Reward', () => {
  it('defines 3 simple Christmas missions and tracks headshot, snowman_pop, and match_win accurately', () => {
    assert.equal(CHRISTMAS_EVENT_MISSIONS.length, 3);
    let st = createFreshChristmasEventState();

    // Advance headshot mission
    st = recordChristmasEventProgress(st, 'headshot', 2).state;
    assert.equal(st.progress.bell_headshots, 2);
    assert.equal(claimChristmasEventMission(st, 'bell_headshots').grantedSpins, 0);

    st = recordChristmasEventProgress(st, 'headshot', 5).state;
    assert.equal(st.progress.bell_headshots, 3); // clamped to target

    const claimed = claimChristmasEventMission(st, 'bell_headshots');
    assert.equal(claimed.grantedSpins, 1);
    assert.equal(claimed.state.claimedMissions.bell_headshots, true);

    // Double claim is blocked
    assert.equal(claimChristmasEventMission(claimed.state, 'bell_headshots').grantedSpins, 0);

    // Snowman pop & win missions
    const s2 = recordChristmasEventProgress(claimed.state, 'snowman_pop', 3).state;
    const s3 = recordChristmasEventProgress(s2, 'match_win', 1).state;
    const view = getChristmasEventView(s3);
    assert.equal(view.completedCount, 3);
    assert.equal(view.claimableMissionCount, 2);
    assert.equal(view.grandRewardUnlocked, true);
    assert.equal(view.canClaimGrandReward, true);
  });

  it('unlocks and claims Epic M249 Sakura Crimson via mission completion or admin preview', () => {
    const fresh = createFreshChristmasEventState();
    assert.equal(claimChristmasGrandReward(fresh).grantedSkinId, null);

    // Admin preview claim works when explicitly allowed
    const adminClaim = claimChristmasGrandReward(fresh, { allowAdminPreviewClaim: true });
    assert.equal(adminClaim.grantedSkinId, EPIC_M249_SAKURA_ID);
    assert.equal(adminClaim.state.grandRewardClaimed, true);
    // Second claim does not re-grant
    assert.equal(
      claimChristmasGrandReward(adminClaim.state, { allowAdminPreviewClaim: true }).grantedSkinId,
      null
    );

    // Normal player claim after completing 1 mission
    const prog = recordChristmasEventProgress(fresh, 'match_win', 1).state;
    const normalClaim = claimChristmasGrandReward(prog);
    assert.equal(normalClaim.grantedSkinId, EPIC_M249_SAKURA_ID);
  });

  it('persists safely and recovers cleanly from corrupted localStorage', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    const st = recordChristmasEventProgress(createFreshChristmasEventState(), 'snowman_pop', 2).state;
    saveChristmasEventState(st, fakeStorage);
    assert.equal(loadChristmasEventState(fakeStorage).progress.snowman_pop, 2);

    mem.set(CHRISTMAS_EVENT_STORAGE_KEY, '{broken_json');
    assert.deepEqual(loadChristmasEventState(fakeStorage), createFreshChristmasEventState());

    const sanitized = sanitizeChristmasEventState({
      progress: { bell_headshots: 999, snowman_pop: -5 },
      claimedMissions: { bell_headshots: true, christmas_win: true },
    });
    assert.equal(sanitized.progress.bell_headshots, 3);
    assert.equal(sanitized.progress.snowman_pop, 0);
    assert.equal(sanitized.claimedMissions.bell_headshots, true);
    assert.equal(sanitized.claimedMissions.christmas_win, false);
  });
});

describe('Epic M249: Sakura Crimson Catalog & Isolation', () => {
  it('registers M249 Sakura Crimson as pure Epic m249_skin without altering any Spin Banner pools', () => {
    const item = COSMETIC_ITEM_BY_ID.get(EPIC_M249_SAKURA_ID);
    assert.ok(item, 'M249 Sakura Crimson must exist in COSMETIC_ITEMS');
    assert.equal(item.category, 'm249_skin');
    assert.equal(item.rarity, 'epic');
    assert.equal(item.colorHex, EPIC_M249_SAKURA_CRIMSON_HEX);
    assert.equal(item.accentHex, EPIC_M249_SAKURA_PINK_HEX);
    assert.ok(EPIC_M249_SAKURA_IMAGE_URL.includes('HXXFTxgW0AA1hWz_ba940284.jpg'));

    // Must NOT pollute or alter any existing spin wheel banner pool
    for (const banner of SPIN_BANNERS) {
      assert.notEqual(banner.featuredItemId, EPIC_M249_SAKURA_ID);
      const pool = getSpinBannerItems(banner.id);
      assert.equal(
        pool.some((entry) => entry.id === EPIC_M249_SAKURA_ID),
        false
      );
    }

    // Standard unlock & equip workflow works cleanly
    let cos = createInitialCosmeticsState();
    assert.equal(equipCosmeticItem(cos, 'm249_skin', EPIC_M249_SAKURA_ID).equipped.m249_skin, null);
    cos = unlockCosmeticItem(cos, EPIC_M249_SAKURA_ID).state;
    cos = equipCosmeticItem(cos, 'm249_skin', EPIC_M249_SAKURA_ID);
    assert.equal(cos.equipped.m249_skin, EPIC_M249_SAKURA_ID);
  });
});
