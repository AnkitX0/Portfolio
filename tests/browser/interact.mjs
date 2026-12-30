// Regions, keyboard, touch, deep links, menu, fallback and accessibility.
// node tests/browser/interact.mjs <viewport>
import { mkdirSync, writeFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { launch, ready, reporter, settle, swipe, BASE, SUFFIX, VIEWPORTS } from './lib.mjs';

const name = process.argv[2] ?? 'desktop';
const touch = !!VIEWPORTS[name].touch;
const out = `screenshots/final/${name}${SUFFIX}`;
mkdirSync(out, { recursive: true });
mkdirSync('qa-results', { recursive: true });
const t = reporter(`interaction ${name}${SUFFIX}`);
const IDS = ['about', 'projects', 'skills', 'journey', 'now', 'contact'];
const TITLES = ['About', 'Projects', 'Skills', 'Journey', 'Now', 'Contact'];

const axe = async (page, where) => {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  t.check(
    `axe: ${where}`,
    r.violations.length === 0,
    r.violations
      .map(
        (v) =>
          `${v.id} (${v.nodes.length}): ${v.nodes[0].target} ${v.nodes[0].failureSummary?.slice(0, 160)}`,
      )
      .join(' | '),
  );
};
const progress = (page) =>
  page.evaluate(() => scrollY / (document.documentElement.scrollHeight - innerHeight));
const openTitle = (page) =>
  page.evaluate(() => document.querySelector('dialog.panel[open] h2')?.textContent ?? null);

async function regions() {
  const { browser, page, problems } = await launch(name);
  await page.goto(BASE);
  t.check(
    'skip button is there before 3D loads',
    await page.getByRole('button', { name: 'Skip to portfolio' }).isVisible(),
  );
  await ready(page);
  await axe(page, 'cover');
  await page.getByRole('button', { name: 'Skip to portfolio' }).click();
  await page.waitForTimeout(700);
  t.check(
    'skip lands on the first region',
    Math.abs((await progress(page)) - 0.6067) < 0.004,
    String(await progress(page)),
  );
  await axe(page, 'explore');
  const rail = page.getByRole('navigation', { name: 'Regions of Ruinworld' });
  for (const [i, id] of IDS.entries()) {
    const before = await progress(page);
    await rail.getByRole('button', { name: new RegExp(`^${TITLES[i]}`) }).click();
    await page.waitForTimeout(750);
    t.check(`${id} opens with its content`, (await openTitle(page)) === TITLES[i]);
    t.check(`${id} sets the link`, page.url().endsWith(`#${id}`));
    t.check(
      `${id} moves focus to its heading`,
      await page.evaluate(() => document.activeElement?.tagName === 'H2'),
    );
    const clipped = await page.evaluate(() => {
      const b = document.querySelector('.panel-body');
      return b.scrollWidth > b.clientWidth + 1;
    });
    t.check(`${id} content fits its panel`, !clipped);
    await axe(page, `${id} panel`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/panel-${id}.jpg`, type: 'jpeg', quality: 82 });
    if (i % 2) await page.keyboard.press('Escape');
    else await page.getByRole('button', { name: `Close ${TITLES[i]}` }).click();
    await page.waitForTimeout(450);
    t.check(`${id} closes`, (await openTitle(page)) === null && !page.url().includes('#'));
    t.check(
      `${id} returns to the same scroll position`,
      Math.abs((await progress(page)) - before) < 0.0005,
    );
  }
  await settle(page, 1);
  await page.waitForTimeout(1500);
  t.check(
    'all six opened reveals the thank-you',
    await page.getByText('You found the way through.').isVisible(),
  );
  await page.screenshot({ path: `${out}/wormhole.jpg`, type: 'jpeg', quality: 82 });
  await axe(page, 'finale');
  t.check('no errors in region flow', problems.length === 0, problems.join('; '));
  await browser.close();
}

async function keyboardAndMenu() {
  const { browser, page, problems } = await launch(name);
  await page.goto(BASE);
  await ready(page);
  // Keyboard only: reach Skip, activate it, tab to the regions, open one, leave with Escape.
  const seen = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement;
      const s = getComputedStyle(e);
      return {
        text: e.textContent.trim(),
        ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2,
      };
    });
    seen.push(f.text);
    if (f.text) t.check(`focus ring on "${f.text.slice(0, 20)}"`, f.ring);
    if (f.text === 'Skip to portfolio') break;
  }
  t.check('Tab reaches the skip button', seen.at(-1) === 'Skip to portfolio', seen.join(' > '));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  let reached = false;
  for (let i = 0; i < 16 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(
      () =>
        document.activeElement?.textContent === 'Skills' &&
        !!document.activeElement.closest('.rail'),
    );
  }
  t.check('Tab reaches the Skills region', reached);
  await page.waitForTimeout(1500);
  t.check(
    'focusing a region turns the planet to it',
    Math.abs((await progress(page)) - 0.7133) < 0.006,
    String(await progress(page)),
  );
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  t.check('Enter opens the region', (await openTitle(page)) === 'Skills');
  for (let i = 0; i < 45; i++) await page.keyboard.press('Tab');
  t.check(
    'focus stays inside the panel',
    await page.evaluate(
      () => !!document.activeElement.closest('dialog') || document.activeElement === document.body,
    ),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  t.check('Escape closes it', (await openTitle(page)) === null);
  t.check(
    'focus returns to the region button',
    await page.evaluate(() => !!document.activeElement.closest('.rail')),
  );

  // Browser back closes a panel.
  await page.getByRole('button', { name: 'Projects', exact: true }).first().click();
  await page.waitForTimeout(500);
  await page.goBack();
  await page.waitForTimeout(500);
  t.check('Back closes the panel', (await openTitle(page)) === null);

  // Menu from the cover, without disturbing the page.
  await settle(page, 0.04);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.waitForTimeout(350);
  await axe(page, 'menu');
  await page.screenshot({ path: `${out}/menu.jpg`, type: 'jpeg', quality: 82 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  await page
    .locator('dialog.menu')
    .waitFor({ state: 'hidden', timeout: 3000 })
    .catch(() => {});
  t.check('Escape closes the menu', !(await page.locator('dialog.menu').isVisible()));
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page
    .locator('dialog.menu')
    .getByRole('button', { name: /^Journey/ })
    .click();
  await page.waitForTimeout(1700);
  t.check('menu opens a region from the cover', (await openTitle(page)) === 'Journey');
  await page.screenshot({ path: `${out}/panel-from-cover.jpg`, type: 'jpeg', quality: 82 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  t.check('closing returns to the cover', Math.abs((await progress(page)) - 0.04) < 0.001);
  // Skills highlight and prev/next.
  await page.evaluate(() => (location.hash = '#skills'));
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'PostgreSQL' }).click();
  t.check(
    'a skill highlights its projects',
    (await page.locator('.used-in li[data-match]').count()) === 2,
  );
  await page
    .getByRole('button', { name: /Journey/ })
    .last()
    .click();
  await page.waitForTimeout(500);
  t.check('next moves to the following region', (await openTitle(page)) === 'Journey');
  t.check('no errors in keyboard flow', problems.length === 0, problems.join('; '));
  await browser.close();
}

async function planet() {
  const { browser, ctx, page, problems } = await launch(name);
  await page.goto(BASE);
  await ready(page);
  const { width, height } = VIEWPORTS[name];
  if (touch) {
    await swipe(ctx, page, { x: width / 2, y: height * 0.75 }, { x: width / 2, y: height * 0.3 });
    await page.waitForTimeout(700);
    t.check(
      'swiping scrolls the journey',
      (await progress(page)) > 0.01,
      String(await progress(page)),
    );
  } else {
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(900);
    const p = await progress(page);
    t.check('the wheel scrolls the journey', p > 0.03, String(p));
    await page.mouse.wheel(0, -900);
    await page.waitForTimeout(900);
    t.check('and scrolls it back', (await progress(page)) < p);
  }
  await settle(page, 0.713);
  await page.waitForTimeout(500);
  const portrait = width / height < 0.9;
  const x = portrait ? width / 2 : width * 0.69;
  const y = portrait ? height * 0.33 : height * 0.5;
  if (touch) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y, { steps: 4 });
    await page.waitForTimeout(200);
    t.check(
      'hover shows a label',
      (await page.locator('.hover-label[data-on]').textContent())?.includes('Skills'),
    );
    await page.mouse.click(x, y);
  }
  await page.waitForTimeout(900);
  t.check(
    'choosing the planet opens the region facing you',
    (await openTitle(page)) === 'Skills',
    String(await openTitle(page)),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);

  // Drag sideways: the planet spins, the page does not scroll, and no panel opens by accident.
  const before = await progress(page);
  if (touch) await swipe(ctx, page, { x: x + 110, y }, { x: x - 110, y });
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 260, y, { steps: 8 });
    await page.mouse.up();
  }
  await page.waitForTimeout(1300);
  t.check(
    'dragging does not scroll or open anything',
    Math.abs((await progress(page)) - before) < 0.002 && (await openTitle(page)) === null,
  );
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await page.waitForTimeout(900);
  const now = await openTitle(page);
  t.check(
    'dragging turned another region to the front',
    now !== null && now !== 'Skills',
    String(now),
  );
  t.check('no errors in planet flow', problems.length === 0, problems.join('; '));
  await browser.close();
}

async function links() {
  const { browser, page, problems } = await launch(name);
  for (const [i, id] of IDS.entries()) {
    await page.goto('about:blank');
    await page.goto(`${BASE}#${id}`);
    await page.waitForSelector('dialog.panel[open]');
    t.check(`#${id} opens directly`, (await openTitle(page)) === TITLES[i]);
  }
  await ready(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  t.check(
    'closing a deep link lands on that region',
    Math.abs((await progress(page)) - 0.8733) < 0.004,
  );
  t.check('no errors in deep links', problems.length === 0, problems.join('; '));
  await browser.close();
}

async function fallbacks() {
  const a = await launch(name, { reducedMotion: 'reduce' });
  await a.page.goto(BASE);
  await a.page.locator('.plain:visible').waitFor();
  t.check(
    'reduced motion gets the plain page',
    await a.page.getByText('Your device asks for less motion').isVisible(),
  );
  t.check('and never loads the 3D code', (await a.page.locator('canvas').count()) === 0);
  await axe(a.page, 'plain page');
  t.check('plain page has all sections', (await a.page.locator('.plain-section').count()) === 6);
  t.check(
    'plain page fits the screen',
    await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await a.page.screenshot({ path: `${out}/plain.jpg`, type: 'jpeg', quality: 78, fullPage: true });
  await a.page.getByRole('link', { name: 'Projects', exact: true }).click();
  await a.page.waitForTimeout(200);
  t.check(
    'plain navigation jumps to a section',
    await a.page.evaluate(
      () => Math.abs(document.getElementById('projects').getBoundingClientRect().top) < 90,
    ),
  );
  await a.page.getByRole('button', { name: 'Open the 3D version' }).click();
  await ready(a.page);
  t.check('3D can still be opened by choice', (await a.page.locator('canvas').count()) === 1);
  t.check('no errors in reduced motion', a.problems.length === 0, a.problems.join('; '));

  // Losing the graphics context mid-visit.
  await a.page.evaluate(() =>
    document
      .querySelector('canvas')
      .getContext('webgl2')
      .getExtension('WEBGL_lose_context')
      .loseContext(),
  );
  await a.page.waitForTimeout(500);
  t.check(
    'a lost graphics context falls back to the plain page',
    await a.page.getByText('The 3D view stopped responding').isVisible(),
  );
  await a.browser.close();

  const b = await launch(name);
  await b.page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...r) {
      return /webgl/.test(k) ? null : get.call(this, k, ...r);
    };
  });
  await b.page.goto(`${BASE}#journey`);
  await b.page.locator('.plain:visible').waitFor();
  t.check(
    'no WebGL gets the plain page',
    await b.page.getByText('can’t draw the 3D version').isVisible(),
  );
  t.check(
    'and is told no 3D button exists',
    (await b.page.getByRole('button', { name: 'Open the 3D version' }).count()) === 0,
  );
  await b.page.waitForTimeout(300);
  t.check(
    'deep links work there too',
    await b.page.evaluate(
      () => Math.abs(document.getElementById('journey').getBoundingClientRect().top) < 120,
    ),
  );
  await b.page.goto(`${BASE}?view=plain`);
  t.check('?view=plain works', (await b.page.locator('.plain-section').count()) === 6);
  t.check('no errors without WebGL', b.problems.length === 0, b.problems.join('; '));
  await b.browser.close();

  const c = await launch(name, { javaScriptEnabled: false });
  await c.page.goto(BASE);
  t.check(
    'without JavaScript the full text is readable',
    await c.page.getByText('FOR UPDATE SKIP LOCKED').isVisible(),
  );
  await c.browser.close();
}

const flows = { regions, keyboardAndMenu, planet, links, fallbacks };
await Promise.all(
  Object.entries(flows).map(([n, f]) =>
    f().catch((e) => t.check(`${n} flow completed`, false, e.message.slice(0, 400))),
  ),
);
writeFileSync(`qa-results/interaction-${name}${SUFFIX}.json`, JSON.stringify(t.done(), null, 1));
process.exit(0);
