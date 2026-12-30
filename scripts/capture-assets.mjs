// Renders the still images used by the plain page and link previews from the real 3D scene.
// Needs `npm run preview` running. Writes PNGs into the folder given as the first argument;
// convert them to public/hero.webp and public/social-preview.jpg.
import { launch, ready, settle, BASE } from '../tests/browser/lib.mjs';

const out = process.argv[2] ?? '.';
const { browser, page } = await launch('desktop');
await page.goto(`${BASE}?freeze&quality=high`);
await ready(page);
await page.waitForTimeout(1600);

await page.setViewportSize({ width: 1600, height: 900 });
await settle(page, 0.873);
await page.addStyleTag({ content: '.hud{display:none}' });
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/hero.png` });

await page.setViewportSize({ width: 1200, height: 630 });
await page.addStyleTag({
  content:
    '.hud{display:block}.hud-header,.skip,.progress-line,.cue,.world-label{display:none!important}.cover-foot{bottom:3rem}',
});
await settle(page, 0);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/social.png` });
await browser.close();
