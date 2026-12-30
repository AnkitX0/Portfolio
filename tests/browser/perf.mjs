// Load size, frame rate and leak check. Run it alone: anything else on the GPU skews the numbers.
// node tests/browser/perf.mjs <case>   cases: size, desktop, tiers, phone, leak
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { launch, ready, settle, BASE } from './lib.mjs';

mkdirSync('qa-results', { recursive: true });
const file = 'qa-results/perf.json';
const save = (k, v) => {
  const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  all[k] = v;
  writeFileSync(file, JSON.stringify(all, null, 1));
  console.log(k, JSON.stringify(v));
};
const GPU = (page) =>
  page.evaluate(() => {
    const g = document.querySelector('canvas').getContext('webgl2');
    return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  });
/** Frame statistics over `ms`; with `scroll`, sweeps the page between two progress values. */
const frames = (page, ms, scroll = null) =>
  page.evaluate(
    async ([ms, scroll]) => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const t = [];
      const t0 = performance.now();
      await new Promise((done) => {
        const f = (now) => {
          t.push(now);
          const k = (performance.now() - t0) / ms;
          if (scroll) scrollTo(0, max * (scroll[0] + (scroll[1] - scroll[0]) * Math.min(1, k)));
          if (k < 1) requestAnimationFrame(f);
          else done();
        };
        requestAnimationFrame(f);
      });
      const d = t
        .slice(1)
        .map((x, i) => x - t[i])
        .sort((a, b) => a - b);
      const at = (q) => +d[Math.floor((d.length - 1) * q)].toFixed(1);
      return {
        fps: +((1000 * d.length) / (t.at(-1) - t[0])).toFixed(1),
        medianMs: at(0.5),
        p95Ms: at(0.95),
        worstMs: at(1),
      };
    },
    [ms, scroll],
  );

const cases = {
  async size() {
    for (const [name, path] of [
      ['3d', ''],
      ['plain', '?view=plain'],
    ]) {
      const { browser, ctx, page } = await launch('desktop');
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      const urls = {};
      const got = [];
      cdp.on('Network.responseReceived', (e) => (urls[e.requestId] = e.response.url));
      cdp.on('Network.loadingFinished', (e) => got.push([urls[e.requestId], e.encodedDataLength]));
      const t = Date.now();
      await page.goto(BASE + path);
      if (name === '3d') await ready(page);
      const readyMs = Date.now() - t;
      await page.waitForTimeout(1000);
      const timing = await page.evaluate(() => ({
        fcpMs: Math.round(
          performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1,
        ),
      }));
      got.sort((a, b) => b[1] - a[1]);
      save(`size-${name}`, {
        totalKB: Math.round(got.reduce((s, g) => s + g[1], 0) / 1024),
        requests: got.length,
        ...timing,
        ...(name === '3d' ? { sceneReadyMs: readyMs } : {}),
        largest: got
          .slice(0, 5)
          .map(([u, b]) => `${u?.split('/').pop() || 'index.html'} ${Math.round(b / 1024)} KB`),
      });
      await browser.close();
    }
  },
  async desktop() {
    const { browser, page } = await launch('desktop');
    await page.goto(BASE);
    await ready(page);
    await page.waitForTimeout(2500);
    const r = {
      gpu: await GPU(page),
      tier: await page.evaluate(() => document.documentElement.dataset.quality),
    };
    r.idleCover = await frames(page, 4000);
    r.scrollWhole = await frames(page, 12000, [0, 1]);
    r.scrollBack = await frames(page, 6000, [1, 0.45]);
    await settle(page, 0.713);
    r.idleExplore = await frames(page, 4000);
    await page
      .locator('.rail')
      .getByRole('button', { name: /^Projects/ })
      .click();
    r.openPanel = await frames(page, 4000);
    save('desktop-60hz', r);
    await browser.close();
  },
  /** Every quality level forced on this machine, at the display's 60 Hz cap. */
  async tiers() {
    for (const q of ['high', 'medium', 'low']) {
      const { browser, page } = await launch('desktop');
      await page.goto(`${BASE}?freeze&quality=${q}`);
      await ready(page);
      await page.waitForTimeout(1200);
      const r = {};
      for (const p of [0, 0.34, 0.5, 0.713]) {
        await settle(page, p);
        r[`at ${p}`] = await frames(page, 1500);
      }
      save(`tier-${q}`, r);
      await browser.close();
    }
  },
  async phone() {
    const { browser, ctx, page } = await launch('phone', { deviceScaleFactor: 3 });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(BASE);
    await ready(page);
    await page.waitForTimeout(2500);
    save('phone-emulated-4x-cpu', {
      note: 'Emulated viewport and CPU throttling only. The GPU is still this laptop, so this is not proof of phone performance.',
      tier: await page.evaluate(() => document.documentElement.dataset.quality),
      canvas: await page.evaluate(() => [
        document.querySelector('canvas').width,
        document.querySelector('canvas').height,
      ]),
      idleCover: await frames(page, 4000),
      scrollWhole: await frames(page, 12000, [0, 1]),
    });
    await browser.close();
  },
  async leak() {
    const { browser, ctx, page } = await launch('desktop');
    const cdp = await ctx.newCDPSession(page);
    await page.goto(`${BASE}?qa`);
    await ready(page);
    await settle(page, 0.66);
    const read = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const gl = await page.evaluate(() => ({
        ...window.__gl.info.memory,
        programs: window.__gl.info.programs.length,
      }));
      return { heapMB: +(usedSize / 1048576).toFixed(1), ...gl };
    };
    const cycle = async () => {
      await page.evaluate(() => document.querySelector('.region-caption button').click());
      await page.waitForTimeout(700);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(700);
    };
    for (let i = 0; i < 3; i++) await cycle();
    const before = await read();
    for (let i = 0; i < 20; i++) await cycle();
    save('leak-20-open-close', { before, after: await read() });
    await browser.close();
  },
};
for (const c of process.argv.slice(2)) await cases[c]();
