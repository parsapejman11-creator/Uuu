import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export const IconPlayV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10.2 8.8l5.3 3.2-5.3 3.2V8.8z" />
  </svg>
);

export const IconGlobeV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 12h17" />
    <path d="M12 3a13 13 0 0 1 0 18" />
    <path d="M12 3a13 13 0 0 0 0 18" />
  </svg>
);

/** Online squad: two users with a crisp connection signal arc (plus twin Santa hats in Christmas theme) */
export const IconOnlineSquadV4: React.FC<IconProps & { christmas?: boolean }> = ({
  size = 18,
  className,
  christmas = false,
}) => (
  <svg {...baseProps(size, className)} overflow={christmas ? 'visible' : undefined}>
    <circle cx="8.5" cy="9" r="2.75" />
    <path d="M3.5 18.5v-1a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v1" />
    <circle cx="16.5" cy="10" r="2.25" />
    <path d="M15.8 14.2h1.2a3.5 3.5 0 0 1 3.5 3.5v.8" />
    {!christmas && (
      <>
        <path d="M14.5 5.2a4.6 4.6 0 0 1 4.8 1.5" />
        <path d="M15.5 7.4a2.4 2.4 0 0 1 2.4.8" />
      </>
    )}
    {christmas && (
      <g data-testid="uiv4-xmas-online-hats" stroke="none">
        {/* Santa hat on left figure (head center 8.5, 9; r=2.75) */}
        <path d="M5.5 6.9 C6.3 2.8 9.6 2.1 11.6 4.5 L11.4 6.9 Z" fill="#ef4444" />
        <path d="M5.5 6.9 C6.3 2.8 8.8 2.5 9.9 4.0 C8.4 4.1 7.4 5.2 7.1 6.9 Z" fill="#fca5a5" opacity="0.38" />
        <rect x="4.9" y="6.0" width="7.1" height="1.9" rx="0.95" fill="#ffffff" />
        <circle cx="12.0" cy="4.4" r="1.3" fill="#ffffff" />

        {/* Santa hat on right figure (head center 16.5, 10; r=2.25) */}
        <path d="M14.0 8.1 C14.7 4.7 17.5 4.0 19.4 6.1 L19.2 8.1 Z" fill="#ef4444" />
        <path d="M14.0 8.1 C14.7 4.7 16.9 4.5 17.8 5.7 C16.6 5.8 15.7 6.7 15.5 8.1 Z" fill="#fca5a5" opacity="0.35" />
        <rect x="13.5" y="7.4" width="6.2" height="1.65" rx="0.82" fill="#ffffff" />
        <circle cx="19.7" cy="6.0" r="1.15" fill="#ffffff" />
      </g>
    )}
  </svg>
);

/** Training: dual-layer GPU-composited SVGs (target board + dart) for zero-repaint 60fps mobile animation */
export const IconTargetV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <span
    className={`uiv4-target-stage${className ? ` ${className}` : ''}`}
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <svg {...baseProps(size, 'uiv4-target-board')}>
      <circle cx="10.5" cy="13.5" r="7.5" />
      <circle cx="10.5" cy="13.5" r="4" />
      <circle cx="10.5" cy="13.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
    <svg {...baseProps(size, 'uiv4-target-dart')} overflow="visible">
      <path d="M10.5 13.5L19.5 4.5" />
      <path d="M10.5 13.5l2.7-.5-.5-2.7" />
      <path d="M16.4 4.5h3.1v3.1" />
      <path d="M18 3l3 0 0 3" strokeWidth="1.5" />
    </svg>
  </span>
);

/** Spin: clear segmented prize wheel with center hub and top pointer */
export const IconSpinWheelV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 2.2v2.1" />
    <circle cx="12" cy="13" r="8" />
    <circle cx="12" cy="13" r="2.2" />
    <path d="M12 5v5.8M12 15.2V21M4 13h5.8M14.2 13H20" />
    <path d="M6.4 7.4l4 4M13.6 14.6l4 4" />
  </svg>
);

export const IconSparkV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />
  </svg>
);

/** Skins icon — intentionally preserved untouched */
export const IconSkinV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3a9 9 0 1 0 0 18h1a2.5 2.5 0 0 0 0-5h-1.2a2 2 0 0 1-1.8-2.9A2 2 0 0 1 11.8 12H16a5 5 0 0 0-4-9z" />
  </svg>
);

/** Bottom Settings gear icon — distinct from top-bar sliders */
export const IconGearV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

