/** Slideshow slides: cover first, then additional images by display_order. */

export const MAX_PROJECT_IMAGES_TOTAL = 5;
export const MAX_ADDITIONAL_PROJECT_IMAGES = 4;

export function resolveProjectSlides(project) {
  if (!project) return [];

  const slides = [];
  if (project.cover_image) {
    slides.push({
      id: 'cover',
      src: project.cover_image,
      alt: `${project.title} cover`,
    });
  }

  if (Array.isArray(project.screenshots) && project.screenshots.length > 0) {
    [...project.screenshots]
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .forEach((shot) => {
        if (!shot?.image) return;
        slides.push({
          id: shot.id,
          src: shot.image,
          alt: shot.alt || `${project.title} screenshot`,
        });
      });
  }

  return slides;
}

export function getNextSlideIndex(current, total, delta) {
  if (total <= 0) return 0;
  return (current + delta + total) % total;
}

export const SLIDESHOW_INTERVAL_MS = 20_000;

export function shouldRunSlideshowAutoplay({
  slideCount,
  visible,
  hovered,
  interacting,
  reducedMotion,
}) {
  return (
    slideCount > 1 &&
    visible &&
    !hovered &&
    !interacting &&
    !reducedMotion
  );
}

export function resolveSwipeSlideDelta(startX, endX, threshold = 40) {
  if (startX == null || endX == null) return 0;
  const delta = endX - startX;
  if (Math.abs(delta) < threshold) return 0;
  return delta < 0 ? 1 : -1;
}

export function projectImageTotalCount(hasCover, additionalCount) {
  return (hasCover ? 1 : 0) + additionalCount;
}

export function formatProjectImageTotal(hasCover, additionalCount) {
  const total = projectImageTotalCount(hasCover, additionalCount);
  return `${total}/${MAX_PROJECT_IMAGES_TOTAL}`;
}

export function validateDashboardProjectImageTotal({ hasCover, additionalCount }) {
  if (!hasCover) {
    return 'Cover image is required.';
  }
  if (additionalCount > MAX_ADDITIONAL_PROJECT_IMAGES) {
    return `At most ${MAX_ADDITIONAL_PROJECT_IMAGES} additional images allowed.`;
  }
  if (projectImageTotalCount(true, additionalCount) > MAX_PROJECT_IMAGES_TOTAL) {
    return `At most ${MAX_PROJECT_IMAGES_TOTAL} images total including cover.`;
  }
  return null;
}