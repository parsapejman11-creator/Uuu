import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SHOWCASE_CYCLE_INTERVAL_MS,
  getWeaponSliderMeta,
  resolveSlideTransitionDirection,
  resolveSwipeDelta,
  stepSlideIndex,
} from '../game/luckyDrawUi';
import {
  ensureWeaponSixAngleSnapshots,
  getCachedWeaponSlides,
  getInstantWeaponPosterDataUrl,
} from '../game/weaponSlideSnapshots';

export interface WeaponImageSliderProps {
  featuredItemId: string;
  accentHex: string;
  isSnowy?: boolean;
  reducedMotion?: boolean;
  disabled?: boolean;
}

interface SlideTransitionState {
  activeIdx: number;
  prevIdx: number | null;
  dir: -1 | 1;
}

export const WeaponImageSlider: React.FC<WeaponImageSliderProps> = React.memo(({
  featuredItemId,
  accentHex,
  isSnowy = false,
  reducedMotion = false,
  disabled = false,
}) => {
  const slidesMeta = useMemo(() => getWeaponSliderMeta(featuredItemId), [featuredItemId]);
  const [transition, setTransition] = useState<SlideTransitionState>({
    activeIdx: 0,
    prevIdx: null,
    dir: 1,
  });
  const [slidesUrls, setSlidesUrls] = useState<readonly string[]>(() => {
    const cached = getCachedWeaponSlides(featuredItemId);
    if (cached && cached.length === slidesMeta.length) return cached;
    return slidesMeta.map((m) => getInstantWeaponPosterDataUrl(featuredItemId, m.id));
  });

  const pointerStartXRef = useRef<number | null>(null);
  const [interactionTick, setInteractionTick] = useState(0);

  // Reset slide index and load cached or progressively-captured images when weapon changes
  useEffect(() => {
    let cancelled = false;
    setTransition({ activeIdx: 0, prevIdx: null, dir: 1 });
    const cached = getCachedWeaponSlides(featuredItemId);
    if (cached && cached.length === slidesMeta.length) {
      setSlidesUrls(cached);
      return;
    }

    setSlidesUrls(slidesMeta.map((m) => getInstantWeaponPosterDataUrl(featuredItemId, m.id)));

    const rafId = window.requestAnimationFrame(() => {
      ensureWeaponSixAngleSnapshots(featuredItemId, (partialUrls) => {
        if (!cancelled && partialUrls.length === slidesMeta.length) {
          setSlidesUrls(partialUrls);
        }
      }).then((urls) => {
        if (!cancelled && urls.length === slidesMeta.length) {
          setSlidesUrls(urls);
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [featuredItemId, slidesMeta]);

  const navigateSlide = useCallback(
    (getNext: (cur: number) => number, explicitDelta?: number) => {
      setTransition((cur) => {
        const nextIdx = getNext(cur.activeIdx);
        if (nextIdx === cur.activeIdx) return cur;
        return {
          activeIdx: nextIdx,
          prevIdx: cur.activeIdx,
          dir: resolveSlideTransitionDirection(
            cur.activeIdx,
            nextIdx,
            slidesMeta.length,
            explicitDelta
          ),
        };
      });
    },
    [slidesMeta.length]
  );

  // Smooth 3-second Auto-Slide (paused under reducedMotion, disabled/overlay state)
  useEffect(() => {
    if (reducedMotion || disabled || slidesMeta.length <= 1) return;
    const timer = window.setInterval(() => {
      navigateSlide((prev) => stepSlideIndex(prev, 1, slidesMeta.length), 1);
    }, SHOWCASE_CYCLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, disabled, slidesMeta.length, interactionTick, navigateSlide]);

  const handleStep = (delta: number) => {
    navigateSlide((prev) => stepSlideIndex(prev, delta, slidesMeta.length), delta);
    setInteractionTick((t) => t + 1);
  };

  const handleSelectIdx = (idx: number) => {
    navigateSlide(() => idx);
    setInteractionTick((t) => t + 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null) return;
    const delta = resolveSwipeDelta(pointerStartXRef.current, e.clientX, 28);
    pointerStartXRef.current = null;
    if (delta !== 0) {
      handleStep(delta);
    }
  };

  const slideIdx = transition.activeIdx;
  const activeMeta = slidesMeta[slideIdx] ?? slidesMeta[0];
  const dirKey = transition.dir > 0 ? 'next' : 'prev';

  return (
    <div
      className={`chub-weapon-slider${isSnowy ? ' is-snowy' : ''}`}
      data-testid="chub-weapon-slider"
      data-slide-index={slideIdx}
      data-slide-dir={dirKey}
      data-weapon-id={featuredItemId}
      style={{ '--slider-accent': accentHex } as React.CSSProperties}
    >
      <div
        className="chub-slider-viewport"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStartXRef.current = null;
        }}
      >
        {slidesMeta.map((meta, idx) => {
          const isActive = idx === slideIdx;
          const isLeaving = transition.prevIdx !== null && idx === transition.prevIdx && !isActive;
          const src = slidesUrls[idx] || slidesUrls[0];
          const motionClass = isActive
            ? transition.prevIdx !== null
              ? ` is-enter-${dirKey}`
              : ''
            : isLeaving
              ? ` is-leave-${dirKey}`
              : '';
          return (
            <div
              key={meta.id}
              className={`chub-slider-slide${isActive ? ' is-active' : ''}${isLeaving ? ' is-leaving' : ''}${motionClass}`}
              aria-hidden={!isActive}
            >
              {src ? (
                <img
                  src={src}
                  alt={meta.titleFa}
                  className="chub-slider-img"
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
          );
        })}

        <div className="chub-slider-scrim" aria-hidden="true" />

        {/* Angle Header Chip */}
        <div className="chub-slider-angle-tag" key={`tag-${activeMeta.id}`}>
          <span className="chub-slider-index">{activeMeta.badgeFa}</span>
          <span>{activeMeta.titleFa}</span>
        </div>

        {/* Side Manual Nav Arrows */}
        <button
          type="button"
          className="chub-slider-arrow is-next"
          aria-label="نمای بعدی"
          data-testid="chub-slider-next"
          onClick={() => handleStep(1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="chub-slider-arrow is-prev"
          aria-label="نمای قبلی"
          data-testid="chub-slider-prev"
          onClick={() => handleStep(-1)}
        >
          ›
        </button>

        {/* Bottom Slide Dot Indicators */}
        <div className="chub-slider-dots" role="tablist" aria-label="انتخاب زاویه نمایش سلاح">
          {slidesMeta.map((meta, idx) => (
            <button
              key={meta.id}
              type="button"
              role="tab"
              aria-selected={idx === slideIdx}
              aria-label={meta.titleFa}
              data-testid={`chub-slider-dot-${idx}`}
              className={`chub-slider-dot${idx === slideIdx ? ' is-active' : ''}`}
              onClick={() => handleSelectIdx(idx)}
            />
          ))}
        </div>
      </div>

      <div className="chub-slider-subbar" title={activeMeta.subtitleFa}>
        <span className="chub-slider-subtext" key={`sub-${activeMeta.id}`}>
          {activeMeta.subtitleFa}
        </span>
      </div>
    </div>
  );
});

