// Puts the complete text portfolio into dist/index.html, for crawlers and visitors without scripts.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { html } = await server.ssrLoadModule('/src/prerender.tsx');
  const file = new URL('../dist/index.html', import.meta.url);
  const page = await readFile(file, 'utf8');
  if (!page.includes('<!--prerender-->')) throw new Error('prerender marker missing');
  await writeFile(file, page.replace('<!--prerender-->', `<div data-prerendered>${html()}</div>`));
  console.log('prerendered text portfolio into dist/index.html');
} finally {
  await server.close();
}
