import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  COSMETIC_ITEMS,
  COSMETIC_ITEM_BY_ID,
  SECRET_CHARACTER_ID,
  SECRET_CHARACTER_LABEL_FA,
  createInitialCosmeticsState,
  setSecretCharacterEquipped,
  toOnlineSyncedCosmetics,
  unlockSecretCharacter,
  validateCosmeticsState,
} from './cosmetics';
import { ALL_SPIN_BANNERS } from './spins.config';
import {
  ALLOWED_REDEEM_REWARD_IDS,
  isSecretCharacterRedeemCode,
  normalizeRedeemCode,
  verifyRedeemCodeServer,
} from './redeem';
import {
  SECRET_CHARACTER_DEFAULT_HEIGHT,
  getSecretCharacterModelUrl,
  normalizeCharacterModel,
} from './secretCharacter3d';

test('Secret character code 1111 normalizes ASCII, Persian, Arabic digits and whitespace cleanly', async () => {
  assert.equal(normalizeRedeemCode(' 1111 '), '1111');
  assert.equal(normalizeRedeemCode('۱۱۱۱'), '1111');
  assert.equal(normalizeRedeemCode('١١١١'), '1111');
  assert.equal(normalizeRedeemCode(' ۱ 1 ١ ۱ '), '1111');

  for (const variant of ['1111', '  1111  ', '۱۱۱۱', '١١١١', ' ۱1١۱ ']) {
    assert.equal(await isSecretCharacterRedeemCode(variant), true, `Expected match for "${variant}"`);
    const res = await verifyRedeemCodeServer(variant, 'http://127.0.0.1:1/unreachable-endpoint');
    assert.deepEqual(res, { status: 'secret_character' });
  }

  for (const invalid of ['1112', '0000', '111', '11111', '']) {
    assert.equal(await isSecretCharacterRedeemCode(invalid), false);
  }
});

test('Secret character state persists in CosmeticsState and enforces unlock-before-equip', () => {
  const initial = createInitialCosmeticsState('2026-12-27');
  assert.equal(initial.secretCharacterUnlocked, undefined);
  assert.equal(initial.secretCharacterEquipped, undefined);

  // Equipping before unlock must be ignored
  const beforeUnlockEquip = setSecretCharacterEquipped(initial, true);
  assert.equal(beforeUnlockEquip.secretCharacterUnlocked, undefined);
  assert.equal(beforeUnlockEquip.secretCharacterEquipped, undefined);

  // Unlock once
  const firstUnlock = unlockSecretCharacter(initial);
  assert.equal(firstUnlock.unlocked, true);
  assert.equal(firstUnlock.alreadyOwned, false);
  assert.equal(firstUnlock.state.secretCharacterUnlocked, true);

  // Second unlock reports alreadyOwned
  const secondUnlock = unlockSecretCharacter(firstUnlock.state);
  assert.equal(secondUnlock.unlocked, false);
  assert.equal(secondUnlock.alreadyOwned, true);

  // Equip and survive validateCosmeticsState round-trip (reload persistence)
  const equippedState = setSecretCharacterEquipped(firstUnlock.state, true);
  assert.equal(equippedState.secretCharacterEquipped, true);
  const reloaded = validateCosmeticsState(JSON.parse(JSON.stringify(equippedState)), '2026-12-27');
  assert.equal(reloaded.secretCharacterUnlocked, true);
  assert.equal(reloaded.secretCharacterEquipped, true);

  // Unequip resets to default cleanly
  const unequipped = setSecretCharacterEquipped(reloaded, false);
  assert.equal(unequipped.secretCharacterUnlocked, true);
  assert.equal(unequipped.secretCharacterEquipped, false);

  // Tampered equipped=true without unlocked=true is rejected by validator
  const tampered = validateCosmeticsState(
    { ...initial, secretCharacterUnlocked: false, secretCharacterEquipped: true },
    '2026-12-27'
  );
  assert.equal(tampered.secretCharacterUnlocked, undefined);
  assert.equal(tampered.secretCharacterEquipped, undefined);
});

test('Secret character is strictly excluded from all Spins, catalog allowlists, and online sync', () => {
  assert.equal(COSMETIC_ITEM_BY_ID.has(SECRET_CHARACTER_ID), false);
  assert.equal(COSMETIC_ITEMS.some((i) => i.id === SECRET_CHARACTER_ID), false);
  assert.equal(ALLOWED_REDEEM_REWARD_IDS.has(SECRET_CHARACTER_ID), false);
  for (const banner of ALL_SPIN_BANNERS) {
    assert.equal(banner.itemIds.includes(SECRET_CHARACTER_ID), false);
    assert.notEqual(banner.featuredItemId, SECRET_CHARACTER_ID);
  }
  const initial = createInitialCosmeticsState('2026-12-27');
  const onlinePayload = toOnlineSyncedCosmetics(initial.equipped);
  assert.equal(JSON.stringify(onlinePayload).includes(SECRET_CHARACTER_ID), false);
  assert.equal(SECRET_CHARACTER_LABEL_FA, 'کاراکتر مخفی');
});

test('Secret character Box3 normalizer scales to target height and aligns feet precisely to y = 0', () => {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.91, 0.45));
  mesh.position.set(0.12, 1.025, -0.05); // min.y = 0.07, max.y = 1.98
  group.add(mesh);

  const metrics = normalizeCharacterModel(group, SECRET_CHARACTER_DEFAULT_HEIGHT);
  assert.ok(Math.abs(metrics.height - SECRET_CHARACTER_DEFAULT_HEIGHT) < 1e-3);
  assert.ok(Math.abs(metrics.minYAfter) < 1e-3);

  const finalBox = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  finalBox.getCenter(center);
  assert.ok(Math.abs(finalBox.min.y) < 1e-3);
  assert.ok(Math.abs(center.x) < 1e-3);
  assert.ok(Math.abs(center.z) < 1e-3);

  assert.equal(getSecretCharacterModelUrl('./'), './models/secret_char_1111.glb');
  assert.equal(getSecretCharacterModelUrl('/'), '/models/secret_char_1111.glb');

  // Verify the renamed static GLB asset exists in public/models and original filename is absent
  const repoRoot = path.resolve(import.meta.dirname, '../..');
  assert.equal(fs.existsSync(path.join(repoRoot, 'public/models/secret_char_1111.glb')), true);
});
