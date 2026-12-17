/**
 * Paints every sprite, portrait and background from `src/art/*` and writes the results to
 * `public/art/*.webp`.  Run `npm run art:bake` after changing a painter; pass name prefixes to
 * bake a subset, e.g. `npm run art:bake -- hero- umbra`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const OUT = path.join(process.cwd(), 'public', 'art');
const only = process.argv.slice(2);

const server = await createServer({ server: { port: 5188, hmr: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? 'http://localhost:5188/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[page]', e.message));
  await page.route('**/bake.html', (r) => r.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto(`${base}bake.html`);
  const names = (await page.evaluate(`import('/src/art/bake.ts').then((m) => Object.keys(m.JOBS))`)) as string[];
  const manifest = (await page.evaluate(`import('/src/art/bake.ts').then((m) => m.manifest())`)) as string;
  fs.writeFileSync(path.join(process.cwd(), 'src', 'art', 'manifest.ts'), manifest);
  fs.mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const name of names) {
    if (only.length > 0 && !only.some((p) => name.startsWith(p))) continue;
    const url = (await page.evaluate(`import('/src/art/bake.ts').then((m) => m.bake(${JSON.stringify(name)}))`)) as string;
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(OUT, `${name}.webp`), bytes);
    total += bytes.length;
    console.log(`${name.padEnd(24)} ${(bytes.length / 1024).toFixed(0)} KB`);
  }
  console.log(`Total ${(total / 1024 / 1024).toFixed(2)} MB`);
} finally {
  await browser.close();
  await server.close();
}
