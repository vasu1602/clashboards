import React, { useEffect, useMemo, useState } from 'react';
import { HERO_BACKDROP_URLS } from '../data/cocIcons.js';

const ROTATE_INTERVAL_MS = 6500;

/**
 * Auto-rotating crossfade Clash of Clans backdrop slideshow used across hero banners.
 */
export default function HeroBackdropSlideshow() {
  const [slide, setSlide] = useState({ index: 0, prevIndex: null });
  const [failedUrls, setFailedUrls] = useState(() => new Set());

  const validUrls = useMemo(
    () => HERO_BACKDROP_URLS.filter((u) => !failedUrls.has(u)),
    [failedUrls]
  );

  const safeCount = validUrls.length;
  const activeIndex = safeCount > 0 ? slide.index % safeCount : 0;
  const currentUrl = validUrls[activeIndex] || '';
  const prevUrl =
    slide.prevIndex != null && safeCount > 1
      ? validUrls[slide.prevIndex % safeCount] || ''
      : '';

  useEffect(() => {
    if (safeCount <= 1) return;
    const nextUrl = validUrls[(activeIndex + 1) % safeCount];
    if (nextUrl) {
      const preload = new Image();
      preload.src = nextUrl;
    }

    const timer = setTimeout(() => {
      setSlide((curr) => ({
        index: (curr.index + 1) % safeCount,
        prevIndex: curr.index % safeCount,
      }));
    }, ROTATE_INTERVAL_MS);

    return () => clearTimeout(timer);
  }, [activeIndex, safeCount, validUrls]);

  function handleImageError(url) {
    if (!url) return;
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }

  return (
    <>
      {prevUrl && prevUrl !== currentUrl && (
        <img
          key={`prev-${prevUrl}`}
          src={prevUrl}
          alt=""
          aria-hidden="true"
          className="hero-scenery-bg hero-scenery-prev"
          onError={() => handleImageError(prevUrl)}
        />
      )}
      {currentUrl && (
        <img
          key={`curr-${currentUrl}`}
          src={currentUrl}
          alt=""
          aria-hidden="true"
          className="hero-scenery-bg hero-scenery-active"
          onError={() => handleImageError(currentUrl)}
        />
      )}
      <div className="hero-scenery-scrim" aria-hidden="true" />
    </>
  );
}