/** OG Event icon — sleek rewind / classic history clock */
export const IconOgV4: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6l-2 2" />
    <path d="M4 4.5V8h3.5" />
    <path d="M12 7.5v4.5l3 1.8" />
  </svg>
);

/** Help / Guide icon — delicate circle with question mark */
export const IconHelpV4: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.8c0 1.5-2.4 2-2.4 3.5" />
    <circle cx="12" cy="17.1" r="0.85" fill="currentColor" stroke="none" />
  </svg>
);

export const IconChevronLeftV4: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
);

export const IconSlidersV4: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 7h16M4 17h16" />
    <circle cx="9" cy="7" r="2.2" fill="#0c0e12" />
    <circle cx="15" cy="17" r="2.2" fill="#0c0e12" />
  </svg>
);

export const IconCloseV4: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

export const IconCheckV4: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5 13l4 4L19 7" />
  </svg>
);

export const IconFullscreenV4: React.FC<IconProps & { active?: boolean }> = ({
  size = 16,
  className,
  active,
}) => (
  <svg {...baseProps(size, className)}>
    {active ? (
      <path d="M9 4v4a1 1 0 0 1-1 1H4m16 0h-4a1 1 0 0 1-1-1V4m0 16v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" />
    ) : (
      <path d="M9 4H5a1 1 0 0 0-1 1v4m16 0V5a1 1 0 0 0-1-1h-4m0 16h4a1 1 0 0 0 1-1v-4M4 15v4a1 1 0 0 0 1 1h4" />
    )}
  </svg>
);

export const IconRotateV4: React.FC<IconProps> = ({ size = 72, className }) => (
  <span
    className={`uiv4-rotate-icon-stage${className ? ` ${className}` : ''}`}
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    {/* Subtle curved rotation arrow guiding counter-clockwise -90deg landscape turn */}
    <svg
      className="uiv4-rotate-arrow"
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M33.4 6.1A30 30 0 0 0 7.5 26.7"
        stroke="#2dd4bf"
        strokeWidth="2.1"
      />
      <path
        d="M6.0 21.2L7.5 26.7L12.2 23.6"
        stroke="#5eead4"
        strokeWidth="2.1"
      />
    </svg>

    {/* Rotating phone body with GPU-only opacity teal overlay for horizontal glow */}
    <span className="uiv4-rotate-phone-wrap">
      <svg
        className="uiv4-rotate-phone-base"
        width={size}
        height={size}
        viewBox="0 0 72 72"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Outer sleek white phone chassis */}
        <rect
          x="24"
          y="14"
          width="24"
          height="44"
          rx="5"
          fill="#101822"
          stroke="#f8fafc"
          strokeWidth="2"
        />
        {/* Inner screen perimeter with subtle tactical teal tint */}
        <rect
          x="27"
          y="18.5"
          width="18"
          height="33.5"
          rx="2.2"
          fill="#0b121a"
          stroke="rgba(45, 212, 191, 0.45)"
          strokeWidth="1.15"
        />
        {/* Dynamic speaker pill */}
        <path d="M32.5 16.2h7" stroke="#2dd4bf" strokeWidth="1.6" />
        {/* Tactical viewfinder corner brackets inside screen */}
        <path
          d="M30 24v-2h2M42 24v-2h-2M30 46.5v2h2M42 46.5v2h-2"
          stroke="rgba(94, 234, 212, 0.6)"
          strokeWidth="1.25"
        />
        {/* Minimal center horizon line */}
        <path d="M32.5 35.2h7" stroke="rgba(248, 250, 252, 0.45)" strokeWidth="1.25" />
        {/* Bottom gesture bar */}
        <path d="M32 54.5h8" stroke="rgba(248, 250, 252, 0.75)" strokeWidth="1.6" />
      </svg>

      {/* GPU-only opacity layer: illuminates cleanly to tactical Teal once horizontal */}
      <svg
        className="uiv4-rotate-phone-teal"
        width={size}
        height={size}
        viewBox="0 0 72 72"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect
          x="24"
          y="14"
          width="24"
          height="44"
          rx="5"
          fill="rgba(13, 148, 136, 0.14)"
          stroke="#2dd4bf"
          strokeWidth="2.1"
        />
        <rect
          x="27"
          y="18.5"
          width="18"
          height="33.5"
          rx="2.2"
          stroke="#5eead4"
          strokeWidth="1.3"
        />
        <path
          d="M30 24v-2h2M42 24v-2h-2M30 46.5v2h2M42 46.5v2h-2"
          stroke="#5eead4"
          strokeWidth="1.4"
        />
        <path d="M32.5 35.2h7M36 31.7v7" stroke="#5eead4" strokeWidth="1.4" />
        <path d="M32 54.5h8" stroke="#5eead4" strokeWidth="1.6" />
      </svg>
    </span>
  </span>
);

