import React from 'react';
import type { MapId } from '../game/rules';

interface MapThumbnailV4Props {
  mapId: MapId;
  className?: string;
}

/**
 * Ultra-lightweight (< 1KB inline SVG) tactical map preview thumbnail for UI 4 lists.
 * Zero network fetches, zero decode jank, crisp on all DPRs.
 */
export const MapThumbnailV4: React.FC<MapThumbnailV4Props> = React.memo(({ mapId, className }) => {
  const cls = className ? `uiv4-map-thumb ${className}` : 'uiv4-map-thumb';
  if (mapId === 'warehouse') {
    return (
      <svg className={cls} viewBox="0 0 64 40" width="52" height="32" aria-hidden="true">
        <rect width="64" height="40" rx="4" fill="#181d26" />
        <rect x="4" y="4" width="56" height="32" rx="2" fill="none" stroke="#334155" strokeWidth="1.2" />
        <rect x="11" y="9" width="12" height="8" rx="1" fill="#475569" />
        <rect x="41" y="9" width="12" height="8" rx="1" fill="#475569" />
        <rect x="26" y="15" width="12" height="10" rx="1" fill="#f59e0b" fillOpacity="0.65" />
        <rect x="11" y="23" width="12" height="8" rx="1" fill="#475569" />
        <rect x="41" y="23" width="12" height="8" rx="1" fill="#475569" />
        <circle cx="8" cy="20" r="2.2" fill="#3b82f6" />
        <circle cx="56" cy="20" r="2.2" fill="#ef4444" />
      </svg>
    );
  }
  if (mapId === 'docks') {
    return (
      <svg className={cls} viewBox="0 0 64 40" width="52" height="32" aria-hidden="true">
        <rect width="64" height="40" rx="4" fill="#121b26" />
        <rect x="0" y="30" width="64" height="10" fill="#0f2942" />
        <rect x="8" y="8" width="18" height="6" rx="1" fill="#0ea5e9" fillOpacity="0.65" />
        <rect x="38" y="8" width="18" height="6" rx="1" fill="#ef4444" fillOpacity="0.6" />
        <rect x="20" y="18" width="24" height="6" rx="1" fill="#64748b" />
        <circle cx="8" cy="22" r="2.2" fill="#3b82f6" />
        <circle cx="56" cy="22" r="2.2" fill="#ef4444" />
      </svg>
    );
  }
  if (mapId === 'outpost') {
    return (
      <svg className={cls} viewBox="0 0 64 40" width="52" height="32" aria-hidden="true">
        <rect width="64" height="40" rx="4" fill="#211915" />
        <path d="M0 28 Q18 22 34 26 T64 23 L64 40 L0 40 Z" fill="#3b281d" />
        <rect x="10" y="12" width="10" height="14" rx="1" fill="#9a6b43" />
        <rect x="44" y="12" width="10" height="14" rx="1" fill="#9a6b43" />
        <rect x="27" y="15" width="10" height="10" rx="1" fill="#d97706" fillOpacity="0.7" />
        <circle cx="7" cy="20" r="2.2" fill="#3b82f6" />
        <circle cx="57" cy="20" r="2.2" fill="#ef4444" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 64 40" width="52" height="32" aria-hidden="true">
      <rect width="64" height="40" rx="4" fill="#181622" />
      <line x1="32" y1="4" x2="32" y2="36" stroke="#475569" strokeWidth="1" strokeDasharray="3 2" />
      <rect x="16" y="11" width="6" height="18" rx="1" fill="#64748b" />
      <rect x="42" y="11" width="6" height="18" rx="1" fill="#64748b" />
      <circle cx="9" cy="20" r="2.6" fill="#3b82f6" />
      <circle cx="55" cy="20" r="2.6" fill="#ef4444" />
    </svg>
  );
});
