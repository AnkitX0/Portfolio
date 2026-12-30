import * as playwright from 'playwright';

/** chromium (installed Google Chrome), firefox or webkit. */
const ENGINE = process.env.QA_BROWSER ?? 'chromium';
export const SUFFIX = ENGINE === 'chromium' ? '' : `-${ENGINE}`;

export const BASE = process.env.QA_URL ?? 'http://localhost:4173/Portfolio/';
export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 1024, height: 768 },
  phone: { width: 390, height: 844, touch: true },
  narrow: { width: 360, height: 800, touch: true },
};

export async function launch(name, { args = [], ...context } = {}) {
  const { touch, ...viewport } = VIEWPORTS[name];
  const browser = await playwright[ENGINE].launch(
    ENGINE === 'chromium' ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', ...args] } : {},
  );
  const ctx = await browser.newContext({
    viewport,
    ...(touch ? { hasTouch: true, isMobile: true } : {}),
    ...context,
  });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  // Leaving a page while it still loads aborts requests; that is not a fault.
  page.on('requestfailed', (r) => {
    if (!/aborted|cancell?ed/i.test(r.failure()?.errorText ?? ''))
      problems.push(`request failed: ${r.url()}`);
  });
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
  return { browser, ctx, page, problems };
}

export const ready = (page) => page.waitForSelector('[data-ready]', { timeout: 12000 });

/** Scrolls natively, then waits until the smoothed scene progress has completely stopped there. */
export async function settle(page, p) {
  await page.evaluate(async (p) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const line = document.querySelector('.progress-line div');
    const at = () => Number(line.style.transform.match(/\((.+)\)/)?.[1] ?? 0);
    const start = performance.now();
    let last = -1;
    let still = 0;
    while (still < 3) {
      // Any wheel glide still running would override a single jump.
      if (Math.abs(scrollY - max * p) > 1) scrollTo(0, max * p);
      await new Promise((r) => setTimeout(r, 45));
      still = at() === last && Math.abs(last - p) < 0.0004 ? still + 1 : 0;
      last = at();
      if (performance.now() - start > 6000)
        throw new Error(`progress stuck at ${last}, wanted ${p}`);
    }
  }, p);
}

/** A real finger drag, as raw touch events. */
export async function swipe(ctx, page, from, to) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= 12; i++) {
    const x = from.x + ((to.x - from.x) * i) / 12;
    const y = from.y + ((to.y - from.y) * i) / 12;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

export function reporter(title) {
  const results = [];
  return {
    check(name, ok, detail = '') {
      results.push({ name, ok: !!ok, detail });
      if (!ok) console.log(`FAIL ${title}: ${name} ${detail}`);
    },
    done() {
      const bad = results.filter((r) => !r.ok).length;
      console.log(`${title}: ${results.length - bad}/${results.length} passed`);
      return { title, results };
    },
  };
}