/** Sidebar 1: Player Profile & Stats */
export const IconStatsV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="9.5" cy="8.5" r="3.2" />
    <path d="M3.5 19v-1a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v1" />
    <path d="M18.5 19v-7M21.5 19v-4" />
  </svg>
);

/** Sidebar 2: Redeem Gift Code (turns into festive red-and-gold wrapped present in Christmas theme) */
export const IconGiftV4: React.FC<IconProps & { christmas?: boolean }> = ({
  size = 18,
  className,
  christmas = false,
}) => {
  if (christmas) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        data-testid="uiv4-xmas-gift-icon"
        aria-hidden="true"
      >
        {/* Crimson gift box body & lid */}
        <path
          d="M5.2 13v6.4a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6V13Z"
          fill="#dc2626"
          stroke="#fca5a5"
          strokeWidth="1.15"
        />
        <rect
          x="3.4"
          y="8.8"
          width="17.2"
          height="4.2"
          rx="1.15"
          fill="#ef4444"
          stroke="#fecaca"
          strokeWidth="1.15"
        />
        {/* Golden/white vertical & horizontal ribbons */}
        <rect x="10.75" y="8.8" width="2.5" height="12.2" fill="#fbbf24" />
        <rect x="11.45" y="8.8" width="0.9" height="12.2" fill="#fef3c7" opacity="0.7" />
        <rect x="5.2" y="15.3" width="13.6" height="1.8" fill="#fbbf24" opacity="0.92" />
        {/* Festive ribbon bow */}
        <path
          d="M12 8.8H8.6a2.35 2.35 0 1 1 0-4.7C10.7 4.1 12 8.8 12 8.8z"
          fill="#fef08a"
          stroke="#f59e0b"
          strokeWidth="1.25"
        />
        <path
          d="M12 8.8h3.4a2.35 2.35 0 1 0 0-4.7C13.3 4.1 12 8.8 12 8.8z"
          fill="#fef08a"
          stroke="#f59e0b"
          strokeWidth="1.25"
        />
        <circle cx="12" cy="8.5" r="1.15" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3.5" y="9" width="17" height="4" rx="1" />
      <path d="M5.5 13v6.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V13" />
      <path d="M12 9v12" />
      <path d="M12 9H8.8a2.3 2.3 0 1 1 0-4.6C10.8 4.4 12 9 12 9z" />
      <path d="M12 9h3.2a2.3 2.3 0 1 0 0-4.6C13.2 4.4 12 9 12 9z" />
    </svg>
  );
};

/** Sidebar 3: Patch Notes / News */
export const IconNewsV4: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 3.5h8.5L19 8v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6 3.5z" />
    <path d="M14 3.5V8.5h5" />
    <path d="M8.5 12.5h7M8.5 16h5" />
  </svg>
);

/** Sidebar 4: Multi-layer GPU-composited Speaker (body + pulsing waves + smooth red mute cross) */
export const IconSoundV4: React.FC<IconProps & { muted?: boolean }> = ({
  size = 18,
  className,
  muted = false,
}) => (
  <span
    className={`uiv4-sound-stage${muted ? ' is-muted' : ' is-unmuted'}${className ? ` ${className}` : ''}`}
    style={{ width: size, height: size }}
    data-sound-state={muted ? 'muted' : 'unmuted'}
    aria-hidden="true"
  >
    <span className="uiv4-sound-layer uiv4-sound-body">
      <svg {...baseProps(size)}>
        <path d="M11 5.5L6.5 9.2H3.5v5.6h3l4.5 3.7V5.5z" />
      </svg>
    </span>
    <span className="uiv4-sound-layer uiv4-sound-waves">
      <span className="uiv4-sound-layer uiv4-sound-wave-1">
        <svg {...baseProps(size)}>
          <path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6" />
        </svg>
      </span>
      <span className="uiv4-sound-layer uiv4-sound-wave-2">
        <svg {...baseProps(size)}>
          <path d="M18 6.8a7.4 7.4 0 0 1 0 10.4" />
        </svg>
      </span>
    </span>
    <span className="uiv4-sound-layer uiv4-sound-mute-x">
      <svg {...baseProps(size)}>
        <path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" />
      </svg>
    </span>
  </span>
);

