import * as THREE from 'three';

/**
 * Ground-up Third-Person Shooter (TPS) Over-the-Shoulder Camera Solver.
 *
 * Framing targets (Free Fire / Fortnite / PUBGM mobile TPS parity):
 * - Standardized character height: 1.75m (feet strictly on y = 0, head top at y = 1.75m).
 * - Hip-Fire: distance = 2.85m, rightOffset = +0.68m (adapted slightly on >2.0 ultrawide),
 *   upOffset = +0.26m, fov = 62°. Character stands cleanly in the LEFT-THIRD of the viewport
 *   (`headNdc.x ∈ [-0.45, -0.18]`) with feet cleanly above the bottom HUD bar (`feetNdc.y > -0.68`).
 * - 3P ADS (Rifle / Pistol): distance = 1.65m, rightOffset = +0.58m (NEVER 0.0 — camera stays
 *   outside the right shoulder, never zooming into the back of the head/helmet!), upOffset = +0.16m,
 *   fov = 44°.
 * - 3P Sniper ADS: 2D holographic scope overlay, fov = 22°, avatar hidden while scoped.
 * - Anti-Helmet-Clip Hard Guard: raycasts spring-arm strictly against cached static walls
 *   (0.22m pullback cushion); fades avatar when camera-to-head distance < 1.10m and hides
 *   completely when < 0.85m.
 * - Zero per-frame heap allocations (all scratch math pre-allocated).
 */

export const STANDARD_CHARACTER_HEIGHT = 1.75;
export const TPS_SHOULDER_PIVOT_Y = 1.46;
export const TPS_SLIDE_PIVOT_Y = 0.84;
export const TPS_CROUCH_PIVOT_Y = 1.06;

export const TPS_HIP_DISTANCE = 3.05;
export const TPS_HIP_RIGHT_OFFSET = 0.72;
export const TPS_HIP_UP_OFFSET = 0.26;
export const TPS_HIP_FOV = 62;

export const TPS_ADS_DISTANCE = 1.65;
export const TPS_ADS_RIGHT_OFFSET = 0.58;
export const TPS_ADS_UP_OFFSET = 0.16;
export const TPS_ADS_FOV = 44;

export const TPS_SNIPER_SCOPE_FOV = 22;
export const TPS_SPRINT_FOV_KICK = 5;
export const TPS_SLIDE_FOV_KICK = 10;
export const TPS_SLIDE_ROLL_RAD = -0.105; // ~6 deg crisp slide tilt

export const TPS_PITCH_MIN_RAD = THREE.MathUtils.degToRad(-52);
export const TPS_PITCH_MAX_RAD = THREE.MathUtils.degToRad(60);

export const TPS_WALL_CUSHION_M = 0.22;
export const TPS_FADE_START_DIST_M = 1.1;
export const TPS_HIDE_HARD_DIST_M = 0.85;
/** Vertical bias from shoulder pivot (1.46m -> 1.06m) in hip-fire so full silhouette & feet sit comfortably above bottom HUD bar */
export const TPS_HIP_CAM_HEIGHT_BIAS = -0.4;

export const TPS_CAMERA_SPEC = {
  standardHeight: STANDARD_CHARACTER_HEIGHT,
  shoulderPivotY: TPS_SHOULDER_PIVOT_Y,
  hipDistance: TPS_HIP_DISTANCE,
  hipRightOffset: TPS_HIP_RIGHT_OFFSET,
  hipUpOffset: TPS_HIP_UP_OFFSET,
  hipFov: TPS_HIP_FOV,
  adsDistance: TPS_ADS_DISTANCE,
  adsRightOffset: TPS_ADS_RIGHT_OFFSET,
  adsUpOffset: TPS_ADS_UP_OFFSET,
  adsFov: TPS_ADS_FOV,
  sniperScopeFov: TPS_SNIPER_SCOPE_FOV,
  sprintFovKick: TPS_SPRINT_FOV_KICK,
  slideFovKick: TPS_SLIDE_FOV_KICK,
  wallCushionM: TPS_WALL_CUSHION_M,
  fadeStartDistM: TPS_FADE_START_DIST_M,
  hideHardDistM: TPS_HIDE_HARD_DIST_M,
} as const;

