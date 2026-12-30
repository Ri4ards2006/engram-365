// Rendert Icons und Logos aus assets/logo.svg. Nur nötig, wenn sich das Logo ändert:
//   node scripts/render-assets.cjs   (braucht Playwright mit Chromium)
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const logo = readFileSync(join(root, 'assets/logo.svg'), 'utf8');
const square = logo.replace('rx="112" ', ''); // Betriebssystem schneidet selbst zu
const small = readFileSync(join(root, 'web/public/icon.svg'), 'utf8');
const font = readFileSync(
  join(root, 'web/node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2'),
).toString('base64');

const css = `<style>
@font-face { font-family: A; font-weight: 700; src: url(data:font/woff2;base64,${font}) }
* { margin: 0 } svg { display: block; width: 100%; height: 100% }
.word { height: 100vh; box-sizing: border-box; display: flex; align-items: center; gap: 28px; padding: 0 12px; font: 700 104px A; letter-spacing: -3px }
.word i { flex: none; width: 136px; height: 136px } .word b { opacity: .6 }
.social { height: 100vh; background: #14180d; color: #eef2e0; display: grid; place-content: center; justify-items: center; gap: 28px; font: 700 96px A; letter-spacing: -3px }
.social i { width: 230px; height: 230px } .social p { font-size: 36px; letter-spacing: 0; color: #b4bf97 }
</style>`;
const word = (color) => `<div class="word" style="color:${color}"><i>${logo}</i><span>engram<b>-365</b></span></div>`;

const jobs = [
  ['web/public/icon-192.png', 192, 192, logo],
  ['web/public/icon-512.png', 512, 512, logo],
  ['web/public/icon-maskable.png', 512, 512, `<div style="background:#14180d;padding:52px;box-sizing:border-box;height:100vh">${square}</div>`],
  ['web/public/apple-touch-icon.png', 180, 180, square],
  ['server/winres/icon.png', 256, 256, logo],
  ['server/winres/icon16.png', 16, 16, small],
  ['assets/wordmark-dark.png', 780, 160, word('#eef2e0')],
  ['assets/wordmark-light.png', 780, 160, word('#20260f')],
  ['assets/social-preview.png', 1280, 640, `<div class="social"><i>${logo}</i>engram-365<p>One year. 365 cells. Fill one a day.</p></div>`],
];

(async () => {
  const browser = await chromium.launch();
  for (const [path, width, height, body] of jobs) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(css + body);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(root, path), omitBackground: true });
    await page.close();
  }
  await browser.close();
})();
