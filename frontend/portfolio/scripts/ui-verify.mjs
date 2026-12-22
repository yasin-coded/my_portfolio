/**
 * Browser verification: availability, dashboard nav, modal chrome,
 * blog/project card interactions, scroll reset.
 * Env: OVERFLOW_* (see overflow-check.mjs)
 */
import { chromium } from 'playwright';

const FIXTURE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const BASE_URL = (process.env.OVERFLOW_BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const API_URL = (process.env.OVERFLOW_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');

const PRODUCTION_HOST_RE =
  /(?:^|\.)(?:vercel\.app|onrender\.com|railway\.app|herokuapp\.com|amazonaws\.com|azurewebsites\.net|netlify\.app)(?:$|:|\/)/i;

function assertLocalTestEnvironment() {
  for (const label of ['OVERFLOW_BASE_URL', 'OVERFLOW_API_URL']) {
    const raw = label === 'OVERFLOW_BASE_URL' ? BASE_URL : API_URL;
    let host;
    try {
      host = new URL(raw).hostname.toLowerCase();
    } catch {
      throw new Error(`${label} is not a valid URL: ${raw}`);
    }
    const local =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]' ||
      host === '::1' ||
      host.endsWith('.localhost');
    if (!local) {
      throw new Error(
        `Refusing fixture create/delete: ${label} host "${host}" is not local development.`,
      );
    }
    if (PRODUCTION_HOST_RE.test(raw)) {
      throw new Error(`Refusing fixture create/delete: ${label} looks like production: ${raw}`);
    }
  }
}

function requireAuthEnv() {
  const username = process.env.OVERFLOW_TEST_USERNAME;
  const password = process.env.OVERFLOW_TEST_PASSWORD;
  if (!username || !password) {
    throw new Error(
      'OVERFLOW_TEST_USERNAME and OVERFLOW_TEST_PASSWORD are required for ui-verify fixtures.',
    );
  }
  return { username, password };
}

async function waitForImageLoaded(imgLocator) {
  await imgLocator.waitFor({ state: 'visible', timeout: 20_000 });
  await imgLocator.evaluate((img) => {
    if (img.complete && img.naturalWidth > 0) return;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('cover image load timeout')), 18_000);
      const done = () => {
        clearTimeout(timer);
        if (img.naturalWidth > 0) resolve();
        else reject(new Error('cover image has zero natural width'));
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('cover image failed to load'));
      }, { once: true });
    });
  });
}

const results = [];

function pass(id, detail = '') {
  results.push({ id, ok: true, detail });
  console.log(`[PASS] ${id}${detail ? ` — ${detail}` : ''}`);
}

function fail(id, detail) {
  results.push({ id, ok: false, detail });
  console.log(`[FAIL] ${id} — ${detail}`);
}

function skip(id, reason) {
  results.push({ id, ok: null, detail: reason });
  console.log(`[SKIP] ${id} — ${reason}`);
}

async function obtainAuthTokens(request) {
  const username = process.env.OVERFLOW_TEST_USERNAME;
  const password = process.env.OVERFLOW_TEST_PASSWORD;
  if (!username || !password) return { blocked: true };
  const response = await request.post(`${API_URL}/auth/login/`, {
    data: { username, password },
    timeout: 15_000,
  });
  if (!response.ok()) return { blocked: true, status: response.status() };
  const body = await response.json();
  if (!body.access || !body.refresh) return { blocked: true };
  return { blocked: false, access: body.access, refresh: body.refresh };
}

async function seedAuthContext(page, tokens) {
  await page.addInitScript(
    ({ access, refresh }) => {
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
    },
    { access: tokens.access, refresh: tokens.refresh },
  );
}

function parseRgb(rgb) {
  const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  return { r: +m[1], g: +m[2], b: +m[3] };
}

function isRedish({ r, g, b }) {
  return r > 140 && g < 120 && b < 120;
}

function isGreenish({ r, g, b }) {
  return g > 100 && r < 120 && g > r;
}