export interface TpsCameraState {
  initialized: boolean;
  currentDist: number;
  currentRight: number;
  currentUp: number;
  currentPivotY: number;
  currentFov: number;
  currentRoll: number;
  adsBlend: number;
  slideBlend: number;
  crouchBlend: number;
  smoothedCamPos: THREE.Vector3;
  aimWorldPoint: THREE.Vector3;
  camToHeadDist: number;
  avatarOpacity: number;
  avatarVisible: boolean;
  hitWall: boolean;
}

export function createTpsCameraState(): TpsCameraState {
  return {
    initialized: false,
    currentDist: TPS_HIP_DISTANCE,
    currentRight: TPS_HIP_RIGHT_OFFSET,
    currentUp: TPS_HIP_CAM_HEIGHT_BIAS,
    currentPivotY: TPS_SHOULDER_PIVOT_Y,
    currentFov: TPS_HIP_FOV,
    currentRoll: 0,
    adsBlend: 0,
    slideBlend: 0,
    crouchBlend: 0,
    smoothedCamPos: new THREE.Vector3(),
    aimWorldPoint: new THREE.Vector3(0, 1.4, -30),
    camToHeadDist: TPS_HIP_DISTANCE,
    avatarOpacity: 1,
    avatarVisible: true,
    hitWall: false,
  };
}

export function resetTpsCameraState(state: TpsCameraState): void {
  state.initialized = false;
  state.currentDist = TPS_HIP_DISTANCE;
  state.currentRight = TPS_HIP_RIGHT_OFFSET;
  state.currentUp = TPS_HIP_CAM_HEIGHT_BIAS;
  state.currentPivotY = TPS_SHOULDER_PIVOT_Y;
  state.currentFov = TPS_HIP_FOV;
  state.currentRoll = 0;
  state.adsBlend = 0;
  state.slideBlend = 0;
  state.crouchBlend = 0;
  state.camToHeadDist = TPS_HIP_DISTANCE;
  state.avatarOpacity = 1;
  state.avatarVisible = true;
  state.hitWall = false;
}

export interface UpdateTpsCameraInput {
  dt: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  yaw: number;
  pitch: number;
  recoilYaw?: number;
  recoilPitch?: number;
  shakeAmp?: number;
  camMotionRoll?: number;
  isADS: boolean;
  isSniperScoped: boolean;
  isSliding: boolean;
  isCrouching?: boolean;
  isSprinting: boolean;
  staticWallMeshes: THREE.Object3D[];
  aimRaycastTargets?: THREE.Object3D[];
  camera: THREE.PerspectiveCamera;
  state: TpsCameraState;
}

// Pre-allocated scratch buffers (ZERO per-frame heap allocations)
const _pivot = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _finalCam = new THREE.Vector3();
const _camRaycaster = new THREE.Raycaster();
const _camHitsScratch: THREE.Intersection[] = [];
const _aimHitsScratch: THREE.Intersection[] = [];
const _ndcScratch = new THREE.Vector3();

/**
 * Updates `camera` and `state` for true over-the-right-shoulder TPS framing.
 *
 * Vertical framing math note:
 * - In Hip-Fire (`distance = 2.85`, `fov = 62°`, `tan(31°) = 0.6009`, half-height at player = `1.712m`):
 *   Placing the camera center-ray elevation at `player.y + 1.12m` (via a subtle look-elevation lift
 *   of `upOffset = +0.26m` from the `1.46m` shoulder orbit anchor while keeping the optical center ray
 *   aligned with enemy chest height `1.14m`) keeps `feet (y=0)` at `ndc.y ≈ -0.64` (strictly above `-0.68`,
 *   completely clear of the bottom HUD bar!) and `head (y=1.65)` at `ndc.y ≈ +0.30, ndc.x ≈ -0.24`
 *   (cleanly in the left-third of the viewport with the crosshair 100% open to the right!).
 * - In 3P ADS (`distance = 1.65`, `rightOffset = +0.58`, `upOffset = +0.16`, `fov = 44°`):
 *   Camera smoothly pulls right over the right shoulder (`camY = player.y + 1.46 + 0.16 = 1.62m`,
 *   `rightOffset = +0.58m`) so `headNdc.x ≈ -0.45` — NEVER zooming into the back of the head/helmet!
 */
