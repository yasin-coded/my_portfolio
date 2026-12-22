import { Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import ErrorBoundary from '../ui/ErrorBoundary';
import Skeleton from '../ui/Skeleton';

export const HOME_DEFER_SECTION_IDS = ['about', 'projects', 'blog', 'contact'];

/** Prefetch band below the viewport (only after the user has scrolled). */
const PREFETCH_BELOW_PX = 320;

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function hashTargetsSection(hash, sectionId) {
  const id = (hash || '').replace(/^#/, '');
  return id !== '' && id !== 'home' && id === sectionId;
}

const PROJECTS_URL_KEYS = ['projects_page', 'projects_search', 'projects_category'];
const BLOG_URL_KEYS = ['blog_page', 'blog_search', 'blog_category'];

function urlRequestsSection(sectionId, hash, searchParams) {
  if (hashTargetsSection(hash, sectionId)) return true;
  if (sectionId === 'projects') {
    return PROJECTS_URL_KEYS.some((key) => {
      const value = searchParams.get(key);
      return value != null && value !== '';
    });
  }
  if (sectionId === 'blog') {
    return BLOG_URL_KEYS.some((key) => {
      const value = searchParams.get(key);
      return value != null && value !== '';
    });
  }
  return false;
}

function useDeferUntilNearViewport(sectionId, prefetchBelowPx) {
  const { hash } = useLocation();
  const [searchParams] = useSearchParams();
  const hostRef = useRef(null);
  const activatedRef = useRef(false);
  const forcedRef = useRef(false);
  const [active, setActive] = useState(() => {
    if (prefersReducedMotion()) return true;
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return urlRequestsSection(sectionId, window.location.hash, params);
  });

  const activate = () => {
    if (activatedRef.current) return;
    activatedRef.current = true;
    setActive(true);
  };

  useEffect(() => {
    if (active) {
      activatedRef.current = true;
    }
  }, [active]);

  useEffect(() => {
    if (urlRequestsSection(sectionId, hash, searchParams)) {
      forcedRef.current = true;
      activate();
    }
  }, [hash, searchParams, sectionId]);

  useEffect(() => {
    if (prefersReducedMotion() || forcedRef.current || activatedRef.current) {
      if (prefersReducedMotion()) activate();
      return undefined;
    }

    const node = hostRef.current;
    if (!node) return undefined;

    let userHasScrolled = window.scrollY > 8;

    const isNearViewport = () => {
      const rect = node.getBoundingClientRect();
      return rect.top <= window.innerHeight + prefetchBelowPx;
    };

    const maybeActivate = () => {
      if (activatedRef.current) return;
      if (!userHasScrolled && !forcedRef.current) return;
      if (isNearViewport()) {
        activate();
      }
    };

    const onScroll = () => {
      userHasScrolled = true;
      maybeActivate();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', maybeActivate);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          maybeActivate();
        }
      },
      { root: null, rootMargin: '0px', threshold: 0 },
    );
    observer.observe(node);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', maybeActivate);
      observer.disconnect();
    };
  }, [prefetchBelowPx]);

  return { hostRef, active };
}

export function BelowFoldSectionPlaceholder({ minHeight = 320 }) {
  return (
    <div
      className="py-20 border-t border-border/40 space-y-4 w-full"
      style={{ minHeight }}
      aria-hidden
    >
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full max-w-2xl" />
    </div>
  );
}

/**
 * Defers lazy section JS + data fetching until the slot is near the viewport
 * (or the URL hash / reduced-motion requires it). One Suspense boundary per section.
 */
export function DeferredHomeSection({
  sectionId,
  children,
  fallback,
  minHeight = 320,
  prefetchBelowPx = PREFETCH_BELOW_PX,
}) {
  const { hostRef, active } = useDeferUntilNearViewport(sectionId, prefetchBelowPx);
  const placeholder = fallback ?? <BelowFoldSectionPlaceholder minHeight={minHeight} />;

  return (
    <div ref={hostRef} className="w-full min-w-0">
      {active ? (
        <ErrorBoundary>
          <Suspense fallback={placeholder}>{children}</Suspense>
        </ErrorBoundary>
      ) : (
        <div id={sectionId} className="scroll-mt-20">
          {placeholder}
        </div>
      )}
    </div>
  );
}