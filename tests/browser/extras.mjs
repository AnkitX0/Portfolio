// Companions, sound loading and the hosted base path. node tests/browser/extras.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, ready, reporter, settle, BASE } from './lib.mjs';

mkdirSync('qa-results', { recursive: true });
const t = reporter('extras');
const { browser, page, problems } = await launch('desktop');
const requests = [];
page.on('request', (r) => requests.push(r.url()));
await page.goto(`${BASE}?qa`);
await ready(page);

t.check('no sound code before it is asked for', !requests.some((u) => /synth/.test(u)));
await page.getByRole('button', { name: /^Sound/ }).click();
await page.waitForTimeout(500);
t.check(
  'sound code loads when switched on',
  requests.some((u) => /synth/.test(u)),
);
t.check(
  'the button says sound is on',
  await page.getByRole('button', { name: 'Sound on' }).isVisible(),
);
await settle(page, 0.45); // crosses the impact, so the boom plays
await page.getByRole('button', { name: /^Sound/ }).click();

await settle(page, 0.713);
await page.waitForTimeout(2500);
const where = (id) =>
  page.evaluate((id) => {
    const c = window.__targets[id];
    const v = c.position.clone().project(window.__camera);
    return {
      x: ((v.x + 1) / 2) * innerWidth,
      y: ((1 - v.y) / 2) * innerHeight,
      poke: c.poke,
      r: c.radius,
    };
  }, id);
const astro = await where('astronaut');
await page.mouse.move(astro.x, astro.y, { steps: 3 });
await page.waitForTimeout(200);
t.check(
  'hovering the astronaut makes it wave',
  (await where('astronaut')).poke > 0,
  JSON.stringify(astro),
);

// Glitch drifts, so follow it for a few tries.
let spun = false;
for (let i = 0; i < 6 && !spun; i++) {
  const g = await where('glitch');
  await page.mouse.click(g.x, g.y);
  await page.waitForTimeout(150);
  spun = (await where('glitch')).poke > 0;
}
t.check('clicking Glitch makes it spin', spun);
t.check('and opens nothing', !page.url().includes('#'));

// At every scene, Glitch must stay off the words.
const clear = [];
for (const p of [0.02, 0.2, 0.36, 0.5, 0.62, 0.82, 0.99]) {
  await settle(page, p);
  for (let k = 0; k < 3; k++) {
    await page.waitForTimeout(900);
    const g = await where('glitch');
    const hit = await page.evaluate(({ x, y }) => {
      const seen = (e) => {
        for (let n = e; n instanceof HTMLElement; n = n.parentElement) {
          const s = getComputedStyle(n);
          if (s.visibility === 'hidden' || Number(s.opacity) < 0.3) return false;
        }
        return true;
      };
      return [
        ...document.querySelectorAll('.hud h1 span span, .hud h2, .hud p, .hud button, .hud a'),
      ]
        .filter(seen)
        .filter((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return [...range.getClientRects()].some(
            (r) => x + 34 > r.left && x - 34 < r.right && y + 34 > r.top && y - 34 < r.bottom,
          );
        })
        .map((e) => e.textContent.trim().slice(0, 20));
    }, g);
    if (hit.length) clear.push(`${p}: ${hit.join(', ')}`);
  }
}
t.check('Glitch never sits behind text', clear.length === 0, clear.join(' | '));
t.check(
  'every file comes from the site itself, under /Portfolio/',
  requests.every((u) => u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')),
  requests.filter((u) => !u.startsWith(BASE)).join(' '),
);
t.check('no errors', problems.length === 0, problems.join('; '));
writeFileSync('qa-results/extras.json', JSON.stringify(t.done(), null, 1));
await browser.close();
