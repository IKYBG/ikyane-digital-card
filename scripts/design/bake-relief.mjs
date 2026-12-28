// Run from the repo root after changing the SVG material or the outlines.
// Install Playwright separately or set PLAYWRIGHT_MODULE to its index.mjs.
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import ts from 'typescript';
import sharp from 'sharp';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || 'playwright'
);
const source = await readFile('components/qard/OrnamentGeometry.tsx', 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const geometry = {};
new Function('require', 'exports', code)(
  createRequire(import.meta.url),
  geometry,
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage();
  const dir = 'lib/qard/ornament-data/';
  const output = 'public/relief/v1/';
  await mkdir(output, { recursive: true });
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.json')) continue;
    const { outline } = JSON.parse(await readFile(dir + file, 'utf8'));
    // Separate diffuse light, reflection and shadow in R,G,B. Each channel
    // uses the same contour, photo mask and light as the live vector.
    const body = renderToStaticMarkup(
      createElement(
        'svg',
        null,
        createElement(geometry.OrnamentGeometry, {
          id: 'frame',
          outline,
          thumbnail: false,
          bannerDepth: 180,
        }),
      ),
    )
      .slice(5, -6)
      .replaceAll('var(--metal-light)', '#0f0')
      .replaceAll('var(--metal-shadow)', '#00f')
      .replace(/var\(--(?:metal-body|ornament-2|ornament-4)\)/g, '#f00');
    const base64 = await page.evaluate(async (body) => {
      const c = document.createElement('canvas');
      c.width = 1248;
      c.height = 2304;
      const image = new Image();
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="1248" height="2304" viewBox="-36 -52 432 624" preserveAspectRatio="none">' +
        body +
        '</svg>';
      image.src = URL.createObjectURL(
        new Blob([svg], { type: 'image/svg+xml' }),
      );
      await image.decode();
      c.getContext('2d').drawImage(image, 0, 0);
      URL.revokeObjectURL(image.src);
      return c.toDataURL().split(',')[1];
    }, body);
    const out = output + file.replace('.json', '.webp');
    const result = await sharp(Buffer.from(base64, 'base64'))
      .webp({ lossless: true, effort: 5 })
      .toFile(out);
    console.log(out, result.size);
  }
} finally {
  await browser.close();
}
