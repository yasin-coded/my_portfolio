import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatProjectImageTotal,
  getNextSlideIndex,
  resolveProjectSlides,
  resolveSwipeSlideDelta,
  shouldRunSlideshowAutoplay,
  SLIDESHOW_INTERVAL_MS,
  validateDashboardProjectImageTotal,
} from './projectSlides.js';

test('resolveProjectSlides lists cover first then additional images', () => {
  const slides = resolveProjectSlides({
    title: 'Demo',
    cover_image: 'https://cdn.test/cover.png',
    screenshots: [
      { id: 2, image: 'https://cdn.test/b.png', display_order: 1 },
      { id: 1, image: 'https://cdn.test/a.png', display_order: 0 },
    ],
  });
  assert.equal(slides.length, 3);
  assert.equal(slides[0].id, 'cover');
  assert.equal(slides[0].src, 'https://cdn.test/cover.png');
  assert.equal(slides[1].src, 'https://cdn.test/a.png');
  assert.equal(slides[2].src, 'https://cdn.test/b.png');
});

test('resolveProjectSlides empty when legacy project has no cover', () => {
  assert.deepEqual(
    resolveProjectSlides({
      title: 'Legacy',
      cover_image: null,
      screenshots: [],
    }),
    [],
  );
});

test('resolveProjectSlides cover only is one slide', () => {
  const slides = resolveProjectSlides({
    title: 'Legacy',
    cover_image: 'https://cdn.test/cover.png',
  });
  assert.equal(slides.length, 1);
  assert.equal(slides[0].src, 'https://cdn.test/cover.png');
});

test('resolveProjectSlides uses API screenshots as returned', () => {
  const slides = resolveProjectSlides({
    title: 'Api',
    cover_image: 'https://cdn.test/cover.png',
    screenshots: [{ id: 1, image: 'https://cdn.test/cover.png', display_order: 0 }],
  });
  assert.equal(slides.length, 2);
});

test('getNextSlideIndex wraps', () => {
  assert.equal(getNextSlideIndex(0, 3, 1), 1);
  assert.equal(getNextSlideIndex(2, 3, 1), 0);
  assert.equal(getNextSlideIndex(0, 3, -1), 2);
});

test('shouldRunSlideshowAutoplay requires multiple visible unmoused slides', () => {
  assert.equal(
    shouldRunSlideshowAutoplay({
      slideCount: 2,
      visible: true,
      hovered: false,
      interacting: false,
      reducedMotion: false,
    }),
    true,
  );
  assert.equal(
    shouldRunSlideshowAutoplay({
      slideCount: 2,
      visible: true,
      hovered: false,
      interacting: true,
      reducedMotion: false,
    }),
    false,
  );
  assert.equal(
    shouldRunSlideshowAutoplay({
      slideCount: 1,
      visible: true,
      hovered: false,
      interacting: false,
      reducedMotion: false,
    }),
    false,
  );
});

test('resolveSwipeSlideDelta ignores small movement', () => {
  assert.equal(resolveSwipeSlideDelta(100, 130), 0);
  assert.equal(resolveSwipeSlideDelta(100, 50), 1);
  assert.equal(resolveSwipeSlideDelta(100, 150), -1);
});

test('validateDashboardProjectImageTotal enforces cover and 4 additional max', () => {
  assert.equal(
    validateDashboardProjectImageTotal({ hasCover: false, additionalCount: 0 }),
    'Cover image is required.',
  );
  assert.equal(
    validateDashboardProjectImageTotal({ hasCover: true, additionalCount: 5 }),
    'At most 4 additional images allowed.',
  );
  assert.equal(validateDashboardProjectImageTotal({ hasCover: true, additionalCount: 2 }), null);
});

test('formatProjectImageTotal counts cover', () => {
  assert.equal(formatProjectImageTotal(true, 2), '3/5');
  assert.equal(formatProjectImageTotal(true, 0), '1/5');
});

test('slideshow autoplay interval is 20 seconds', () => {
  assert.equal(SLIDESHOW_INTERVAL_MS, 20_000);
});