async function setAvailabilityFlag(request, access, value) {
  const res = await request.patch(`${API_URL}/profile/`, {
    headers: {
      Authorization: `Bearer ${access}`,
      'Content-Type': 'application/json',
    },
    data: JSON.stringify({ is_available_for_hire: value }),
  });
  if (!res.ok()) {
    throw new Error(`PATCH is_available_for_hire=${value} failed: ${res.status()}`);
  }
  const body = await res.json();
  const applied =
    body?.is_available_for_hire === value ||
    (value === true && (body?.is_available_for_hire === true || body?.is_available_for_hire === 'true'));
  if (!applied) {
    throw new Error(
      `PATCH is_available_for_hire=${value} response mismatch: ${JSON.stringify(body?.is_available_for_hire)}`,
    );
  }
}

async function aboutAvailColors(page, expectAvailable) {
  const about = page.locator('#about');
  await about.scrollIntoViewIfNeeded();
  const label = expectAvailable ? 'Open for Opportunities' : 'Not Available';
  let textEl = about.getByText(label, { exact: true }).first();
  try {
    await textEl.waitFor({ state: 'visible', timeout: 20_000 });
  } catch {
    fail(`avail-about-${expectAvailable ? 'green' : 'red'}`, 'availability text not found');
    return;
  }
  const textColor = await textEl.evaluate((el) => getComputedStyle(el).color);
  const rgb = parseRgb(textColor);
  if (!rgb) {
    fail(`avail-about-${expectAvailable ? 'green' : 'red'}`, `unparsed color ${textColor}`);
    return;
  }
  const ok = expectAvailable ? isGreenish(rgb) : isRedish(rgb);
  if (ok) pass(`avail-about-${expectAvailable ? 'green' : 'red'}`, textColor);
  else fail(`avail-about-${expectAvailable ? 'green' : 'red'}`, textColor);
}

async function fetchList(request, path, access) {
  const headers = access ? { Authorization: `Bearer ${access}` } : undefined;
  const res = await request.get(`${API_URL}${path}`, { headers, timeout: 15_000 });
  if (!res.ok()) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : data.results || [];
}

async function deleteFixture(request, access, kind, slug) {
  if (!slug || !access) return;
  await request.delete(`${API_URL}/${kind}/${slug}/`, {
    headers: { Authorization: `Bearer ${access}` },
    timeout: 15_000,
  });
}

async function createDisposablePostFixtures(request, access, runId, count = 2) {
  const createdCategories = [];
  const catRes = await request.post(`${API_URL}/categories/`, {
    headers: { Authorization: `Bearer ${access}` },
    data: { name: `ui-verify-category-${runId}` },
    timeout: 15_000,
  });
  if (!catRes.ok()) {
    const body = await catRes.text();
    throw new Error(`Failed to create ui-verify category: ${catRes.status()} ${body}`);
  }
  const category = await catRes.json();
  createdCategories.push(category.id);

  const created = [];
  for (let i = 0; i < count; i += 1) {
    const title = `ui-verify-post-${runId}-${i}`;
    const res = await request.post(`${API_URL}/posts/`, {
      headers: { Authorization: `Bearer ${access}` },
      multipart: {
        title,
        excerpt: 'Disposable excerpt for automated browser verification.',
        content: `${'Automated browser verification disposable scroll content line.\n'.repeat(120)}`,
        category: String(category.id),
        status: 'PUBLISHED',
        cover_image: {
          name: `ui-verify-post-${runId}-${i}.png`,
          mimeType: 'image/png',
          buffer: FIXTURE_PNG,
        },
      },
      timeout: 20_000,
    });
    if (!res.ok()) {
      const body = await res.text();
      throw new Error(`Failed to create post fixture "${title}": ${res.status()} ${body}`);
    }
    created.push(await res.json());
  }
  return { fixtures: created, createdCategoryIds: createdCategories };
}

async function createDisposableProjectFixtures(request, access, runId, count = 2) {
  const created = [];
  for (let i = 0; i < count; i += 1) {
    const title = `ui-verify-project-${runId}-${i}`;
    const res = await request.post(`${API_URL}/projects/`, {
      headers: { Authorization: `Bearer ${access}` },
      multipart: {
        title,
        summary: `Disposable summary ${i} for ui verify.`,
        description: 'Disposable project description for automated browser verification.',
        category: 'WEB',
        github_url: 'https://github.com/example/ui-verify-fixture',
        display_order: String(900 + i),
        cover_image: {
          name: `ui-verify-project-${runId}-${i}.png`,
          mimeType: 'image/png',
          buffer: FIXTURE_PNG,
        },
      },
      timeout: 20_000,
    });
    if (!res.ok()) {
      const body = await res.text();
      throw new Error(`Failed to create project fixture "${title}": ${res.status()} ${body}`);
    }
    created.push(await res.json());
  }
  return { fixtures: created };
}

