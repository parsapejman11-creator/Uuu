import React from 'react';

interface FrostbiteSniperScopeProps {
  /** Simplified mode for Reduced Motion or Low/Potato graphics quality */
  simplified?: boolean;
  /** Compact inline preview mode inside Spin / Collection modal */
  previewMode?: boolean;
  /** Optional close handler when rendered in interactive preview mode */
  onClosePreview?: () => void;
}

/**
 * Dedicated Open Chip-Style Holographic Scope Overlay for "AWM: Frostbite Sovereign"
 * - 100% cosmetic overlay (zero extra camera / zero render target / zero gameplay advantage).
 * - Identical FOV, zoom, sensitivity, and breathing sway as default AWM.
 * - Ultra-open holographic reticle: keeps 100% peripheral target vision unobstructed
 *   (NO dark opaque circular cutout blocking the edges of the screen), framed only by sleek
 *   glowing icy-blue holographic brackets, crystal calibration ticks, and a crisp pinpoint dot.
 */
export const FrostbiteSniperScope: React.FC<FrostbiteSniperScopeProps> = ({
  simplified = false,
  previewMode = false,
  onClosePreview,
}) => {
  return (
    <div
      id={previewMode ? undefined : 'frostbite-sniper-scope-overlay'}
      className={`frostbite-scope-root${simplified ? ' is-simplified' : ''}${previewMode ? ' is-preview' : ''}`}
      data-testid={previewMode ? 'frostbite-scope-preview-overlay' : 'frostbite-sniper-scope-overlay'}
      aria-hidden={!previewMode}
    >
      {previewMode && onClosePreview && (
        <button
          type="button"
          className="frostbite-scope-preview-close"
          data-testid="btn-close-frostbite-scope-preview"
          onClick={onClosePreview}
        >
          ✕ بستن دوربین باز
        </button>
      )}

      {/* Subtle panoramic cold-glass corner tint — leaves peripheral target field crystal clear */}
      {!simplified && <div className="frostbite-scope-entry-glint" />}
      <div className="frostbite-scope-edge-frost" />

      {/* Panoramic Open Chip Holographic Bracket & Icy Reticle SVG */}
      <svg className="frostbite-scope-svg" viewBox="0 0 640 380" fill="none">
        <defs>
          <linearGradient id="fbHoloIceGrad" x1="120" y1="40" x2="520" y2="340" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="fbRailSilver" x1="160" y1="310" x2="480" y2="310" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(148, 163, 184, 0.25)" />
            <stop offset="25%" stopColor="rgba(226, 232, 240, 0.72)" />
            <stop offset="50%" stopColor="rgba(248, 250, 252, 0.9)" />
            <stop offset="75%" stopColor="rgba(226, 232, 240, 0.72)" />
            <stop offset="100%" stopColor="rgba(148, 163, 184, 0.25)" />
          </linearGradient>
          <radialGradient id="fbOpenLensTint" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.03" />
            <stop offset="75%" stopColor="#38bdf8" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Faint crystal holographic field shimmer (completely transparent, zero dark occlusion) */}
        <rect x="130" y="42" width="380" height="296" rx="28" fill="url(#fbOpenLensTint)" />

        {/* Low-profile titanium chip base sill at bottom edge of optic */}
        <path
          d="M 192 342 L 216 328 H 424 L 448 342"
          stroke="url(#fbRailSilver)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.72"
        />
        <line x1="252" y1="333" x2="388" y2="333" stroke="#38bdf8" strokeWidth="1.3" opacity="0.65" />

        {/* Four panoramic open corner chip brackets (no enclosed dark bezel blocking side sightlines!) */}
        <g className="frostbite-scope-brackets">
          {/* Top-Left crystalline bracket */}
          <path d="M 136 112 V 62 L 160 44 H 222" stroke="rgba(4, 14, 28, 0.58)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 136 112 V 62 L 160 44 H 222" stroke="url(#fbHoloIceGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Top-Right crystalline bracket */}
          <path d="M 504 112 V 62 L 480 44 H 418" stroke="rgba(4, 14, 28, 0.58)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 504 112 V 62 L 480 44 H 418" stroke="url(#fbHoloIceGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Bottom-Left crystalline bracket */}
          <path d="M 136 268 V 316 L 160 334 H 212" stroke="rgba(4, 14, 28, 0.58)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 136 268 V 316 L 160 334 H 212" stroke="url(#fbHoloIceGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Bottom-Right crystalline bracket */}
          <path d="M 504 268 V 316 L 480 334 H 428" stroke="rgba(4, 14, 28, 0.58)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 504 268 V 316 L 480 334 H 428" stroke="url(#fbHoloIceGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Side micro ice-crystal alignment wings */}
          <path d="M 122 174 L 132 190 L 122 206" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.82" />
          <path d="M 518 174 L 508 190 L 518 206" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.82" />
        </g>

        {/* Subtle open top micro-crown chevron (leaves center sky completely wide open) */}
        <path d="M 304 42 L 320 50 L 336 42" stroke="#bae6fd" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.82" />

        {/* Delicate glowing icy-blue crosshairs with dark contrast halo for snow maps */}
        <g>
          <line x1="204" y1="190" x2="302" y2="190" stroke="rgba(4, 14, 28, 0.55)" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="338" y1="190" x2="436" y2="190" stroke="rgba(4, 14, 28, 0.55)" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="320" y1="88" x2="320" y2="172" stroke="rgba(4, 14, 28, 0.55)" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="320" y1="208" x2="320" y2="292" stroke="rgba(4, 14, 28, 0.55)" strokeWidth="2.6" strokeLinecap="round" />

          <line x1="204" y1="190" x2="302" y2="190" stroke="rgba(186, 230, 253, 0.9)" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="338" y1="190" x2="436" y2="190" stroke="rgba(186, 230, 253, 0.9)" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="320" y1="88" x2="320" y2="172" stroke="rgba(186, 230, 253, 0.9)" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="320" y1="208" x2="320" y2="292" stroke="rgba(186, 230, 253, 0.9)" strokeWidth="1.1" strokeLinecap="round" />
        </g>

        {/* Crisp frost mil-dot ticks */}
        {[-82, -56, -32, 32, 56, 82].map((offset) => (
          <g key={offset}>
            <line
              x1={320 + offset}
              y1="186.5"
              x2={320 + offset}
              y2="193.5"
              stroke="#38bdf8"
              strokeWidth="1.3"
            />
            <line
              x1="316.5"
              y1={190 + offset * 0.85}
              x2="323.5"
              y2={190 + offset * 0.85}
              stroke="#7dd3fc"
              strokeWidth="1.3"
            />
          </g>
        ))}

        {/* Central open holographic snowflake diamond reticle + razor-sharp icy center dot */}
        <g className="frostbite-scope-center-pulse">
          <path
            d="M 320 174 L 336 190 L 320 206 L 304 190 Z"
            stroke="rgba(4, 14, 28, 0.65)"
            strokeWidth="2.8"
          />
          <path
            d="M 320 174 L 336 190 L 320 206 L 304 190 Z"
            stroke="url(#fbHoloIceGrad)"
            strokeWidth="1.25"
            strokeDasharray="6 4"
          />
          <circle cx="320" cy="190" r="3.4" fill="rgba(4, 14, 28, 0.72)" />
          <circle cx="320" cy="190" r="2.2" fill="#38bdf8" />
          <circle cx="320" cy="190" r="1.05" fill="#ffffff" />
        </g>

        {/* Subtle FROSTBITE OPTIC watermark along bottom sill */}
        <text
          x="320"
          y="347"
          textAnchor="middle"
          fill="rgba(186, 230, 253, 0.72)"
          fontSize="8.5"
          fontFamily="monospace"
          fontWeight="700"
          letterSpacing="1.6"
        >
          FROSTBITE OPEN OPTIC
        </text>
      </svg>
    </div>
  );
};
