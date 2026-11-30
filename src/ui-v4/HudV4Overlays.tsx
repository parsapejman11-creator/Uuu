import React, { useEffect, useMemo, useState } from 'react';
import type { OnlineGameMode, RoundPhase, TeamId } from '../game/rules';
import {
  resolveHudV3Countdown,
  resolveHudV3Reconnect,
  resolveHudV3RoundBar,
  resolveHudV3Spectator,
  type HudV3ReconnectPlayer,
} from '../ui-v3/hudV3Helpers';
import { IconRotateV4 } from './icons';

export interface RoundBarV4Props {
  playMode: 'campaign' | 'training';
  mode: OnlineGameMode | null;
  alphaScore?: number;
  bravoScore?: number;
  currentRound?: number;
  targetWinRounds?: number;
  roundPhase?: RoundPhase;
  roundTimeRemainingSec?: number;
  roundCountdownSec: number;
  matchWinnerTeam?: TeamId | null;
}

export const RoundBarV4: React.FC<RoundBarV4Props> = React.memo((props) => {
  const view = useMemo(
    () =>
      resolveHudV3RoundBar({
        playMode: props.playMode,
        mode: props.mode,
        alphaScore: props.alphaScore,
        bravoScore: props.bravoScore,
        currentRound: props.currentRound,
        targetWinRounds: props.targetWinRounds,
        roundPhase: props.roundPhase,
        roundTimeRemainingSec: props.roundTimeRemainingSec,
        roundCountdownSec: props.roundCountdownSec,
        matchWinnerTeam: props.matchWinnerTeam,
      }),
    [
      props.playMode,
      props.mode,
      props.alphaScore,
      props.bravoScore,
      props.currentRound,
      props.targetWinRounds,
      props.roundPhase,
      props.roundTimeRemainingSec,
      props.roundCountdownSec,
      props.matchWinnerTeam,
    ]
  );

  if (!view.visible) return null;

  return (
    <div
      id="hud-cod-round-bar"
      data-testid="hud-cod-round-bar"
      className="uiv4-hud-round-bar"
      dir="rtl"
    >
      <div className="uiv4-hud-team is-alpha">
        <span className="uiv4-hud-team-label">آلفا</span>
        <strong className="uiv4-hud-team-score" data-testid="hud-alpha-score" dir="ltr">
          {view.alphaScore}
        </strong>
      </div>
      <div className="uiv4-hud-round-center">
        <span className="uiv4-hud-round-num" data-testid="hud-round-number">
          {view.roundTextFa}
        </span>
        <span className="uiv4-sep" aria-hidden="true">
          ·
        </span>
        <span
          className={`uiv4-hud-clock tone-${view.clockTone}`}
          data-testid="hud-round-timer"
          dir="ltr"
        >
          {view.clockTextFa}
        </span>
      </div>
      <div className="uiv4-hud-team is-bravo">
        <strong className="uiv4-hud-team-score" data-testid="hud-bravo-score" dir="ltr">
          {view.bravoScore}
        </strong>
        <span className="uiv4-hud-team-label">براوو</span>
      </div>
    </div>
  );
});