/** Dynamic Bot Difficulty icon: Easy = Shield, Medium = Tactical Helmet/Bot, Hard = Skull */
export const IconBotDifficultyV4: React.FC<IconProps & { difficulty: string }> = ({
  difficulty,
  size = 14,
  className,
}) => {
  if (difficulty === 'weak') {
    return (
      <svg {...baseProps(size, className)} data-diff-icon="weak">
        <path d="M12 3.2L5.5 5.8v5.1c0 4.4 2.8 7.8 6.5 9.6 3.7-1.8 6.5-5.2 6.5-9.6V5.8L12 3.2z" />
        <path d="M9.4 11.8l1.8 1.8 3.6-3.7" />
      </svg>
    );
  }
  if (difficulty === 'strong') {
    return (
      <svg {...baseProps(size, className)} data-diff-icon="strong">
        <path d="M6.5 14.5A6.5 6.5 0 1 1 17.5 14.5v2a1.5 1.5 0 0 1-1.5 1.5h-.8v2a1 1 0 0 1-1 1h-4.4a1 1 0 0 1-1-1v-2H8a1.5 1.5 0 0 1-1.5-1.5v-2z" />
        <circle cx="9.4" cy="11.2" r="1.25" fill="currentColor" stroke="none" />
        <circle cx="14.6" cy="11.2" r="1.25" fill="currentColor" stroke="none" />
        <path d="M10.4 18.2v2.4M13.6 18.2v2.4" />
      </svg>
    );
  }
  return (
    <svg {...baseProps(size, className)} data-diff-icon="medium">
      <path d="M5 13.2a7 7 0 0 1 14 0v2.3a2 2 0 0 1-2 2h-1.6l-1.4 2.5h-4l-1.4-2.5H7a2 2 0 0 1-2-2v-2.3z" />
      <path d="M8 12.2h8" />
      <path d="M12 4.2v2.4" />
    </svg>
  );
};

/** Dynamic Offline Game Mode icon: TDM = Crossed Swords, FFA = Crown, Sniper = Crosshair Scope */
export const IconOfflineModeV4: React.FC<IconProps & { mode: string }> = ({
  mode,
  size = 14,
  className,
}) => {
  if (mode === 'sniper') {
    return (
      <svg {...baseProps(size, className)} data-mode-icon="sniper">
        <circle cx="12" cy="12" r="7.5" />
        <path d="M12 2.5v4.2M12 17.3v4.2M2.5 12h4.2M17.3 12h4.2" />
        <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (mode === 'ffa') {
    return (
      <svg {...baseProps(size, className)} data-mode-icon="ffa">
        <path d="M3.5 17.5L5.2 7.8l4.2 3.8L12 5.5l2.6 6.1 4.2-3.8 1.7 9.7H3.5z" />
        <path d="M4.5 20h15" />
      </svg>
    );
  }
  return (
    <svg {...baseProps(size, className)} data-mode-icon="tdm">
      <path d="M19.5 4.5l-11 11" />
      <path d="M15.8 4.5h3.7v3.7" />
      <path d="M4.5 4.5l11 11" />
      <path d="M8.2 4.5H4.5v3.7" />
      <path d="M6.2 14.3l3.5 3.5M4.5 19.5l2.6-2.6" />
      <path d="M17.8 14.3l-3.5 3.5M19.5 19.5l-2.6-2.6" />
    </svg>
  );
};

/** Hidden Christmas Preview: Crisp miniature Santa Hat SVG */
export const IconXmasSantaHatV4: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg
    width={size}
    height={Math.round(size * 0.82)}
    viewBox="0 0 28 23"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Red curved Santa cap */}
    <path
      d="M4.2 16.5C5.2 9.4 10.6 4.4 17.8 4.8C21.2 5.0 23.4 7.0 24.4 9.5C21.8 8.7 19.4 9.6 17.8 11.4C19.2 12.6 20.1 14.4 20.4 16.5H4.2Z"
      fill="#dc2626"
      stroke="#991b1b"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Subtle cap highlight */}
    <path
      d="M7.6 14.2C8.7 9.8 12.0 7.0 16.5 6.8"
      stroke="#fca5a5"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.7"
    />
    {/* Fluffy white fur trim */}
    <rect x="2.2" y="15.2" width="19.8" height="4.8" rx="2.4" fill="#f8fafc" stroke="#bae6fd" strokeWidth="0.9" />
    {/* Soft white pom-pom */}
    <circle cx="24.5" cy="10.2" r="2.7" fill="#ffffff" stroke="#bae6fd" strokeWidth="0.85" />
  </svg>
);

