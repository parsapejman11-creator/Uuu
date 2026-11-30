import React from 'react';
import type { CosmeticCategory } from '../game/cosmetics';
import {
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_KATANA_CHRISTMAS_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
} from '../game/cosmetics';
import { resolvePrizeIconKind } from '../game/luckyDrawUi';

export interface PrizeCategoryIconProps {
  itemId: string;
  category: CosmeticCategory;
  colorHex: string;
  accentHex?: string;
  size?: number;
}

/**
 * Crisp, hardware-friendly inline SVG icons for every Lucky Draw prize type
 * (Weapons, Tracers, Muzzle Flashes, Name Frames, Emblems, Kill Icons, Crosshairs).
 */
export const PrizeCategoryIcon: React.FC<PrizeCategoryIconProps> = React.memo(
  ({ itemId, category, colorHex, accentHex, size = 24 }) => {
    const kind = resolvePrizeIconKind(category);
    const isXmasAk = itemId === LEGENDARY_AK47_CHRISTMAS_ID;
    const isXmasSniper = itemId === LEGENDARY_SNIPER_CHRISTMAS_ID;
    const isXmasKatana = itemId === LEGENDARY_KATANA_CHRISTMAS_ID;
    const primary = isXmasAk
      ? '#fbbf24'
      : isXmasSniper || isXmasKatana
        ? '#38bdf8'
        : colorHex;
    const secondary = isXmasAk
      ? '#f43f5e'
      : isXmasSniper
        ? '#e0f2fe'
        : isXmasKatana
          ? '#fbbf24'
          : accentHex || '#ffffff';

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="chub-prize-svg"
        aria-hidden="true"
      >
        {kind === 'ak47' && (
          <>
            {/* Tactical Assault Rifle / AK-47 silhouette */}
            <path
              d="M2.2 12.8L5.4 10.6H14.6L16.2 9.4H21.8V11.2H16.6L15.4 12.4H12.8L14.2 16.5L12 17.2L10.3 12.7H7.6L6.8 15.6H4.9L5.6 13.1L2.2 14.3V12.8Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Holo / Rail Sight & Candy-Cane Accent */}
            <rect x="9.2" y="8.4" width="3.6" height="1.5" rx="0.5" fill={secondary} />
            {isXmasAk && (
              <>
                <path d="M16.8 9.9H21.2" stroke="#7dd3fc" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="19.8" cy="7.2" r="1.1" fill="#fde047" />
              </>
            )}
          </>
        )}

        {kind === 'sniper' && (
          <>
            {/* Precision Sniper Rifle + Scope */}
            <path
              d="M1.8 13.5L5.2 11.4H14.5L15.2 10.7H22.2V11.9H15.5L14.3 13.1H9.8L9.2 15.4H7.4L7.9 13.3L4.4 15.1L1.8 14.6V13.5Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            {isXmasSniper ? (
              <>
                {/* Open chip holo frame + protruding crystal ice shards */}
                <path d="M9.4 9.6V7.6H12.8V9.6" stroke="#7dd3fc" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17.2 10.5L18.4 7.7L19.4 10.5" fill="#bae6fd" />
                <circle cx="11.1" cy="8.7" r="0.95" fill="#e0f2fe" />
              </>
            ) : (
              <rect x="8.4" y="8.2" width="5.6" height="1.8" rx="0.8" fill={secondary} />
            )}
          </>
        )}

        {kind === 'lmg' && (
          <>
            {/* Heavy M249 Box-Mag Silhouette */}
            <path
              d="M2.2 13L5.4 10.5H15.5L16.5 9.6H21.8V11.3H16.2L15.1 12.8H13.4V16.6H8.6V12.8H6.5L3.1 14.6L2.2 13Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <rect x="9.5" y="13.2" width="3" height="2.6" rx="0.4" fill={secondary} />
          </>
        )}

        {kind === 'shotgun' && (
          <>
            {/* Tactical SPAS-12 Pump Shotgun */}
            <path
              d="M2.2 13.2L5.5 10.8H19.6V12.2H14.2L13.4 13.4H8.6L6.6 15.3H4.4L5.6 13.2H2.2Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <rect x="11.2" y="12.5" width="5.4" height="1.5" rx="0.5" fill={secondary} />
          </>
        )}

        {kind === 'katana' && (
          <>
            {/* Curved Katana Blade + Tsuba Guard */}
            <path
              d="M4.5 19.5L8.2 15.8M7.4 13.8L10.2 16.6M8.8 15.2C13 11.4 16.8 7.5 20.3 3.6C18.5 7.4 14.8 11.8 10.4 16"
              stroke={primary}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M7.2 13.6L10.4 16.8" stroke={secondary} strokeWidth="2.1" strokeLinecap="round" />
            {isXmasKatana && (
              <>
                <circle cx="8.8" cy="15.2" r="1.4" fill="#f43f5e" stroke="#fbbf24" strokeWidth="0.7" />
                <circle cx="4.3" cy="19.8" r="1.2" fill="#fbbf24" />
              </>
            )}
          </>
        )}

        {kind === 'rpg' && (
          <>
            {/* RPG-7V Launcher + Warhead */}
            <path
              d="M2.4 13.2H15.8L19.2 10.8L22 12L19.2 13.6L15.8 13.2M6.4 13.4V16.2M10.8 13.4V15.6"
              stroke={primary}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M18.6 11.1L21.9 12L18.6 13.1Z" fill={secondary} />
          </>
        )}

        {kind === 'tracer' && (
          <>
            {/* Glowing Meteor / Bullet Streak Trail */}
            <path
              d="M3.2 18.6L14.8 7.4"
              stroke={primary}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.95"
            />
            <path
              d="M4.2 13.4L10.6 7.4M10.4 19.2L16.6 13.2"
              stroke={secondary}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M14.2 6.8L20.5 3.8L17.4 10L14.2 6.8Z"
              fill={secondary}
              stroke={primary}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {kind === 'flash' && (
          <>
            {/* Explosive Muzzle Flash Starburst */}
            <path
              d="M12 2.2L14.2 8.7L20.8 7.2L15.8 11.8L21.2 15.6L14.4 15.1L12.6 21.6L10.2 15.2L3.5 16.8L8.4 12.1L3 8.2L9.8 8.8L12 2.2Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="2.6" fill="#ffffff" opacity="0.92" />
          </>
        )}

        {kind === 'frame' && (
          <>
            {/* Tactical Corner-Bracket Nameplate Frame */}
            <path
              d="M3.5 8.5V4.5H7.8M16.2 4.5H20.5V8.5M20.5 15.5V19.5H16.2M7.8 19.5H3.5V15.5"
              stroke={primary}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="6.5"
              y="9.2"
              width="11"
              height="5.6"
              rx="1.5"
              fill={primary}
              fillOpacity="0.22"
              stroke={secondary}
              strokeWidth="1.1"
            />
            <path d="M9 12H15" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
          </>
        )}

        {kind === 'badge' && (
          <>
            {/* Royal Crown / Tactical Prestige Medal */}
            <path
              d="M3.8 16.8L5.2 7.8L9.6 11.4L12 5.6L14.4 11.4L18.8 7.8L20.2 16.8H3.8Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <rect x="4.4" y="18.2" width="15.2" height="2" rx="1" fill={primary} />
            <circle cx="12" cy="4.4" r="1.2" fill={secondary} />
          </>
        )}

        {kind === 'kill_icon' && (
          <>
            {/* Tactical Crossed Blades / Kill Emblem */}
            <path
              d="M5 19L18.5 5.5M19 19L5.5 5.5"
              stroke={primary}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M12 3.8L14.5 9.5L20.2 12L14.5 14.5L12 20.2L9.5 14.5L3.8 12L9.5 9.5L12 3.8Z"
              fill={primary}
              fillOpacity="0.28"
              stroke={secondary}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {kind === 'crosshair' && (
          <>
            {/* Precision Tactical Reticle */}
            <circle cx="12" cy="12" r="5.5" stroke={primary} strokeWidth="1.7" />
            <path
              d="M12 3V6.8M12 17.2V21M3 12H6.8M17.2 12H21"
              stroke={primary}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="1.6" fill={secondary} />
          </>
        )}
      </svg>
    );
  }
);
