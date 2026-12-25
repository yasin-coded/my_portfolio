import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import {
  resolveProjectSlides,
  getNextSlideIndex,
  shouldRunSlideshowAutoplay,
  resolveSwipeSlideDelta,
  SLIDESHOW_INTERVAL_MS,
} from '../../utils/projectSlides';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryImage';

const INTERACTION_COOLDOWN_MS = 2_500;

export function ProjectScreenshotSlideshow({
  project,
  className = '',
  imageClassName = 'object-cover',
}) {
  const slides = resolveProjectSlides(project);
  const slideCount = slides.length;
  const slideshow = slideCount > 1;

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [visible, setVisible] = useState(true);
  const rootRef = useRef(null);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const interactionTimer = useRef(null);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const go = useCallback(
    (delta) => {
      setIndex((current) => getNextSlideIndex(current, slideCount, delta));
    },
    [slideCount],
  );

  const markInteracting = useCallback(() => {
    setInteracting(true);
    if (interactionTimer.current) {
      window.clearTimeout(interactionTimer.current);
    }
    interactionTimer.current = window.setTimeout(() => {
      setInteracting(false);
      interactionTimer.current = null;
    }, INTERACTION_COOLDOWN_MS);
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [project?.id, project?.slug, slideCount]);

  useEffect(
    () => () => {
      if (interactionTimer.current) {
        window.clearTimeout(interactionTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const activeAutoplay = shouldRunSlideshowAutoplay({
      slideCount,
      visible,
      hovered,
      interacting,
      reducedMotion,
    });
    if (!activeAutoplay) return undefined;
    const timer = window.setInterval(() => go(1), SLIDESHOW_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slideCount, visible, hovered, interacting, reducedMotion, go]);

  useEffect(() => {
    const onKey = (event) => {
      if (!slideshow || !rootRef.current?.contains(document.activeElement)) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(-1);
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        go(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideshow, go]);

  if (slideCount === 0) {
    return null;
  }

  const onTouchStart = (event) => {
    const touch = event.touches[0];
    touchStartX.current = touch?.clientX ?? null;
    touchStartY.current = touch?.clientY ?? null;
    markInteracting();
  };

  const onTouchEnd = (event) => {
    markInteracting();
    if (!slideshow || touchStartX.current == null || touchStartY.current == null) return;
    const touch = event.changedTouches[0];
    const endX = touch?.clientX;
    const endY = touch?.clientY;
    if (endX == null || endY == null) return;

    const startX = touchStartX.current;
    const startY = touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    const horizontal = Math.abs(endX - startX);
    const vertical = Math.abs(endY - startY);
    if (horizontal < vertical) return;

    const swipe = resolveSwipeSlideDelta(startX, endX);
    if (swipe === 0) return;
    go(swipe);
  };

  const trackTransform = `translateX(-${index * (100 / slideCount)}%)`;

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative aspect-video w-full overflow-hidden bg-surface-2 border-b border-border/60 group/slides touch-pan-y',
        className,
      )}
      tabIndex={slideshow ? 0 : -1}
      aria-roledescription={slideshow ? 'carousel' : undefined}
      aria-label={slideshow ? `${project.title} screenshots` : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className={cn(
          'flex h-full w-full',
          !reducedMotion && 'transition-transform duration-500 ease-out',
        )}
        style={{
          width: `${slideCount * 100}%`,
          transform: trackTransform,
        }}
      >
        {slides.map((slide, slideIndex) => (
          <img
            key={slide.id ?? slide.src}
            src={optimizeCloudinaryUrl(slide.src, { width: 1280 })}
            alt={slide.alt}
            loading={slideIndex === 0 ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            className={cn('h-full shrink-0 object-cover', imageClassName)}
            style={{ width: `${100 / slideCount}%` }}
          />
        ))}
      </div>

      {slideshow ? (
        <>
          <button
            type="button"
            className={cn(
              'absolute left-2 top-1/2 z-[2] hidden -translate-y-1/2 rounded-md border border-border/70 bg-bg/80 p-1.5 text-text shadow-sm lg:flex',
              'opacity-0 transition-opacity group-hover/slides:opacity-100 group-focus-within/slides:opacity-100 focus:opacity-100',
            )}
            aria-label="Previous screenshot"
            onClick={() => go(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(
              'absolute right-2 top-1/2 z-[2] hidden -translate-y-1/2 rounded-md border border-border/70 bg-bg/80 p-1.5 text-text shadow-sm lg:flex',
              'opacity-0 transition-opacity group-hover/slides:opacity-100 group-focus-within/slides:opacity-100 focus:opacity-100',
            )}
            aria-label="Next screenshot"
            onClick={() => go(1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          <p
            className="absolute bottom-2 right-2 z-[2] rounded bg-bg/75 px-2 py-0.5 font-mono text-[10px] text-text-muted"
            aria-live="polite"
          >
            {index + 1} / {slideCount}
          </p>
        </>
      ) : null}
    </div>
  );
}

export default ProjectScreenshotSlideshow;