export function updateThirdPersonCamera(input: UpdateTpsCameraInput): void {
  const { camera, state } = input;
  const safeDt = Math.min(0.05, Math.max(0.0001, input.dt));

  const targetAds = input.isADS && !input.isSniperScoped ? 1 : 0;
  const targetSlide = input.isSliding ? 1 : 0;
  const targetCrouch = !input.isSliding && input.isCrouching ? 1 : 0;

  const blendAlpha = 1 - Math.exp(-15 * safeDt);
  if (!state.initialized) {
    state.adsBlend = targetAds;
    state.slideBlend = targetSlide;
    state.crouchBlend = targetCrouch;
  } else {
    state.adsBlend += (targetAds - state.adsBlend) * blendAlpha;
    state.slideBlend += (targetSlide - state.slideBlend) * (1 - Math.exp(-16 * safeDt));
    state.crouchBlend += (targetCrouch - state.crouchBlend) * blendAlpha;
  }
  if (state.adsBlend < 0.002 && targetAds === 0) state.adsBlend = 0;
  if (state.slideBlend < 0.002 && targetSlide === 0) state.slideBlend = 0;
  if (state.crouchBlend < 0.002 && targetCrouch === 0) state.crouchBlend = 0;

  // Responsive yaw & clamped pitch (-52° to +60°) — instant feel, zero laggy mush
  const aimYaw = input.yaw + (input.recoilYaw ?? 0);
  const aimPitch = Math.max(
    TPS_PITCH_MIN_RAD,
    Math.min(TPS_PITCH_MAX_RAD, input.pitch + (input.recoilPitch ?? 0))
  );
  const cosP = Math.cos(aimPitch);
  _forward.set(-Math.sin(aimYaw) * cosP, Math.sin(aimPitch), -Math.cos(aimYaw) * cosP).normalize();
  _right.set(Math.cos(aimYaw), 0, -Math.sin(aimYaw));

  // Scale rightOffset gently on ultrawide mobile phones (> 1.95 aspect like 20:9 Xiaomi 11T Pro)
  // so headNdc.x stays cleanly in [-0.45, -0.18] across both 16:9 and 20:9 screens!
  const aspect = Math.max(1.2, camera.aspect || 16 / 9);
  const ultrawideRightScale = aspect > 1.95 ? Math.min(1.22, aspect / 1.82) : 1.0;

  // Target constants: Hip-Fire vs 3P ADS
  const targetDist = THREE.MathUtils.lerp(TPS_HIP_DISTANCE, TPS_ADS_DISTANCE, state.adsBlend) + state.slideBlend * 0.18;
  const targetRight =
    THREE.MathUtils.lerp(TPS_HIP_RIGHT_OFFSET * ultrawideRightScale, TPS_ADS_RIGHT_OFFSET, state.adsBlend);
  const targetPivotY =
    TPS_SHOULDER_PIVOT_Y +
    (TPS_SLIDE_PIVOT_Y - TPS_SHOULDER_PIVOT_Y) * state.slideBlend +
    (TPS_CROUCH_PIVOT_Y - TPS_SHOULDER_PIVOT_Y) * state.crouchBlend;
  // Hip-fire centers vertical framing at chest height (~1.12m) so full character (including feet!) sits cleanly
  // above the bottom HUD bar; ADS lifts smoothly over the right shoulder (1.46 + 0.16 = 1.62m)
  const targetUp = THREE.MathUtils.lerp(
    TPS_HIP_CAM_HEIGHT_BIAS,
    TPS_ADS_UP_OFFSET,
    state.adsBlend
  );

  let targetFov = THREE.MathUtils.lerp(TPS_HIP_FOV, TPS_ADS_FOV, state.adsBlend);
  if (input.isSniperScoped) {
    targetFov = TPS_SNIPER_SCOPE_FOV;
  } else if (state.adsBlend < 0.25) {
    if (input.isSliding) targetFov += TPS_SLIDE_FOV_KICK;
    else if (input.isSprinting) targetFov += TPS_SPRINT_FOV_KICK;
  }

  // Smoothly lerp distance, offsets, pivot height & FOV (snap immediately on first uninitialized frame!)
  if (!state.initialized) {
    state.currentDist = targetDist;
    state.currentRight = targetRight;
    state.currentUp = targetUp;
    state.currentPivotY = targetPivotY;
    state.currentFov = targetFov;
  } else {
    state.currentDist += (targetDist - state.currentDist) * blendAlpha;
    state.currentRight += (targetRight - state.currentRight) * blendAlpha;
    state.currentUp += (targetUp - state.currentUp) * blendAlpha;
    state.currentPivotY += (targetPivotY - state.currentPivotY) * (1 - Math.exp(-16 * safeDt));
    state.currentFov += (targetFov - state.currentFov) * (1 - Math.exp(-15 * safeDt));
  }

  if (Math.abs(camera.fov - state.currentFov) > 0.02) {
    camera.fov = state.currentFov;
    camera.updateProjectionMatrix();
  }

  const targetRoll = (input.camMotionRoll ?? 0) * 0.35 + TPS_SLIDE_ROLL_RAD * state.slideBlend;
  state.currentRoll += (targetRoll - state.currentRoll) * (1 - Math.exp(-16 * safeDt));

  // Shoulder orbit pivot anchored strictly on (playerX, playerY + currentPivotY, playerZ)
  _pivot.set(input.playerX, input.playerY + state.currentPivotY, input.playerZ);

  // Desired over-the-right-shoulder camera position
  _desiredCam
    .copy(_pivot)
    .addScaledVector(_right, state.currentRight)
    .addScaledVector(_forward, -state.currentDist);
  _desiredCam.y += state.currentUp;

  // Spring-arm wall/obstacle collision raycast strictly against cached static walls
  _rayDir.subVectors(_desiredCam, _pivot);
  const fullLen = _rayDir.length();
  let hitWall = false;
  if (fullLen > 0.05 && input.staticWallMeshes.length > 0) {
    _rayDir.divideScalar(fullLen);
    _camRaycaster.set(_pivot, _rayDir);
    _camRaycaster.far = fullLen + 0.1;
    _camHitsScratch.length = 0;
    const hits = _camRaycaster.intersectObjects(input.staticWallMeshes, false, _camHitsScratch);
    if (hits.length > 0) {
      hitWall = true;
      const safeDist = Math.max(0.32, hits[0].distance - TPS_WALL_CUSHION_M);
      _finalCam.copy(_pivot).addScaledVector(_rayDir, safeDist);
    } else {
      _finalCam.copy(_desiredCam);
    }
  } else {
    _finalCam.copy(_desiredCam);
  }
  // Never allow camera to dip beneath floor plane
  _finalCam.y = Math.max(input.playerY + 0.34, _finalCam.y);
  state.hitWall = hitWall;

  if (!state.initialized) {
    state.smoothedCamPos.copy(_finalCam);
    state.initialized = true;
  } else {
    // Fast pullback on wall hit to prevent clipping; silky tracking in open space
    const followRate = hitWall ? 34 : 22;
    state.smoothedCamPos.lerp(_finalCam, 1 - Math.exp(-followRate * safeDt));
  }

  const shakeAmp = input.shakeAmp ?? 0;
  camera.position.copy(state.smoothedCamPos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = aimYaw + (shakeAmp > 0 ? (Math.random() - 0.5) * shakeAmp * 0.45 : 0);
  camera.rotation.x = aimPitch + (shakeAmp > 0 ? (Math.random() - 0.5) * shakeAmp * 0.45 : 0);
  camera.rotation.z = state.currentRoll;
  camera.updateMatrixWorld();

  // Anti-Helmet-Clip Hard Guard: measure final camera distance to character head
  const headY = input.playerY + Math.max(0.95, STANDARD_CHARACTER_HEIGHT - 0.13 - state.slideBlend * 0.65);
  _headPos.set(input.playerX, headY, input.playerZ);
  const camToHead = camera.position.distanceTo(_headPos);
  state.camToHeadDist = camToHead;

  if (input.isSniperScoped || camToHead < TPS_HIDE_HARD_DIST_M) {
    state.avatarOpacity = 0;
    state.avatarVisible = false;
  } else if (camToHead < TPS_FADE_START_DIST_M) {
    state.avatarOpacity = Math.max(
      0,
      Math.min(1, (camToHead - TPS_HIDE_HARD_DIST_M) / (TPS_FADE_START_DIST_M - TPS_HIDE_HARD_DIST_M))
    );
    state.avatarVisible = state.avatarOpacity > 0.05;
  } else {
    state.avatarOpacity = 1;
    state.avatarVisible = true;
  }

  // Exact Center-Crosshair (0, 0) -> World Aim Target Point (ignoring playerAvatar!)
  _camRaycaster.set(camera.position, _forward);
  _camRaycaster.far = 140;
  const targets = input.aimRaycastTargets ?? input.staticWallMeshes;
  if (targets.length > 0) {
    _aimHitsScratch.length = 0;
    const aimHits = _camRaycaster.intersectObjects(targets, false, _aimHitsScratch);
    // Pick first hit that is strictly in front of the player plane (> currentDist + 0.35m)
    let picked: THREE.Intersection | null = null;
    const minAimDist = Math.max(1.2, state.currentDist + 0.25);
    for (let i = 0; i < aimHits.length; i++) {
      if (aimHits[i].distance >= minAimDist) {
        picked = aimHits[i];
        break;
      }
    }
    if (picked) {
      state.aimWorldPoint.copy(picked.point);
    } else {
      state.aimWorldPoint.copy(camera.position).addScaledVector(_forward, 65);
    }
  } else {
    state.aimWorldPoint.copy(camera.position).addScaledVector(_forward, 65);
  }
}

/**
 * Projects a world-space point into camera Normalized Device Coordinates (`[-1..+1]`).
 * Used by both startup self-check diagnostics and unit tests to mathematically verify
 * left-third head placement and feet-above-HUD clearance.
 */
export function projectWorldPointToNdc(
  worldPoint: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  out = new THREE.Vector3()
): THREE.Vector3 {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return out.copy(worldPoint).project(camera);
}

/**
 * Computes framing telemetry for a character standing at `(playerX, playerY, playerZ)`
 * with standardized height `1.75m`.
 */
export function measureCharacterScreenFraming(
  playerX: number,
  playerY: number,
  playerZ: number,
  camera: THREE.PerspectiveCamera
): {
  headNdcX: number;
  headNdcY: number;
  feetNdcX: number;
  feetNdcY: number;
  inLeftThird: boolean;
  feetAboveHud: boolean;
} {
  const headNdc = projectWorldPointToNdc(
    _ndcScratch.set(playerX, playerY + STANDARD_CHARACTER_HEIGHT - 0.13, playerZ),
    camera,
    new THREE.Vector3()
  );
  const feetNdc = projectWorldPointToNdc(
    _ndcScratch.set(playerX, playerY, playerZ),
    camera,
    new THREE.Vector3()
  );
  return {
    headNdcX: headNdc.x,
    headNdcY: headNdc.y,
    feetNdcX: feetNdc.x,
    feetNdcY: feetNdc.y,
    inLeftThird: headNdc.x >= -0.45 && headNdc.x <= -0.18,
    feetAboveHud: feetNdc.y > -0.68,
  };
}
