/**
 * Mobile horizontal overflow audit (Playwright + Chromium).
 *
 * Setup:
 *   npm install
 *   npx playwright install chromium
 *   npm run test:overflow
 *
 * Env (optional):
 *   OVERFLOW_BASE_URL   — frontend origin (default http://127.0.0.1:5173)
 *   OVERFLOW_API_URL    — Django API base with /api (default http://127.0.0.1:8000/api)
 *   OVERFLOW_TEST_USERNAME / OVERFLOW_TEST_PASSWORD — owner superuser for dashboard routes
 */

import { chromium } from 'playwright';

const WIDTHS = [320, 360, 375, 390, 430];
const VIEWPORT_HEIGHT = 844;

const BASE_URL = (process.env.OVERFLOW_BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const API_URL = (process.env.OVERFLOW_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const OWNER_LOGIN_PATH = '/admin-logs';

const PUBLIC_ROUTES = [
  { path: '/', label: 'homepage' },
  { path: OWNER_LOGIN_PATH, label: 'login' },
];

const DASHBOARD_ROUTES = [
  { path: '/dashboard/', label: 'dashboard-overview' },
  { path: '/dashboard/profile', label: 'dashboard-profile' },
  { path: '/dashboard/availability', label: 'dashboard-availability' },
];

/** @type {Array<Record<string, unknown>>} */
const report = [];

function logLine(row) {
  report.push(row);
  const status = row.status;
  const bits = [
    `[${status}]`,
    `w=${row.width}`,
    row.route,
    row.availabilityState ? `availability=${row.availabilityState}` : null,
    row.scrollWidth != null ? `scroll=${row.scrollWidth} inner=${row.innerWidth}` : null,
    row.detail || null,
  ].filter(Boolean);
  console.log(bits.join(' '));
}

async function measureOverflow(page) {
  return page.evaluate(() => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;
    const overflow = scrollWidth > innerWidth;
    /** @type {Array<{ tag: string, id: string|null, className: string|null, right: number }>} */
    const offenders = [];
    if (overflow) {
      const limit = innerWidth;
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.right > limit + 1) {
          offenders.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || null,
            className: typeof el.className === 'string' ? el.className.slice(0, 100) : null,
            right: Math.round(rect.right),
          });
        }
      }
      offenders.sort((a, b) => b.right - a.right);
    }
    return {
      overflow,
      scrollWidth,
      innerWidth,
      offenders: offenders.slice(0, 8),
    };
  });
}

async function setViewport(page, width) {
  await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
}

async function gotoReady(page, url) {
  const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
  if (!response) {
    throw new Error('no response');
  }
  if (response.status() >= 400) {
    throw new Error(`HTTP ${response.status()}`);
  }
  await page.waitForTimeout(300);
}

async function toggleAvailability(page, expand) {
  const button = page.getByRole('button', {
    name: /availability status/i,
  });
  const visible = await button.isVisible().catch(() => false);
  if (!visible) return false;

  const expanded = await button.getAttribute('aria-expanded');
  const isOpen = expanded === 'true';
  if (expand && !isOpen) {
    await button.click();
    await page.waitForTimeout(350);
  }
  if (!expand && isOpen) {
    await button.click();
    await page.waitForTimeout(350);
  }
  return true;
}

async function obtainAuthTokens(request) {
  const username = process.env.OVERFLOW_TEST_USERNAME;
  const password = process.env.OVERFLOW_TEST_PASSWORD;
  if (!username || !password) {
    return { blocked: true, reason: 'missing OVERFLOW_TEST_USERNAME or OVERFLOW_TEST_PASSWORD' };
  }

  let response;
  try {
    response = await request.post(`${API_URL}/auth/login/`, {
      data: { username, password },
      timeout: 15_000,
    });
  } catch (err) {
    return { blocked: true, reason: `login request failed: ${err.message}` };
  }

  if (!response.ok()) {
    return { blocked: true, reason: `login HTTP ${response.status()}` };
  }

  const body = await response.json();
  if (!body.access || !body.refresh) {
    return { blocked: true, reason: 'login response missing tokens' };
  }

  return { blocked: false, access: body.access, refresh: body.refresh };
}