function slugFromBlogReadHref(href) {
  if (!href) return null;
  const match = href.match(/\/blog\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function hydrateFixtureSlugs(request, kind, runId, fixtures) {
  const prefix = kind === 'posts' ? `ui-verify-post-${runId}` : `ui-verify-project-${runId}`;
  const list = await fetchList(request, `/${kind}/?search=${encodeURIComponent(prefix)}`, null);
  return fixtures.map((fixture) => {
    const match = list.find((row) => row.title === fixture.title);
    const slug = match?.slug || fixture.slug;
    if (!slug) {
      throw new Error(`Could not resolve slug for ${kind} fixture "${fixture.title}".`);
    }
    return { ...fixture, slug, github_url: match?.github_url ?? fixture.github_url };
  });
}

async function cleanupTrackedFixtures(request, access, tracked) {
  if (!access || !tracked) return;
  for (const slug of tracked.posts || []) {
    await deleteFixture(request, access, 'posts', slug);
  }
  for (const slug of tracked.projects || []) {
    await deleteFixture(request, access, 'projects', slug);
  }
  for (const id of tracked.categories || []) {
    await request.delete(`${API_URL}/categories/${id}/`, {
      headers: { Authorization: `Bearer ${access}` },
      timeout: 15_000,
    });
  }
}

async function verifyPublicBlog(page, posts, runId) {
  const published = posts.filter((p) => p.slug && (p.status === 'PUBLISHED' || !p.status));
  if (published.length < 2) {
    fail('public-blog-fixtures', `expected 2 published fixtures, got ${published.length}`);
    return;
  }
  const first = published[0];
  const second = published[1];

  const blogListUrl = `${BASE_URL}/?blog_search=${encodeURIComponent(`ui-verify-post-${runId}`)}`;
  await page.goto(blogListUrl, { waitUntil: 'networkidle', timeout: 30_000 });
  await page.locator('#blog').scrollIntoViewIfNeeded();
  const section = page.locator('#blog');
  const card = section.locator('.grid > div').filter({ hasText: first.title }).first();
  await card.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => {});
  if ((await card.count()) === 0) {
    fail('public-blog-cards', `post card not on homepage: ${first.title}`);
    return;
  }
  pass('public-blog-cards', first.title);

  const blogImg = card.locator('img').first();
  if ((await blogImg.count()) === 0) {
    fail('public-blog-image-no-nav', 'fixture missing cover image element');
    return;
  }
  await waitForImageLoaded(blogImg);
  const urlBeforeImgClick = page.url();
  await blogImg.click({ force: true });
  if (page.url() !== urlBeforeImgClick || page.url().includes('/blog/')) {
    fail('public-blog-image-no-nav', page.url());
  } else pass('public-blog-image-no-nav');

  await page.goto(blogListUrl, { waitUntil: 'networkidle' });
  await page.locator('#blog').scrollIntoViewIfNeeded();
  const card2 = page.locator('#blog .grid > div').filter({ hasText: first.title }).first();
  await card2.getByRole('heading', { level: 3 }).click();
  const urlAfterTitle = page.url();
  if (urlAfterTitle.includes('/blog/')) fail('public-blog-title-no-nav', urlAfterTitle);
  else pass('public-blog-title-no-nav');

  await page.locator('#blog').scrollIntoViewIfNeeded();
  const readLink = card2.getByRole('link', { name: /^Read/i });
  const readHref = await readLink.getAttribute('href');
  const slugFromRead = slugFromBlogReadHref(readHref);
  if (!slugFromRead) {
    fail('public-blog-read-nav', `invalid Read href: ${readHref}`);
    return;
  }
  await readLink.click();
  await page.waitForURL(`**/blog/${slugFromRead}`, { timeout: 15_000 });
  if (page.url().includes(slugFromRead)) pass('public-blog-read-nav', slugFromRead);
  else fail('public-blog-read-nav', page.url());

  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForFunction(() => window.scrollY <= 2);
  pass('public-blog-detail-scroll-top-open', '0');

  await page.evaluate(() => window.scrollTo(0, 800));
  const scrolled = await page.evaluate(() => window.scrollY);
  if (scrolled < 100) fail('public-blog-scroll-setup', 'could not scroll detail');
  else {
    await page.goto(`${BASE_URL}/blog/${second.slug}`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForFunction(() => window.scrollY <= 2);
    pass('public-blog-detail-scroll-top-switch', second.slug);
  }

  await page.goto(`${BASE_URL}/blog/${first.slug}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.goto(`${BASE_URL}/blog/${first.slug}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForFunction(() => window.scrollY <= 2);
  pass('public-blog-detail-scroll-top-reopen');
}

async function verifyPublicProjects(page, projects, runId) {
  const listed = projects.filter((p) => p.slug);
  if (listed.length < 2) {
    fail('public-project-fixtures', `expected 2 project fixtures, got ${listed.length}`);
    return;
  }
  const first = listed[0];
  const second = listed[1];

  const projectListUrl = `${BASE_URL}/?projects_search=${encodeURIComponent(`ui-verify-project-${runId}`)}`;
  await page.goto(projectListUrl, { waitUntil: 'networkidle' });
  await page.locator('#projects').scrollIntoViewIfNeeded();
  const card = page.locator('#projects .grid > div').filter({ hasText: first.title }).first();
  await card.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => {});
  if ((await card.count()) === 0) {
    fail('public-project-cards', `project card not on homepage: ${first.title}`);
    return;
  }
  pass('public-project-cards', first.title);

  const projImg = card.locator('img').first();
  if ((await projImg.count()) === 0) {
    fail('public-project-image-no-nav', 'fixture missing cover image element');
    return;
  }
  await waitForImageLoaded(projImg);
  const urlBeforeProjImg = page.url();
  await projImg.click({ force: true });
  if (page.url() !== urlBeforeProjImg || page.url().includes('/projects/')) {
    fail('public-project-image-no-nav', page.url());
  } else pass('public-project-image-no-nav');

  await page.goto(projectListUrl, { waitUntil: 'networkidle' });
  await page.locator('#projects').scrollIntoViewIfNeeded();
  const card2 = page.locator('#projects .grid > div').filter({ hasText: first.title }).first();
  await card2.getByRole('heading', { level: 3 }).click();
  if (page.url().includes('/projects/')) fail('public-project-title-no-nav', page.url());
  else pass('public-project-title-no-nav');

  const inspect = page.locator('#projects').getByRole('link', { name: /inspect details/i }).first();
  await inspect.click();
  await page.waitForURL(`**/projects/${first.slug}`, { timeout: 15_000 });
  if (page.url().includes(first.slug)) pass('public-project-inspect-nav', first.slug);
  else fail('public-project-inspect-nav', page.url());

  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForFunction(() => window.scrollY <= 2);
  pass('public-project-detail-scroll-top-open');

  await page.evaluate(() => window.scrollTo(0, 800));
  await page.goto(`${BASE_URL}/projects/${second.slug}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForFunction(() => window.scrollY <= 2);
  pass('public-project-detail-scroll-top-switch', second.slug);

  await page.goto(projectListUrl, { waitUntil: 'networkidle' });
  await page.locator('#projects').scrollIntoViewIfNeeded();
  const ghCard = page.locator('#projects .grid > div').filter({ hasText: first.title }).first();
  const gh = ghCard.locator(`a[href="${first.github_url}"]`);
  if (await gh.count()) pass('public-project-github-link-present');
  else fail('public-project-github-link-present', 'missing anchor');
}

async function verifyDashboardPosts(page, posts) {
  if (posts.length < 2) {
    fail('dashboard-posts-interactions', `expected fixture posts, got ${posts.length}`);
    return;
  }
  const row = posts.find((p) => p.slug) || posts[0];
  const other = posts.find((p) => p.slug && p.slug !== row.slug) || row;

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}/dashboard/posts`, { waitUntil: 'networkidle', timeout: 30_000 });

  const titleCell = page.locator('table tbody tr').first().locator('td').first();
  const titleLink = titleCell.locator('a');
  if ((await titleLink.count()) > 0) fail('dashboard-post-title-not-link', 'anchor found');
  else pass('dashboard-post-title-not-link');

  const rowLocator = page.locator('table tbody tr').filter({ hasText: row.title }).first();
  const eye = rowLocator.getByRole('link', { name: 'View public post' });
  const [publicTab] = await Promise.all([
    page.context().waitForEvent('page'),
    eye.click(),
  ]);
  await publicTab.waitForLoadState('domcontentloaded');
  if (publicTab.url().includes(`/blog/${row.slug}`)) pass('dashboard-post-eye-public', row.slug);
  else fail('dashboard-post-eye-public', publicTab.url());
  await publicTab.close();

  const pencil = rowLocator.getByRole('link', { name: 'Edit post' });
  await pencil.click();
  await page.waitForURL(`**/dashboard/posts/${row.slug}/edit`, { timeout: 15_000 });
  pass('dashboard-post-pencil-edit');

  await page.setViewportSize({ width: 1280, height: 520 });
  await page.locator('textarea[name="content"]').waitFor({ state: 'visible', timeout: 15_000 });
  const scrollRoot = page.locator('[data-dashboard-scroll-root]');
  const scrollMetrics = await scrollRoot.evaluate((el) => ({
    rootMax: Math.max(0, el.scrollHeight - el.clientHeight),
    winMax: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
  }));
  const useRoot = scrollMetrics.rootMax >= 80;
  const useWindow = !useRoot && scrollMetrics.winMax >= 80;

  if (!useRoot && !useWindow) {
    fail('dashboard-post-editor-scroll-switch', 'editor not scrollable');
    fail('dashboard-post-editor-scroll-reopen', 'editor not scrollable');
  } else {
    if (useRoot) {
      await scrollRoot.evaluate((el, target) => {
        el.scrollTop = target;
      }, Math.min(500, scrollMetrics.rootMax));
    } else {
      await page.evaluate((y) => window.scrollTo(0, y), Math.min(500, scrollMetrics.winMax));
    }
    await page.goto(`${BASE_URL}/dashboard/posts/${other.slug}/edit`, { waitUntil: 'networkidle' });
    await page.locator('textarea[name="content"]').waitFor({ state: 'visible', timeout: 15_000 });
  const readScroll = async () => {
    if (useRoot) return scrollRoot.evaluate((el) => el.scrollTop);
    return page.evaluate(() => window.scrollY);
  };
    const top = await readScroll();
    if (top <= 2) pass('dashboard-post-editor-scroll-switch', String(top));
    else fail('dashboard-post-editor-scroll-switch', String(top));

    if (useRoot) {
      await scrollRoot.evaluate((el) => {
        el.scrollTop = 400;
      });
    } else {
      await page.evaluate(() => window.scrollTo(0, 400));
    }
    await page.goto(`${BASE_URL}/dashboard/posts/${other.slug}/edit`, { waitUntil: 'networkidle' });
    const reopen = await readScroll();
    if (reopen <= 2) pass('dashboard-post-editor-scroll-reopen', String(reopen));
    else fail('dashboard-post-editor-scroll-reopen', String(reopen));
  }

  await page.goto(`${BASE_URL}/dashboard/posts`, { waitUntil: 'networkidle' });
  const trash = page.locator('table tbody tr').first().getByRole('button', { name: 'Delete post' });
  await trash.click();
  const confirm = page.getByRole('dialog').filter({ hasText: 'Delete Post' });
  if (await confirm.isVisible()) pass('dashboard-post-trash-modal');
  else fail('dashboard-post-trash-modal', 'confirm not visible');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  if (!(await confirm.isVisible().catch(() => false))) pass('dashboard-post-trash-cancel');
  else fail('dashboard-post-trash-cancel', 'still open');
}

async function verifyDashboardProjects(page, projects) {
  if (projects.length < 2) {
    fail('dashboard-projects-interactions', `expected fixture projects, got ${projects.length}`);
    return;
  }
  const first = projects[0];
  const second = projects[1] || projects[0];

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}/dashboard/projects`, { waitUntil: 'networkidle', timeout: 30_000 });

  const row1 = page.locator('table tbody tr').filter({ hasText: first.title }).first();
  if (first.slug) {
    const ext = row1.getByRole('link', { name: 'View public project' });
    if (await ext.count()) {
      const [tab] = await Promise.all([page.context().waitForEvent('page'), ext.click()]);
      await tab.waitForLoadState('domcontentloaded');
      if (tab.url().includes(`/projects/${first.slug}`)) pass('dashboard-project-external-public', first.slug);
      else fail('dashboard-project-external-public', tab.url());
      await tab.close();
    } else fail('dashboard-project-external-public', 'no public link');
  }

  await row1.getByRole('button', { name: 'Edit project' }).click();
  let dlg = page.getByRole('dialog').last();
  await dlg.waitFor({ state: 'visible', timeout: 10_000 });
  pass('dashboard-project-pencil-modal');

  const modalBody = dlg.locator('.overflow-y-auto').first();
  await modalBody.evaluate((el) => {
    el.scrollTop = 450;
  });
  const scrolled = await modalBody.evaluate((el) => el.scrollTop);
  if (scrolled < 40) fail('dashboard-project-modal-scroll-setup', String(scrolled));
  else {
    await dlg.getByRole('button', { name: 'Close modal' }).click();
    await dlg.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});

    const row2 = page.locator('table tbody tr').filter({ hasText: second.title }).first();
    await row2.getByRole('button', { name: 'Edit project' }).click();
    dlg = page.getByRole('dialog').last();
    await dlg.waitFor({ state: 'visible', timeout: 10_000 });
    const body2 = dlg.locator('.overflow-y-auto').first();
    const top = await body2.evaluate((el) => el.scrollTop);
    if (top <= 2) pass('dashboard-project-modal-scroll-switch', String(top));
    else fail('dashboard-project-modal-scroll-switch', String(top));

    await body2.evaluate((el) => {
      el.scrollTop = 300;
    });
    await dlg.getByRole('button', { name: 'Close modal' }).click();
    await page.getByRole('button', { name: 'New Project' }).click();
    dlg = page.getByRole('dialog').last();
    await dlg.waitFor({ state: 'visible', timeout: 10_000 });
    const createBody = dlg.locator('.overflow-y-auto').first();
    const createTop = await createBody.evaluate((el) => el.scrollTop);
    if (createTop <= 2) pass('dashboard-project-modal-scroll-create', String(createTop));
    else fail('dashboard-project-modal-scroll-create', String(createTop));
    await dlg.getByRole('button', { name: 'Close modal' }).click();
  }
}

async function main() {
  assertLocalTestEnvironment();
  requireAuthEnv();

  const runId = `${Date.now()}-${process.pid}`;
  const fixturesToDelete = { posts: [], projects: [], categories: [] };
  let browser;
  let context;
  let auth = { blocked: true };

  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-http-cache'],
    });
    context = await browser.newContext({ locale: 'en-US' });
    auth = await obtainAuthTokens(context.request);
    if (auth.blocked) {
      throw new Error('Login failed with OVERFLOW_TEST_USERNAME / OVERFLOW_TEST_PASSWORD.');
    }

    await setAvailabilityFlag(context.request, auth.access, false);

    const postFix = await createDisposablePostFixtures(context.request, auth.access, runId, 2);
    const projFix = await createDisposableProjectFixtures(context.request, auth.access, runId, 2);

    const fixturePosts = await hydrateFixtureSlugs(context.request, 'posts', runId, postFix.fixtures);
    const fixtureProjects = await hydrateFixtureSlugs(
      context.request,
      'projects',
      runId,
      projFix.fixtures,
    );

    fixturesToDelete.posts = fixturePosts.map((p) => p.slug).filter(Boolean);
    fixturesToDelete.categories = postFix.createdCategoryIds || [];
    fixturesToDelete.projects = fixtureProjects.map((p) => p.slug).filter(Boolean);

    const pub = await context.newPage();
    await pub.setViewportSize({ width: 390, height: 844 });
    await pub.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 30_000 });

    await aboutAvailColors(pub, false);
    await pub.getByRole('button', { name: /Switch to (dark|light) mode/i }).click();
    pass('avail-theme-toggle');

    try {
      await setAvailabilityFlag(context.request, auth.access, true);
    } catch (err) {
      fail('avail-about-green', err.message);
      throw new Error('availability setup failed');
    }
    await pub.reload({ waitUntil: 'networkidle', timeout: 30_000 });
    await aboutAvailColors(pub, true);
    await setAvailabilityFlag(context.request, auth.access, false);

    await verifyPublicBlog(pub, fixturePosts, runId);
    await verifyPublicProjects(pub, fixtureProjects, runId);
    await pub.close();

    const dashPosts = await fetchList(context.request, '/posts/?status=all', auth.access);
    const dashPostsFiltered = dashPosts.filter((p) => fixturesToDelete.posts.includes(p.slug));
    const dashProjectsFiltered = fixtureProjects;

    const dash = await context.newPage();
    await seedAuthContext(dash, auth);
    await dash.setViewportSize({ width: 375, height: 844 });

    await dash.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle', timeout: 30_000 });
    const bottomNav = dash.getByRole('navigation', { name: 'Dashboard navigation' });
    if (await bottomNav.isVisible()) pass('dashboard-mobile-bottom-bar');
    else fail('dashboard-mobile-bottom-bar', 'not visible at 375px');

    const sidebar = dash.locator('aside nav').first();
    if (!(await sidebar.isVisible())) pass('desktop-sidebar-hidden-mobile');
    else fail('desktop-sidebar-hidden-mobile', 'sidebar visible');

    await dash.getByRole('button', { name: 'More' }).click();
    const moreDialog = dash.getByRole('dialog', { name: 'More dashboard destinations' });
    if (await moreDialog.isVisible()) pass('dashboard-more-sheet');
    else fail('dashboard-more-sheet', 'not visible');

    const overflowRoutes = [
      '/dashboard/skills',
      '/dashboard/experience',
      '/dashboard/taxonomy',
      '/dashboard/comments',
      '/dashboard/profile',
      '/dashboard/availability',
      '/dashboard/account',
    ];
    for (const path of overflowRoutes) {
      await dash.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle', timeout: 30_000 });
      if (dash.url().includes(path.replace(/\/$/, ''))) pass(`dashboard-route${path}`);
      else fail(`dashboard-route${path}`, dash.url());
    }

    await dash.goto(`${BASE_URL}/dashboard/skills`, { waitUntil: 'networkidle' });
    const addBtn = dash.getByRole('button', { name: /add skill|new skill|create/i }).first();
    if (!(await addBtn.count())) {
      fail('modal-chrome', 'no add skill button');
    } else {
      await addBtn.click();
      const dlg = dash.getByRole('dialog').last();
      if (!(await dlg.count())) {
        fail('modal-chrome', 'no dialog found after add skill');
      } else {
        pass('modal-open');
        const chrome = dlg.locator('.vk-mac-traffic[aria-hidden="true"]');
        if (await chrome.count()) pass('modal-decorative-traffic-lights');
        else fail('modal-decorative-traffic-lights', 'missing aria-hidden chrome');
        if ((await dlg.locator('.vk-mac-traffic button').count()) === 0) pass('modal-traffic-non-interactive');
        else fail('modal-traffic-non-interactive', 'traffic light buttons present');
        await dlg.getByRole('button', { name: 'Close modal' }).click();
        if (!(await dlg.isVisible().catch(() => false))) pass('modal-close-x');
        else fail('modal-close-x', 'still open');
        pass('modal-chrome');
      }
    }

    await verifyDashboardPosts(dash, dashPostsFiltered);
    await verifyDashboardProjects(dash, dashProjectsFiltered);

    await dash.setViewportSize({ width: 1280, height: 800 });
    await dash.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    const desktopNav = dash.locator('aside').getByRole('navigation').first();
    if (await desktopNav.isVisible()) pass('desktop-sidebar-visible');
    else fail('desktop-sidebar-visible', 'sidebar nav hidden at 1280px');
    if (!(await bottomNav.isVisible())) pass('mobile-bar-hidden-desktop');
    else fail('mobile-bar-hidden-desktop', 'bottom bar still visible');

    await dash.close();
  } catch (err) {
    fail('ui-verify-run', err?.message || String(err));
  } finally {
    if (context && auth.access) {
      await cleanupTrackedFixtures(context.request, auth.access, fixturesToDelete);
    }
    if (browser) await browser.close();
    printSummary();
  }
}

function printSummary() {
  const failed = results.filter((r) => r.ok === false).length;
  const passed = results.filter((r) => r.ok === true).length;
  const skipped = results.filter((r) => r.ok === null).length;
  console.log(`\nSummary: ${passed} pass, ${failed} fail, ${skipped} skip`);
  process.exit(failed > 0 || skipped > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});