import sharp from 'sharp';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Diagnostic comparisons only. No tolerance, hidden masks or automatic "pixel perfect" claim.
export async function compare(config, output) {
  if (!config.case || !config.revision || !config.dataset || !config.regions?.length)
    throw new Error('Specify case, revision, dataset and component regions.');
  if (!(typeof config.frame === 'string' && config.frame.trim()) && !Number.isFinite(config.frame))
    throw new Error('Specify an explicit animation frame or named settled state.');
  const { web, ios } = config;
  if (ios?.capture !== 'simulator' && ios?.capture !== 'physical-device')
    throw new Error('An actual iOS capture is required; a browser is not an iOS capture.');
  for (const capture of [web, ios]) {
    if (!capture || capture.revision !== config.revision || capture.dataset !== config.dataset)
      throw new Error('Both captures must use the same revision and dataset.');
    if (!Number.isFinite(capture.scale) || capture.scale <= 0 || !capture.crop)
      throw new Error('Explicit pixel scale and system-area crop required.');
    if (capture.frame !== config.frame) throw new Error('Animation frames differ.');
  }
  async function normalise(capture) {
    const { left, top, width, height } = capture.crop;
    if (![left, top, width, height].every(Number.isInteger) || width <= 0 || height <= 0)
      throw new Error('Crop must contain integer physical pixels.');
    const w = width / capture.scale, h = height / capture.scale;
    if (!Number.isInteger(w) || !Number.isInteger(h)) throw new Error('Crop does not map to complete CSS pixels.');
    return sharp(capture.path).extract({ left, top, width, height }).resize(w, h, { kernel: 'lanczos3' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  }
  const [a, b] = await Promise.all([normalise(web), normalise(ios)]);
  const { width, height, channels } = a.info;
  if (width !== b.info.width || height !== b.info.height || channels !== b.info.channels)
    throw new Error('Normalised viewports differ; no automatic stretching is allowed.');
  const pixels = width * height, diff = Buffer.alloc(pixels * 3);
  const mask = new Uint8Array(pixels);
  let changed = 0, absolute = 0;
  for (let p = 0; p < pixels; p++) {
    let delta = 0;
    for (let c = 0; c < 3; c++) { const d = Math.abs(a.data[p*3+c] - b.data[p*3+c]); absolute += d; delta = Math.max(delta, d); }
    if (delta) { changed++; mask[p] = 1; diff[p*3] = 255; diff[p*3+2] = delta; }
  }
  const regions = config.regions.map(({ name, category, x, y, width: w, height: h }) => {
    if (!name || !category || ![x,y,w,h].every(Number.isInteger) || x < 0 || y < 0 || w <= 0 || h <= 0 || x+w > width || y+h > height)
      throw new Error('A region is invalid or outside the image.');
    let count = 0;
    for (let py=y; py<y+h; py++) for (let px=x; px<x+w; px++) count += mask[py*width+px];
    return { name, category, changedPixels: count, pixels: w*h, changedRatio: count/(w*h) };
  });
  await mkdir(output, { recursive: true });
  const png = data => sharp(data, { raw: { width, height, channels: 3 } });
  await Promise.all([
    png(a.data).png().toFile(path.join(output, 'web-normalised.png')),
    png(b.data).png().toFile(path.join(output, 'ios-normalised.png')),
    png(diff).png().toFile(path.join(output, 'difference.png')),
    sharp({ create: { width: width*2, height, channels: 3, background: '#fff' } }).composite([
      { input: await png(a.data).png().toBuffer(), left: 0, top: 0 },
      { input: await png(b.data).png().toBuffer(), left: width, top: 0 },
    ]).png().toFile(path.join(output, 'side-by-side.png')),
  ]);
  for (const opacity of [0.25, 0.5, 0.75]) {
    const blend = Buffer.from(a.data.map((v, i) => Math.round(v*(1-opacity)+b.data[i]*opacity)));
    await png(blend).png().toFile(path.join(output, `overlay-${opacity}.png`));
  }
  const report = {
    case: config.case, revision: config.revision, dataset: config.dataset, frame: config.frame,
    width, height, changedPixels: changed, totalPixels: pixels, changedRatio: changed/pixels,
    meanAbsoluteChannelDifference: absolute/(pixels*3), regions,
    conclusion: changed === 0 ? 'Identical pixels for this capture pair only.' : 'Differences require component-level inspection; no automatic approval.',
    limitations: 'Antialiasing and geometry are not automatically distinguished. Animation continuity, functionality and capture provenance require separate verification.',
  };
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  await writeFile(path.join(output, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Qard — comparaison</title><style>body{font:16px system-ui;margin:32px;background:#eee}img{max-width:100%;height:auto}section{margin:32px 0}</style><h1>Comparaison Web / iOS</h1><p>Diagnostic, pas certification de fidélité.</p>'+['side-by-side','difference','overlay-0.25','overlay-0.5','overlay-0.75'].map(name=>`<section><h2>${name}</h2><img src="${name}.png" alt="${name}"></section>`).join(''));
  return report;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2] || !process.argv[3]) throw new Error('Usage: node scripts/ios/compare.mjs pair.json output-directory');
    const configPath = path.resolve(process.argv[2]);
    const config = JSON.parse(await readFile(configPath, 'utf8'));
    for (const capture of [config.web, config.ios]) capture.path = path.resolve(path.dirname(configPath), capture.path);
    const result = await compare(config, path.resolve(process.argv[3]));
    console.log(JSON.stringify(result, null, 2));
    if (result.changedPixels) process.exitCode = 2;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
