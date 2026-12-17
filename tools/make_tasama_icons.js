// Draws the start screen's home-screen icons (the Tasama logo in cream and gold on brand green) into
// launcher/brand/icons/ from launcher/brand/logo-tasama-cream.svg. Rerun after tools/make_tasama_logo.py:
//
//     node tools/make_tasama_icons.js
//
// Needs Playwright with Chromium.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const BRAND = path.join(__dirname, '..', 'launcher', 'brand');
const OUT = path.join(BRAND, 'icons');
const LOGO = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(BRAND, 'logo-tasama-cream.svg')).toString('base64');
const ICONS = [
  // name, size, logo width as a share of the icon, rounded corners
  ['icon-192.png', 192, 0.82, true],
  ['icon-512.png', 512, 0.82, true],
  ['icon-maskable-512.png', 512, 0.66, false],   // maskable: keep the logo inside the central safe circle
  ['apple-touch-icon.png', 180, 0.8, false],
  ['favicon.png', 64, 0.92, true],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, size, share, rounded] of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">
      <div style="width:${size}px;height:${size}px;display:grid;place-items:center;background:#1f5c3f;border-radius:${rounded ? size * 0.22 : 0}px">
      <img src="${LOGO}" style="width:${size * share}px;height:auto"></div></body></html>`);
    await page.waitForFunction(() => document.images[0].complete);
    await page.screenshot({ path: path.join(OUT, name), omitBackground: true });
    console.log(name);
  }
  await browser.close();
})();
