// Forward and reverse scroll at every 5%. node tests/browser/timeline.mjs <viewport> [out-dir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, ready, reporter, settle, BASE } from './lib.mjs';

const [name = 'desktop', out = `screenshots/final/${name}`] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
mkdirSync('qa-results', { recursive: true });
const { browser, ctx, page, problems } = await launch(name);
const t = reporter(`timeline ${name}`);
await page.goto(`${BASE}?freeze`);
await ready(page);
await page.waitForTimeout(1200);
await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });

const layout = () =>
  page.evaluate(() => {
    const seen = (el) => {
      for (let n = el; n instanceof HTMLElement; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.05)
          return false;
      }
      return true;
    };
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push('page scrolls sideways');
    const boxes = [...document.querySelectorAll('.hud button, .hud a, .hud h1, .hud h2, .hud p')]
      .filter((e) => seen(e) && !e.classList.contains('visually-hidden'))
      .map((e) => ({ e, r: e.getBoundingClientRect(), n: e.textContent.trim().slice(0, 24) }))
      .filter((b) => b.r.width > 2);
    for (const { r, n } of boxes)
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
        issues.push(`off screen: ${n}`);
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        if (a.e.contains(b.e) || b.e.contains(a.e)) return;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 3 && h > 3) issues.push(`overlap: ${a.n} / ${b.n}`);
      }),
    );
    return issues;
  });

const lab = await ctx.newPage();
const compare = (a, b) =>
  lab.evaluate(
    async ([a, b]) => {
      const px = async (s) => {
        const i = new Image();
        i.src = `data:image/jpeg;base64,${s}`;
        await i.decode();
        const c = new OffscreenCanvas(i.width >> 1, i.height >> 1).getContext('2d');
        c.drawImage(i, 0, 0, i.width >> 1, i.height >> 1);
        return c.getImageData(0, 0, i.width >> 1, i.height >> 1).data;
      };
      const [x, y] = [await px(a), await px(b)];
      let sum = 0;
      let changed = 0;
      let light = 0;
      for (let i = 0; i < x.length; i += 4) {
        const d =
          Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
        sum += d;
        light += x[i] + x[i + 1] + x[i + 2];
        if (d > 60) changed++;
      }
      return {
        mean: sum / (x.length * 0.75),
        changed: changed / (x.length / 4),
        light: light / (x.length * 0.75),
      };
    },
    [a, b],
  );

const steps = Array.from({ length: 21 }, (_, i) => i / 20);
const shots = {};
for (const p of steps) {
  await page.bringToFront();
  await settle(page, p);
  const label = `${String(Math.round(p * 100)).padStart(3, '0')}`;
  shots[label] = await page.screenshot({ path: `${out}/${label}.jpg`, type: 'jpeg', quality: 82 });
  const issues = await layout();
  t.check(`layout at ${label}%`, issues.length === 0, issues.join('; '));
}
let worst = 0;
for (const p of [...steps].reverse()) {
  await page.bringToFront();
  await settle(page, p);
  const label = `${String(Math.round(p * 100)).padStart(3, '0')}`;
  const back = await page.screenshot({ type: 'jpeg', quality: 82 });
  const d = await compare(shots[label].toString('base64'), back.toString('base64'));
  worst = Math.max(worst, d.changed);
  t.check(`reverse matches forward at ${label}%`, d.changed < 0.004, JSON.stringify(d));
  t.check(`picture is not blank at ${label}%`, d.light > 3, String(d.light));
}
t.check('no console, page or network errors', problems.length === 0, problems.join('; '));
writeFileSync(
  `qa-results/timeline-${name}.json`,
  JSON.stringify({ ...t.done(), worstChangedShare: worst }, null, 1),
);
console.log(`${name}: worst share of changed pixels ${(worst * 100).toFixed(3)}%`);
await browser.close();
