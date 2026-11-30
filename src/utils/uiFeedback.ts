/**
 * Tactile Web Audio API UI sound effects & optional haptic feedback.
 * Zero external audio files — synthesized with lightweight, short-lived oscillators.
 * Respects master soundEnabled, vibrationEnabled, reducedMotion, and UI feedback toggles.
 */

export type UiFeedbackKind = 'tap' | 'primary' | 'toggle' | 'back';

export interface UiSoundProfile {
  readonly oscType: OscillatorType;
  readonly startHz: number;
  readonly endHz: number;
  readonly durationSec: number;
  readonly peakGain: number;
  readonly secondaryChirp?: {
    readonly delaySec: number;
    readonly startHz: number;
    readonly endHz: number;
    readonly durationSec: number;
    readonly peakGain: number;
  };
}

export function getUiSoundProfile(kind: UiFeedbackKind): UiSoundProfile {
  if (kind === 'primary') {
    return {
      oscType: 'triangle',
      startHz: 210,
      endHz: 88,
      durationSec: 0.036,
      peakGain: 0.055,
      secondaryChirp: {
        delaySec: 0.014,
        startHz: 620,
        endHz: 940,
        durationSec: 0.038,
        peakGain: 0.042,
      },
    };
  }
  if (kind === 'toggle') {
    return {
      oscType: 'sine',
      startHz: 790,
      endHz: 510,
      durationSec: 0.018,
      peakGain: 0.026,
    };
  }
  if (kind === 'back') {
    return {
      oscType: 'sine',
      startHz: 460,
      endHz: 270,
      durationSec: 0.02,
      peakGain: 0.024,
    };
  }
  return {
    oscType: 'sine',
    startHz: 710,
    endHz: 410,
    durationSec: 0.016,
    peakGain: 0.026,
  };
}

let sharedUiAudioCtx: AudioContext | null = null;

function getUiAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    if (sharedUiAudioCtx) {
      return sharedUiAudioCtx;
    }
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedUiAudioCtx = new Ctor();
    return sharedUiAudioCtx;
  } catch {
    return null;
  }
}

function scheduleUiSound(ctx: AudioContext, kind: UiFeedbackKind): void {
  if (ctx.state !== 'running') return;
  try {
    const profile = getUiSoundProfile(kind);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile.oscType;
    osc.frequency.setValueAtTime(profile.startHz, now);
    osc.frequency.exponentialRampToValueAtTime(profile.endHz, now + profile.durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(profile.peakGain, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + profile.durationSec + 0.006);

    if (profile.secondaryChirp) {
      const ch = profile.secondaryChirp;
      const t0 = now + ch.delaySec;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(ch.startHz, t0);
      osc2.frequency.exponentialRampToValueAtTime(ch.endHz, t0 + ch.durationSec);

      gain2.gain.setValueAtTime(0.0001, t0);
      gain2.gain.linearRampToValueAtTime(ch.peakGain, t0 + 0.003);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + ch.durationSec);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(t0);
      osc2.stop(t0 + ch.durationSec + 0.006);
    }
  } catch {
    // Ignore AudioContext gesture or node scheduling restrictions
  }
}

export function playUiClickSound(kind: UiFeedbackKind = 'tap'): void {
  const ctx = getUiAudioContext();
  if (!ctx) return;
  if (ctx.state === 'running') {
    scheduleUiSound(ctx, kind);
    return;
  }
  if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => {
        scheduleUiSound(ctx, kind);
      })
      .catch(() => {
        // Ignore blocked autoplay resume outside user gesture
      });
  }
}

export function triggerUiHaptic(kind: UiFeedbackKind = 'tap'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const ms = kind === 'primary' ? 12 : kind === 'toggle' ? 9 : 6;
    navigator.vibrate(ms);
  } catch {
    // Ignore browser/device restrictions
  }
}

export interface UiFeedbackOptions {
  soundEnabled: boolean;
  uiClickSound: boolean;
  vibrationEnabled: boolean;
  uiHaptics: boolean;
  reducedMotion: boolean;
}

export function triggerUiFeedback(
  kind: UiFeedbackKind,
  opts: UiFeedbackOptions,
  playSoundFn: (k: UiFeedbackKind) => void = playUiClickSound,
  hapticFn: (k: UiFeedbackKind) => void = triggerUiHaptic
): void {
  if (opts.soundEnabled && opts.uiClickSound) {
    playSoundFn(kind);
  }
  if (!opts.reducedMotion && opts.vibrationEnabled && opts.uiHaptics) {
    hapticFn(kind);
  }
}