/** Hidden Christmas Preview: Delicate evergreen Holly & Red Berries sprig */
export const IconXmasHollyV4: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg
    width={size}
    height={Math.round(size * 0.68)}
    viewBox="0 0 32 22"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Left holly leaf */}
    <path
      d="M15.5 11.5C12.2 8.2 7.5 6.8 3.2 8.6C4.9 10.6 4.5 12.5 2.4 14.2C6.4 15.8 11.5 15.0 15.5 11.5Z"
      fill="#15803d"
      stroke="#4ade80"
      strokeWidth="0.75"
      strokeLinejoin="round"
    />
    {/* Right holly leaf */}
    <path
      d="M16.5 11.5C19.8 8.2 24.5 6.8 28.8 8.6C27.1 10.6 27.5 12.5 29.6 14.2C25.6 15.8 20.5 15.0 16.5 11.5Z"
      fill="#166534"
      stroke="#4ade80"
      strokeWidth="0.75"
      strokeLinejoin="round"
    />
    {/* Leaf center veins */}
    <path d="M14.2 11.4L6.2 11.6M17.8 11.4L25.8 11.6" stroke="#86efac" strokeWidth="0.7" strokeLinecap="round" opacity="0.75" />
    {/* Three festive red berries */}
    <circle cx="16" cy="9.2" r="2.2" fill="#ef4444" stroke="#991b1b" strokeWidth="0.6" />
    <circle cx="13.8" cy="12.5" r="2.1" fill="#dc2626" stroke="#991b1b" strokeWidth="0.6" />
    <circle cx="18.2" cy="12.5" r="2.1" fill="#dc2626" stroke="#991b1b" strokeWidth="0.6" />
    {/* Crisp berry specular dots */}
    <circle cx="15.4" cy="8.5" r="0.6" fill="#fef2f2" />
    <circle cx="13.3" cy="11.9" r="0.55" fill="#fef2f2" />
    <circle cx="17.7" cy="11.9" r="0.55" fill="#fef2f2" />
  </svg>
);

/** Hidden Christmas Preview: Crisp vector Snow Cap drape for buttons & panel corners */
export const IconXmasSnowCapV4: React.FC<{ variant: 'button' | 'corner'; className?: string }> = ({
  variant,
  className,
}) => {
  if (variant === 'corner') {
    return (
      <svg
        viewBox="0 0 96 22"
        preserveAspectRatio="none"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M2 5C12 1 25 2 35 6C44 9 54 4 65 7C75 10 85 6 94 11C88 15 79 13 71 17C64 20 56 13 48 16C39 19 31 12 22 16C14 19 6 14 2 11V5Z"
          fill="#bae6fd"
          opacity="0.55"
        />
        <path
          d="M2 4C12 0.5 26 1 36 4.8C45 8 54 3.2 66 6C76 8.5 85 5 94 9.5C87 12.6 79 10.6 71 14C64 16.5 56 10.5 48 13C39 15.8 31 9.8 22 13C14 15.8 6 11.4 2 8.5V4Z"
          fill="#f8fafc"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 360 18"
      preserveAspectRatio="none"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Soft ice-blue frost underside */}
      <path
        d="M6 6C24 2 44 2.5 64 5.5C88 9 106 3 132 5C158 7 178 2 204 4.5C232 7 254 2.5 282 5.5C308 8.2 332 3 354 6.5C348 12.5 336 10.5 325 14C312 17.5 300 10.5 285 13C268 15.8 256 10 238 14C222 17.2 206 10.5 188 12.8C170 15.2 154 9.8 136 13.8C118 17.2 102 10.2 84 12.8C64 15.8 48 9.8 30 13.6C18 16 10 12 6 9.5V6Z"
        fill="#bae6fd"
        opacity="0.62"
      />
      {/* Crisp white drifted snow cap */}
      <path
        d="M6 4.5C24 1 44 1.5 64 4.2C88 7.5 106 1.8 132 3.8C158 5.8 178 1 204 3.4C232 5.8 254 1.4 282 4.2C308 6.8 332 1.8 354 5.2C348 10 336 8.5 325 11.5C312 14.5 300 8.5 285 10.8C268 13 256 8 238 11.6C222 14.5 206 8.5 188 10.5C170 12.6 154 7.8 136 11.4C118 14.5 102 8.2 84 10.6C64 13 48 7.8 30 11.2C18 13.2 10 9.6 6 7.4V4.5Z"
        fill="#ffffff"
      />
    </svg>
  );
};



