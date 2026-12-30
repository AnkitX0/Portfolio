// The scene must survive any window size on every quality level. node tests/browser/resize.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, ready, reporter, settle, BASE } from './lib.mjs';

mkdirSync('qa-results', { recursive: true });
const run = async (quality) => {
  const t = reporter(`resize ${quality}`);
  const { browser, page, problems } = await launch('desktop');
  await page.goto(`${BASE}?freeze&quality=${quality}`);
  await ready(page);
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: '.hud{display:none}' });
  for (const [width, height] of [
    [1201, 700],
    [1600, 900],
    [997, 613],
    [1366, 768],
    [800, 1100],
    [412, 915],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    for (const p of [0.02, 0.32, 0.5, 0.7]) {
      await settle(page, p);
      // A black frame compresses to almost nothing.
      const size = (await page.screenshot({ type: 'jpeg', quality: 60 })).length / (width * height);
      t.check(`${width}x${height} at ${p}`, size > 0.012, size.toFixed(4));
    }
  }
  t.check('no errors', problems.length === 0, problems.join('; '));
  await browser.close();
  return t.done();
};
const all = await Promise.all(['high', 'medium', 'low'].map(run));
writeFileSync('qa-results/resize.json', JSON.stringify(all, null, 1));
