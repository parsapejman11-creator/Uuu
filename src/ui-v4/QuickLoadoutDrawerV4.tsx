import React, { useMemo } from 'react';
import type { WeaponId } from '../game/rules';
import {
  getUiV4QuickLoadoutSlotMeta,
  getUiV4QuickLoadoutSlotWeapons,
  type UiV4LoadoutSlotIndex,
} from './uiV4Store';
import { IconCheckV4, IconCloseV4 } from './icons';

export interface QuickLoadoutDrawerV4Props {
  slotIndex: UiV4LoadoutSlotIndex;
  isOpen: boolean;
  loadout: readonly WeaponId[];
  renderWeaponIconSvg: (id: WeaponId) => React.ReactNode;
  onSelectWeapon: (slotIndex: UiV4LoadoutSlotIndex, weaponId: WeaponId) => void;
  onClose: () => void;
}

/**
 * GPU-accelerated Quick Loadout Drawer anchored above the 3 bottom-right weapon chips.
 * Shows ONLY the dedicated category weapons for the selected slot (0, 1, or 2),
 * animates strictly via `transform` and `opacity`, and staggers rows in 35ms steps.
 */
export const QuickLoadoutDrawerV4: React.FC<QuickLoadoutDrawerV4Props> = React.memo(
  ({ slotIndex, isOpen, loadout, renderWeaponIconSvg, onSelectWeapon, onClose }) => {
    const slotMeta = useMemo(() => getUiV4QuickLoadoutSlotMeta(slotIndex), [slotIndex]);
    const slotWeapons = useMemo(
      () => getUiV4QuickLoadoutSlotWeapons(slotIndex, loadout),
      [slotIndex, loadout]
    );
    const equippedInSlot = loadout[slotIndex];
    const staggerClass = isOpen ? ' uiv4-stagger-item' : '';

    return (
      <div
        className={`uiv4-quick-loadout-drawer${isOpen ? ' is-open' : ''}`}
        data-testid="uiv4-quick-loadout-drawer"
        data-open={isOpen ? '1' : '0'}
        data-slot={slotIndex}
        role="region"
        aria-label={`انتخاب سریع سلاح ${slotMeta.badgeFa}: ${slotMeta.titleFa}`}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="uiv4-quick-loadout-head">
          <div className="uiv4-quick-loadout-title-wrap">
            <span className="uiv4-quick-slot-pill">{slotMeta.badgeFa}</span>
            <div className="uiv4-quick-loadout-heading">
              <span className="uiv4-quick-loadout-title">{slotMeta.titleFa}</span>
              <span className="uiv4-quick-loadout-sub">{slotMeta.subtitleFa}</span>
            </div>
          </div>

          <button
            type="button"
            className="uiv4-quick-loadout-close"
            data-testid="uiv4-quick-loadout-close"
            aria-label="بستن انتخاب سریع سلاح"
            onClick={onClose}
          >
            <IconCloseV4 size={14} />
            <span>بستن</span>
          </button>
        </div>

        <div
          key={`slot-${slotIndex}`}
          className="uiv4-quick-loadout-list"
          data-testid="uiv4-quick-loadout-list"
          role="listbox"
          aria-label={`فهرست سلاح‌های ${slotMeta.titleFa}`}
        >
          {slotWeapons.map((weapon, rowIdx) => {
            const isEquippedHere = equippedInSlot === weapon.id;
            const otherSlotIdx = !isEquippedHere ? loadout.indexOf(weapon.id) : -1;
            return (
              <button
                key={weapon.id}
                type="button"
                role="option"
                aria-selected={isEquippedHere}
                data-testid={`uiv4-quick-weapon-${weapon.id}`}
                style={{ '--uiv4-stagger-i': rowIdx } as React.CSSProperties}
                className={`uiv4-quick-weapon-row${staggerClass}${isEquippedHere ? ' is-selected' : ''}`}
                onClick={() => onSelectWeapon(slotIndex, weapon.id)}
              >
                <div className="uiv4-quick-weapon-leading">
                  <span className="uiv4-quick-weapon-icon" aria-hidden="true">
                    {renderWeaponIconSvg(weapon.id)}
                  </span>
                  <div className="uiv4-quick-weapon-text">
                    <span className="uiv4-quick-weapon-name">
                      <bdi dir="ltr">{weapon.nameEn}</bdi>
                    </span>
                    <span className="uiv4-quick-weapon-cat">{weapon.categoryFa}</span>
                  </div>
                </div>

                <div className="uiv4-quick-weapon-trailing">
                  <span className="uiv4-quick-weapon-dmg">
                    <bdi dir="ltr">{weapon.damageLabel}</bdi>
                  </span>
                  {isEquippedHere ? (
                    <span className="uiv4-quick-weapon-check" aria-hidden="true">
                      <IconCheckV4 size={15} />
                    </span>
                  ) : otherSlotIdx !== -1 ? (
                    <span className="uiv4-quick-weapon-other">
                      اسلات <bdi dir="ltr">{otherSlotIdx + 1}</bdi>
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);