async function recordCheck(page, meta) {
  const m = await measureOverflow(page);
  if (m.overflow) {
    const offenderSummary = m.offenders
      .map((o) => `${o.tag}${o.id ? `#${o.id}` : ''}${o.className ? `.${o.className.split(/\s+/)[0]}` : ''}→right:${o.right}`)
      .join('; ');
    logLine({
      status: 'FAIL',
      ...meta,
      scrollWidth: m.scrollWidth,
      innerWidth: m.innerWidth,
      detail: offenderSummary || 'overflow (no offenders sampled)',
      offenders: m.offenders,
    });
    return false;
  }
  logLine({
    status: 'PASS',
    ...meta,
    scrollWidth: m.scrollWidth,
    innerWidth: m.innerWidth,
  });
  return true;
}

async function main() {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    console.error('Could not launch Chromium. Run: npx playwright install chromium');
    console.error(err.message);
    process.exit(2);
  }

  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  const auth = await obtainAuthTokens(context.request);

  if (!auth.blocked) {
    await context.addInitScript(
      ({ access, refresh }) => {
        localStorage.setItem('access_token', access);
        localStorage.setItem('refresh_token', refresh);
      },
      { access: auth.access, refresh: auth.refresh },
    );
  }

  let allPass = true;
  const blockedDashboard = auth.blocked;

  for (const width of WIDTHS) {
    await setViewport(page, width);

    for (const { path, label } of PUBLIC_ROUTES) {
      const url = `${BASE_URL}${path}`;
      try {
        await gotoReady(page, url);
      } catch (err) {
        logLine({
          status: 'BLOCKED',
          width,
          route: label,
          availabilityState: 'collapsed',
          detail: err.message,
        });
        allPass = false;
        continue;
      }

      const okCollapsed = await recordCheck(page, {
        width,
        route: label,
        availabilityState: 'collapsed',
      });
      if (!okCollapsed) allPass = false;

      if (path === '/' || path === OWNER_LOGIN_PATH) {
        try {
          const hasControl = await toggleAvailability(page, true);
          if (!hasControl) {
            logLine({
              status: 'BLOCKED',
              width,
              route: label,
              availabilityState: 'expanded',
              detail: 'availability control not found',
            });
          } else {
            const okExpanded = await recordCheck(page, {
              width,
              route: label,
              availabilityState: 'expanded',
            });
            if (!okExpanded) allPass = false;
            await toggleAvailability(page, false);
          }
        } catch (err) {
          logLine({
            status: 'BLOCKED',
            width,
            route: label,
            availabilityState: 'expanded',
            detail: err.message,
          });
        }
      }
    }

    if (blockedDashboard) {
      for (const { label } of DASHBOARD_ROUTES) {
        logLine({
          status: 'BLOCKED',
          width,
          route: label,
          detail: auth.reason,
        });
      }
      continue;
    }

    for (const { path, label } of DASHBOARD_ROUTES) {
      const url = `${BASE_URL}${path}`;
      try {
        await gotoReady(page, url);
        await page.waitForFunction(
          () => !document.body?.innerText?.includes('verifying_credentials'),
          { timeout: 15_000 },
        ).catch(() => {});
        await page.waitForTimeout(400);
      } catch (err) {
        logLine({
          status: 'BLOCKED',
          width,
          route: label,
          detail: err.message,
        });
        continue;
      }

      const hasError = await page.locator('text=SYSTEM_ERROR').count();
      if (hasError > 0) {
        logLine({
          status: 'BLOCKED',
          width,
          route: label,
          detail: 'dashboard render error',
        });
        continue;
      }

      const ok = await recordCheck(page, { width, route: label });
      if (!ok) allPass = false;
    }
  }

  await browser.close();

  const failed = report.filter((r) => r.status === 'FAIL').length;
  const blocked = report.filter((r) => r.status === 'BLOCKED').length;
  const passed = report.filter((r) => r.status === 'PASS').length;
  console.log(`\nSummary: ${passed} pass, ${failed} fail, ${blocked} blocked`);

  if (failed > 0) process.exit(1);
  if (blocked > 0 && passed === 0) process.exit(2);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});