export const RoundCountdownV4: React.FC<{
  roundCountdownSec: number;
  mode: OnlineGameMode | null;
  currentRound?: number;
}> = React.memo(({ roundCountdownSec, mode, currentRound }) => {
  const view = useMemo(
    () => resolveHudV3Countdown({ roundCountdownSec, mode, currentRound }),
    [roundCountdownSec, mode, currentRound]
  );
  const [pulseFrame, setPulseFrame] = useState(false);

  useEffect(() => {
    if (!view.visible) {
      setPulseFrame(false);
      return;
    }
    setPulseFrame(true);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPulseFrame(false);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [view.visible, roundCountdownSec]);

  if (!view.visible) return null;
  return (
    <div
      className="uiv4-hud-countdown"
      data-testid="round-countdown-overlay"
      role="status"
      aria-live="assertive"
      dir="rtl"
    >
      <div
        className={`uiv4-hud-countdown-digit${pulseFrame ? ' is-pulse' : ''}`}
        data-testid="round-countdown-digit"
      >
        {view.digitFa}
      </div>
    </div>
  );
});

export const SpawnProtectionV4: React.FC<{ visible: boolean }> = React.memo(({ visible }) => {
  if (!visible) return null;
  return (
    <div className="uiv4-hud-banner" data-testid="spawn-protection-badge" dir="rtl">
      محافظت اسپاون
    </div>
  );
});

export const SpectatorBannerV4: React.FC<{
  active: boolean;
  targetName: string;
  targetTeam: TeamId;
  aliveCount: number;
  onNextTarget: () => void;
}> = React.memo(({ active, targetName, targetTeam, aliveCount, onNextTarget }) => {
  const view = useMemo(
    () => resolveHudV3Spectator({ active, targetName, targetTeam, aliveCount }),
    [active, targetName, targetTeam, aliveCount]
  );
  if (!view.visible) return null;
  return (
    <div className="uiv4-hud-spectator" data-testid="spectator-banner" dir="rtl">
      <span>تماشا:</span>
      <strong data-testid="spectator-target-name" style={{ color: view.targetColor }}>
        {view.targetName}
      </strong>
      {view.canCycleTarget && (
        <button
          type="button"
          className="uiv4-hud-inline-btn"
          data-testid="btn-spectator-next"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onNextTarget();
          }}
        >
          نفر بعدی
        </button>
      )}
    </div>
  );
});

export const ReconnectBannerV4: React.FC<{
  localActive: boolean;
  localRemainingSec: number;
  players?: HudV3ReconnectPlayer[] | null;
  nowMs: number;
}> = React.memo(({ localActive, localRemainingSec, players, nowMs }) => {
  const view = useMemo(
    () => resolveHudV3Reconnect({ localActive, localRemainingSec, players, nowMs }),
    [localActive, localRemainingSec, players, nowMs]
  );
  if (!view.visible) return null;
  return (
    <div className="uiv4-hud-reconnect" data-testid="hud-reconnecting-banner" dir="rtl">
      {view.messageFa}
    </div>
  );
});

export const VoiceSpeakersV4: React.FC<{
  speakingNames: string[];
  autoplayBlocked: boolean;
  onUnlockAudio: () => void;
}> = React.memo(({ speakingNames, autoplayBlocked, onUnlockAudio }) => {
  if (speakingNames.length === 0 && !autoplayBlocked) return null;
  return (
    <div className="uiv4-hud-voice" data-testid="hud-voice-speakers" dir="rtl">
      {speakingNames.map((name, idx) => (
        <span key={`${name}-${idx}`} className="uiv4-hud-voice-chip">
          {name}
        </span>
      ))}
      {autoplayBlocked && (
        <button
          type="button"
          className="uiv4-hud-inline-btn"
          data-testid="hud-voice-unlock-btn"
          onClick={(e) => {
            e.stopPropagation();
            onUnlockAudio();
          }}
        >
          باز کردن صدا
        </button>
      )}
    </div>
  );
});

export const RotatePromptV4: React.FC = React.memo(() => {
  const [isTabHidden, setIsTabHidden] = React.useState<boolean>(
    () => typeof document !== 'undefined' && document.hidden
  );

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return (
    <div
      className={`uiv4-rotate-prompt${isTabHidden ? ' is-tab-hidden' : ''}`}
      data-testid="uiv4-rotate-prompt"
      role="alert"
      aria-live="polite"
      dir="rtl"
    >
      <div className="uiv4-rotate-card">
        <div className="uiv4-rotate-stage" aria-hidden="true">
          <IconRotateV4 size={72} />
        </div>
        <div className="uiv4-rotate-title">گوشی را افقی کنید</div>
        <div className="uiv4-rotate-sub">برای دید بهتر و کنترل دقیق‌تر در بازی</div>
      </div>
    </div>
  );
});
