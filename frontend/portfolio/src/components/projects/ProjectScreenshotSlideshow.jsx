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
  const [visible, setVisible] = useState(true);
  const rootRef = useRef(null);
  const touchStartX = useRef(null);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const go = useCallback(
    (delta) => {
      setIndex((current) => getNextSlideIndex(current, slideCount, delta));
    },
    [slideCount],
  );

  useEffect(() => {
    setIndex(0);
  }, [project?.id, project?.slug, slideCount]);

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
      reducedMotion,
    });
    if (!activeAutoplay) return undefined;
    const timer = window.setInterval(() => go(1), SLIDESHOW_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slideCount, visible, hovered, reducedMotion, go]);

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

  const active = slides[index];

  const onTouchStart = (event) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event) => {
    if (!slideshow || touchStartX.current == null) return;
    const endX = event.changedTouches[0]?.clientX;
    const swipe = resolveSwipeSlideDelta(touchStartX.current, endX);
    touchStartX.current = null;
    if (swipe === 0) return;
    go(swipe);
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative aspect-video w-full overflow-hidden bg-surface-2 border-b border-border/60 group/slides',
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
      {slides.map((slide, slideIndex) => (
        <img
          key={slide.id ?? slide.src}
          src={optimizeCloudinaryUrl(slide.src, { width: 1280 })}
          alt={slide.alt}
          loading={slideIndex === 0 ? 'eager' : 'lazy'}
          decoding="async"
          className={cn(
            'absolute inset-0 h-full w-full transition-opacity duration-500',
            imageClassName,
            slideIndex === index ? 'opacity-100 z-[1]' : 'opacity-0 z-0',
            reducedMotion && 'transition-none',
          )}
        />
      ))}

      {slideshow ? (
        <>
          <button
            type="button"
            className={cn(
              'absolute left-2 top-1/2 z-[2] -translate-y-1/2 rounded-md border border-border/70 bg-bg/80 p-1.5 text-text shadow-sm',
              'opacity-100 md:opacity-0 md:focus:opacity-100 md:group-hover/slides:opacity-100 transition-opacity',
            )}
            aria-label="Previous screenshot"
            onClick={() => go(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(
              'absolute right-2 top-1/2 z-[2] -translate-y-1/2 rounded-md border border-border/70 bg-bg/80 p-1.5 text-text shadow-sm',
              'opacity-100 md:opacity-0 md:focus:opacity-100 md:group-hover/slides:opacity-100 transition-opacity',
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