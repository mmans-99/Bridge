// Builds the Call Bridge app into dist/:
//   index.html             the whole game in one self-contained page
//   manifest.webmanifest   lets phones install Call Bridge on the home screen
//   sw.js                  service worker for offline play
//   icons/                 app icons
//   music/                 theme music files (cached separately by sw.js)
//   cards/                 picture card themes (cached separately by sw.js)
// Mirrors the mmans-99/pubby build pipeline.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const pwa = join(root, 'src/pwa');

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const appVersion = pkg.version;

const result = await build({
  entryPoints: [join(root, 'src/main.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  loader: { '.md': 'text', '.mp3': 'binary' },
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  write: false,
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const FONTS = [
  ['Fraunces', 'fraunces-latin-wght-normal.woff2', '100 900', 'normal'],
  ['Fraunces', 'fraunces-latin-wght-italic.woff2', '100 900', 'italic'],
  ['Figtree', 'figtree-latin-wght-normal.woff2', '300 900', 'normal'],
  ['Bricolage Grotesque', 'bricolage-grotesque-latin-wght-normal.woff2', '200 800', 'normal'],
  ['Josefin Sans', 'josefin-sans-latin-wght-normal.woff2', '100 700', 'normal'],
  ['Alfa Slab One', 'alfa-slab-one-latin-400-normal.woff2', '400', 'normal'],
  ['Limelight', 'limelight-latin-400-normal.woff2', '400', 'normal'],
  ['Righteous', 'righteous-latin-400-normal.woff2', '400', 'normal'],
  ['Outfit', 'outfit-latin-wght-normal.woff2', '100 900', 'normal'],
  ['Archivo Black', 'archivo-black-latin-400-normal.woff2', '400', 'normal'],
  ['Space Grotesk', 'space-grotesk-latin-wght-normal.woff2', '300 700', 'normal'],
  ['Bangers', 'bangers-subset.woff2', '400', 'normal'],
];
const fontRules = FONTS.map(([family, file, weight, style]) => {
  const b64 = readFileSync(join(root, 'src/ui/fonts', file)).toString('base64');
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
}).join('\n');

const baseCss = readFileSync(join(root, 'src/ui/styles.css'), 'utf8').replace('/*FONTS*/', () => fontRules);
const bridgeCss = readFileSync(join(root, 'src/ui/bridge.css'), 'utf8');
const css = `${baseCss}\n${bridgeCss}`;
const html = readFileSync(join(root, 'src/index.html'), 'utf8')
  .replace('/*STYLES*/', () => css)
  .replace('/*BUNDLE*/', () => js);

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'icons'), { recursive: true });
writeFileSync(join(dist, 'index.html'), html);

const icons = ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
for (const f of icons) copyFileSync(join(pwa, f), join(dist, 'icons', f));
copyFileSync(join(pwa, 'manifest.webmanifest'), join(dist, 'manifest.webmanifest'));
cpSync(join(pwa, 'music'), join(dist, 'music'), { recursive: true });
cpSync(join(pwa, 'cards'), join(dist, 'cards'), { recursive: true });

const shell = ['./', 'manifest.webmanifest', ...icons.map((f) => `icons/${f}`)];
const hash = createHash('sha256');
hash.update(html);
hash.update(readFileSync(join(dist, 'manifest.webmanifest')));
for (const f of icons) hash.update(readFileSync(join(dist, 'icons', f)));
const version = hash.digest('hex').slice(0, 12);

const sw = readFileSync(join(pwa, 'sw.js'), 'utf8')
  .replace("'__VERSION__'", () => JSON.stringify(version))
  .replace('__SHELL__', () => JSON.stringify(shell));
writeFileSync(join(dist, 'sw.js'), sw);

console.log(`Call Bridge v${appVersion}. dist/ written: index.html (${(html.length / 1024).toFixed(1)} KB), sw.js, manifest, ${icons.length} icons; version ${version}`);
