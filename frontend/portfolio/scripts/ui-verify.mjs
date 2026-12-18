/**
 * Browser verification for availability, mobile dashboard nav, modal traffic lights.
 * Env: OVERFLOW_* same as overflow-check.mjs
 */
import { chromium } from 'playwright';

const BASE_URL = (process.env.OVERFLOW_BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const API_URL = (process.env.OVERFLOW_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');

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

async function heroAvailColors(page, expectAvailable) {
  const box = page.locator('[role="status"]').filter({ hasText: expectAvailable ? 'Open for Opportunities' : 'Not Available' }).first();
  if ((await box.count()) === 0) {
    fail(`avail-hero-${expectAvailable ? 'green' : 'red'}`, 'status box not found');
    return;
  }
  const textColor = await box.locator('p.font-semibold').evaluate((el) => getComputedStyle(el).color);
  const rgb = parseRgb(textColor);
  if (!rgb) {
    fail(`avail-hero-${expectAvailable ? 'green' : 'red'}`, `unparsed color ${textColor}`);
    return;
  }
  const ok = expectAvailable ? isGreenish(rgb) : isRedish(rgb);
  if (ok) pass(`avail-hero-${expectAvailable ? 'green' : 'red'}`, textColor);
  else fail(`avail-hero-${expectAvailable ? 'green' : 'red'}`, textColor);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'en-US' });
  const auth = await obtainAuthTokens(context.request);

  // --- Public homepage ---
  const pub = await context.newPage();
  await pub.setViewportSize({ width: 390, height: 844 });
  await pub.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 30_000 });

  const availBtn = pub.getByRole('button', { name: /availability status/i });
  await availBtn.click();
  await pub.waitForTimeout(300);
  const panel = pub.getByRole('region', { name: 'Availability' });
  if (await panel.isVisible()) pass('avail-header-expand');
  else fail('avail-header-expand', 'panel not visible');

  await heroAvailColors(pub, false);

  await pub.keyboard.press('Escape');
  await pub.waitForTimeout(200);
  if (!(await panel.isVisible().catch(() => false))) pass('avail-escape-close');
  else fail('avail-escape-close', 'panel still visible');

  await pub.getByRole('button', { name: /Switch to (dark|light) mode/i }).click();
  await pub.waitForTimeout(300);
  pass('avail-theme-toggle');

  if (!auth.blocked) {
    const access = auth.access;
    let hireState = false;
    const patchRes = await context.request.patch(`${API_URL}/profile/`, {
      headers: { Authorization: `Bearer ${access}` },
      data: { is_available_for_hire: true },
    });
    if (patchRes.ok()) {
      hireState = true;
      await pub.reload({ waitUntil: 'networkidle' });
      await heroAvailColors(pub, true);
      await patchRes;
      await context.request.patch(`${API_URL}/profile/`, {
        headers: { Authorization: `Bearer ${access}` },
        data: { is_available_for_hire: false },
      });
    } else {
      skip('avail-hero-green', `PATCH profile ${patchRes.status()}`);
    }
  } else {
    skip('avail-hero-green', 'no auth for PATCH');
  }

  await pub.close();

  if (auth.blocked) {
    skip('dashboard-mobile-more', 'no auth');
    skip('modal-traffic-lights', 'no auth');
    skip('desktop-sidebar-visible', 'no auth');
    await browser.close();
    const failed = results.filter((r) => r.ok === false).length;
    process.exit(failed > 0 ? 1 : 0);
  }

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
  await dash.waitForTimeout(300);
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
  if (await addBtn.count()) {
    await addBtn.click();
    await dash.waitForTimeout(400);
    const dlg = dash.getByRole('dialog').last();
    if (await dlg.count()) {
      pass('modal-open');
      const chrome = dlg.locator('.vk-mac-traffic[aria-hidden="true"]');
      if (await chrome.count()) pass('modal-decorative-traffic-lights');
      else fail('modal-decorative-traffic-lights', 'missing aria-hidden chrome');

      const trafficButtons = dlg.locator('.vk-mac-traffic button');
      if ((await trafficButtons.count()) === 0) pass('modal-traffic-non-interactive');
      else fail('modal-traffic-non-interactive', 'traffic light buttons present');

      await dlg.getByRole('button', { name: 'Close modal' }).click();
      await dash.waitForTimeout(300);
      if (!(await dlg.isVisible().catch(() => false))) pass('modal-close-x');
      else fail('modal-close-x', 'still open');
    } else {
      skip('modal-chrome', 'no dialog found');
    }
  } else {
    skip('modal-traffic-lights', 'no add skill button');
  }

  await dash.setViewportSize({ width: 1280, height: 800 });
  await dash.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  const desktopNav = dash.locator('aside').getByRole('navigation').first();
  if (await desktopNav.isVisible()) pass('desktop-sidebar-visible');
  else fail('desktop-sidebar-visible', 'sidebar nav hidden at 1280px');
  if (!(await bottomNav.isVisible())) pass('mobile-bar-hidden-desktop');
  else fail('mobile-bar-hidden-desktop', 'bottom bar still visible');

  await dash.close();
  await browser.close();

  const failed = results.filter((r) => r.ok === false).length;
  console.log(`\nSummary: ${results.filter((r) => r.ok === true).length} pass, ${failed} fail, ${results.filter((r) => r.ok === null).length} skip`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});