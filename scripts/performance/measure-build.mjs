// Run after `npm run build`. Measures emitted production code, not device FPS.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';
const measure = (files, prefix = '.next/') => {
  const unique = [...new Set(files)];
  return unique.reduce((result, file) => {
    const bytes = readFileSync(prefix + file);
    result.bytes += bytes.length;
    result.gzipBytes += gzipSync(bytes).length;
    return result;
  }, { bytes: 0, gzipBytes: 0, files: unique });
};
const routes = Object.fromEntries(['index', 'login', 'signup'].map(route => {
  const html = readFileSync(`.next/server/app/${route}.html`, 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="\/_next\/([^"?]+)[^"]*"[^>]*>/g)]
    .filter(match => !/\bnomodule\b/i.test(match[0])).map(match => match[1]);
  return [route === 'index' ? '/' : `/${route}`, measure(scripts)];
}));
const context = { globalThis: {} };
runInNewContext(readFileSync('.next/server/app/page_client-reference-manifest.js', 'utf8'), context);
const manifest = Object.values(context.globalThis.__RSC_MANIFEST)[0];
const provider = Object.entries(manifest.clientModules).find(([name]) => name.endsWith('/components/qard/MotionProvider.tsx'))[1];
const globalMotion = measure(provider.chunks.filter(chunk => chunk.endsWith('.js')));
const fonts = Object.fromEntries(['ttf', 'woff2'].map(extension => [extension,
  measure(readdirSync('public/fonts').filter(file => file.endsWith(`.${extension}`)), 'public/fonts/'),
]));
console.log(JSON.stringify({ note: 'Raw emitted bytes and local gzip estimate; no CPU/FPS or cold-network claim. Legacy nomodule scripts excluded.', routes, globalMotion, fonts }, null, 2));
