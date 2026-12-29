#!/usr/bin/env node
// ------------------------------------------------------------------
// Makes the pictures for the help pages (launcher/help/help.js):
//   launcher/help/img/<app>-<step>-<ar|en>.webp
// Each picture is the real screen in light mode, with the part the step talks about ringed in gold.
//
//   python viewer/build_pages.py            (once, so the reader has its pages)
//   python serve_site.py 8765 --no-browser  (in another terminal)
//   node tools/make_help_shots.js [http://localhost:8765] [app ...]
//
// Run it again for an app after changing that app's screen. The weather forecast is a fixed sample
// (no internet needed); live TV and radio show their buttons only. Uses the pre-installed Playwright.
// ------------------------------------------------------------------
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const BASE = (args[0] && /^https?:/.test(args[0]) ? args.shift() : 'http://localhost:8765').replace(/\/$/, '');
const ONLY = args;
const OUT = path.join(__dirname, '..', 'launcher', 'help', 'img');
const VIEW = { width: 600, height: 960 };
const OUT_W = 720;                     // picture width in pixels (shown at most 560 px wide in the help)
// A fixed moment, so every run looks the same: 18 Dec 2026, 10:20 in Riyadh.
const NOW = new Date('2026-12-18T07:20:00Z');

// ---- A sample weather forecast for Riyadh (Open-Meteo's format) ----
function sampleWeather(url) {
  const tz = 3 * 3600, day0 = Date.UTC(2026, 11, 18) / 1000 - tz;
  const hours = Array.from({ length: 168 }, (_, i) => day0 + i * 3600);
  const tempAt = (t) => { const h = ((t - day0) / 3600) % 24; return 14 + 9 * Math.sin(((h - 9) / 24) * 2 * Math.PI); };
  const codes = [0, 1, 2, 1, 0, 3, 61];
  const q = new URL(url).searchParams;
  return {
    latitude: +q.get('latitude'), longitude: +q.get('longitude'), elevation: 612, timezone: 'Asia/Riyadh',
    current: { time: NOW.getTime() / 1000, temperature_2m: 17.6, apparent_temperature: 16.4, relative_humidity_2m: 38, weather_code: 1, wind_speed_10m: 12.4, wind_direction_10m: 330, is_day: 1 },
    hourly: {
      time: hours, temperature_2m: hours.map(tempAt), weather_code: hours.map((t, i) => codes[Math.floor(i / 24)] || 0),
      precipitation_probability: hours.map((t, i) => (i >= 144 ? 40 : 0)), is_day: hours.map((t) => { const h = ((t - day0) / 3600) % 24; return h >= 7 && h < 17 ? 1 : 0; }),
    },
    daily: {
      time: Array.from({ length: 7 }, (_, i) => day0 + i * 86400), weather_code: codes,
      temperature_2m_max: [23, 24, 22, 21, 23, 20, 18], temperature_2m_min: [10, 11, 12, 10, 9, 12, 11],
      precipitation_probability_max: [0, 0, 5, 0, 0, 10, 40], uv_index_max: [5.1, 5.3, 4.8, 5, 5.2, 4.1, 3],
      sunrise: Array.from({ length: 7 }, (_, i) => day0 + i * 86400 + 6 * 3600 + 34 * 60), sunset: Array.from({ length: 7 }, (_, i) => day0 + i * 86400 + 17 * 3600 + 6 * 60),
    },
  };
}

const wait = (p, ms = 400) => p.waitForTimeout(ms);
// Long press (the reader opens an ayah's tafsir this way).
async function longPress(p, sel) {
  const b = await p.locator(sel).first().boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down(); await wait(p, 750); await p.mouse.up();
}

// ---- What each step shows: how to get there (go), what to ring in gold (ring), and what to keep (area) ----
// area: 'full' = the whole screen, or a selector; the picture is cut to it (with the ring inside).
const APPS = {
  quran: {
    url: '/quran/#page=50',
    steps: [
      { ring: ['#prev-btn', '#next-btn'], area: 'full' },
      { go: async (p) => { await p.click('#menu-btn'); await wait(p, 700); }, ring: ['#drawer'], area: 'full', after: async (p) => { await p.keyboard.press('Escape'); await wait(p); } },
      { go: async (p) => { await longPress(p, '.swiper-slide-active .ayahPolygon >> nth=4'); await wait(p, 1200); }, ring: ['#ayah-sheet'], area: 'full', after: async (p) => { await p.keyboard.press('Escape'); await wait(p); } },
      // Listening: the recitation is faked (no sound files needed): every ayah file is an empty answer and
      // playing is a no-op, so the player bar shows "playing" with the second ayah lit in gold.
      { go: async (p) => {
        await p.evaluate(() => { localStorage.setItem('quran.recite.chosen', '1'); HTMLMediaElement.prototype.play = () => Promise.resolve(); });
        await p.click('#listen-btn'); await wait(p, 500); await p.click('#pl-next'); await wait(p, 400); await p.click('#pl-next'); await wait(p, 800);
      }, ring: ['#listen-btn', '#player'], area: 'full', after: async (p) => { await p.click('#pl-stop'); await wait(p); } },
      { go: async (p) => { await p.click('#search-btn'); await wait(p, 500); await p.fill('#search-input', 'الصبر'); await wait(p, 1200); }, ring: ['#search-panel'], area: 'full', after: async (p) => { await p.keyboard.press('Escape'); await wait(p); } },
      { ring: ['#bookmark-btn'], area: { top: 0, height: 330 } },
      { ring: ['#full-btn'], area: { top: 0, height: 330 } },
    ],
  },
  hadith: {
    url: '/hadith/',
    pre: async (p) => { await p.evaluate(() => localStorage.setItem('hadith.section', 'nawawi')); },
    steps: [
      { ring: ['#sections'], area: { top: 0, height: 380 } },
      { go: async (p) => { await p.locator('#jump').scrollIntoViewIfNeeded(); }, ring: ['#jump'], area: '#jump', pad: 120 },
      { go: async (p) => { await p.locator('#cards > *').first().scrollIntoViewIfNeeded(); const tr = p.locator('#cards .tr-btn').first(); if (await tr.count()) { await tr.click(); await wait(p); } }, ring: ['#cards > * >> nth=0'], area: '#cards > * >> nth=0', pad: 20, max: 900 },
      { go: async (p) => { await p.evaluate(() => document.getElementById('content').scrollTo(0, 0)); await p.locator('#sections button').last().click(); await wait(p, 2500); }, ring: ['#sections button >> nth=-1', '#cards'], area: 'full' },
    ],
  },
  notes: {
    url: '/notes/',
    // One sample note already in the list (with none, the Notebook opens a new blank note by itself).
    pre: async (p, lang) => {
      await p.evaluate((l) => {
        for (const k of Object.keys(localStorage)) if (k.startsWith('notes.')) localStorage.removeItem(k);
        const t = Date.UTC(2026, 11, 15, 17), title = l === 'ar' ? 'دروس رمضان' : 'Ramadan lessons';
        const text = l === 'ar' ? 'فضل الصيام وآدابه' : 'The virtues of fasting';
        localStorage.setItem('notes.n.sample', JSON.stringify({ id: 'sample', title, html: `<p>${text}</p>`, text, created: t, updated: t }));
      }, lang);
    },
    steps: [
      { ring: ['#new-btn'], area: { top: 0, height: 360 } },
      { go: async (p, lang) => {
          await p.click('#new-btn'); await wait(p);
          await p.fill('#note-title', lang === 'ar' ? 'آية الكرسي' : 'Ayat al-Kursi');
          await p.click('#editor'); await p.keyboard.type(lang === 'ar' ? 'أعظم آية في كتاب الله.' : 'The greatest ayah in the Book of Allah.'); await p.keyboard.press('Enter');
          await p.keyboard.type('@2:255'); await wait(p, 700);
        }, ring: ['#pop', '#tools .tool[data-cmd="ayah"]'], area: { top: 0, height: 560 } },
      { go: async (p) => { await p.keyboard.press('Enter'); await wait(p, 900); await p.click('#editor .q-card .card-btn[data-act="trans"]'); await wait(p, 900); },
        ring: ['#editor .q-card .card-btns'], area: '#editor .q-card', pad: 40, max: 900 },
      { go: async (p) => { await p.evaluate(() => document.getElementById('sheet-scroll').scrollTo(0, 0)); await p.click('#tools .tool[data-cmd="honor"]'); await wait(p, 500); },
        ring: ['#tools .tool[data-cmd="ayah"]', '#tools .tool[data-cmd="hadith"]', '#tools .tool[data-cmd="honor"]'], area: 'full', after: async (p) => { await p.keyboard.press('Escape'); await wait(p); } },
      { go: async (p) => { await p.click('#tools .tool[data-cmd="back"]'); await wait(p, 500); }, ring: ['#find'], area: { top: 0, height: 520 } },
    ],
  },
  prayer: {
    url: '/prayer/',
    steps: [
      { ring: ['#today-list'], area: 'full' },
      { go: async (p) => { await p.click('#view-month'); await wait(p, 600); }, ring: ['#view-day', '#view-month', '#view-qibla'], area: 'full', after: async (p) => { await p.click('#view-day'); await wait(p); } },
      { go: async (p) => { await p.click('#settings-btn'); await wait(p, 600); await p.click('#tab-location'); await wait(p); }, ring: ['#pane-location'], area: 'full' },
      { go: async (p) => { await p.click('#tab-method'); await wait(p); }, ring: ['#pane-method'], area: 'full', after: async (p) => { await p.click('#settings-close'); await wait(p); } },
      { go: async (p) => { await p.click('#alerts-btn'); await wait(p, 600); }, ring: ['#alerts-btn', '#alert-list'], area: 'full', after: async (p) => { await p.click('#settings-close'); await wait(p); } },
    ],
  },
  calendar: {
    url: '/calendar/',
    steps: [
      { go: async (p) => { await p.click('#tab-month'); await wait(p); }, ring: ['.month-head', '#today-btn'], area: '.month-card', pad: 16 },
      { go: async (p) => { await p.locator('#grid > *').nth(12).click(); await wait(p); }, ring: ['#basis', '#day-card'], area: 'full' },
      { go: async (p) => { await p.click('#tab-moon'); await wait(p, 800); }, ring: ['.moon-card'], area: 'full' },
      { go: async (p) => { await p.click('#tab-convert'); await wait(p, 500); }, ring: ['.conv-card'], area: '.conv-card', pad: 60 },
    ],
  },
  live: {
    url: '/radio/',
    steps: [
      { ring: ['#tab-video', '#tab-audio'], area: { top: 0, height: 420 } },
      { go: async (p) => { await p.click('#tab-video'); await wait(p); }, ring: ['#channels'], area: 'full' },
      { go: async (p) => { await p.click('#tab-audio'); await wait(p); }, ring: ['#stations > * >> nth=0'], area: 'full' },
    ],
  },
  weather: {
    url: '/weather/',
    steps: [
      { ring: ['#now'], area: '#now', pad: 70, max: 900 },
      { go: async (p) => { await p.locator('#hours-card').scrollIntoViewIfNeeded(); }, ring: ['#hours-card', '#days-card'], area: 'full' },
      { go: async (p) => { await p.evaluate(() => document.querySelector('.content, main').scrollTo(0, 0)); }, ring: ['#place'], area: { top: 0, height: 330 } },
    ],
  },
  account: {
    url: '/?splash=0#account',
    pre: async (p, lang) => { await p.evaluate((l) => localStorage.setItem('app.user', JSON.stringify({ name: l === 'ar' ? 'عبد الله' : 'Abdullah', email: 'abdullah@example.com' })), lang); },
    steps: [
      { ring: ['#set-user', '#set-signup'], area: { top: 0, height: 420 } },
      { go: async (p) => { await p.locator('#set-theme').scrollIntoViewIfNeeded(); }, ring: ['#set-theme'], area: '#set-theme', pad: 140 },
      { go: async (p) => { await p.evaluate(() => document.querySelector('#screen-settings .name-card').scrollIntoView({ block: 'center' })); }, ring: ['#screen-settings a.set-btn[href^="prayer"]', '#screen-settings a.set-btn[href^="credits"]'], area: 'full' },
      { go: async (p) => { await p.locator('#set-delete').scrollIntoViewIfNeeded(); }, ring: ['#set-delete'], area: '#set-delete', pad: 160 },
    ],
  },
  menu: {
    url: '/?splash=0#menu',
    steps: [
      { ring: ['#app-grid > * >> nth=0'], area: { top: 0, height: 560 } },
      { ring: ['#menu-lang', '#screen-menu .theme-btn'], area: { top: 0, height: 330 } },
      { ring: ['#menu-settings'], area: { top: 0, height: 330 } },
      { go: async (p) => { await p.click('#screen-menu .lock-btn'); await wait(p, 1500); }, ring: ['.lk-area'], area: 'full' },
    ],
  },
};

async function ring(p, sels) {
  await p.evaluate(() => document.querySelectorAll('.hs-ring').forEach((e) => e.remove()));
  const boxes = [];
  for (const sel of sels) {
    const loc = p.locator(sel).first();
    if (!(await loc.count())) { console.warn('  no element for', sel); continue; }
    const b = await loc.boundingBox();
    if (b) boxes.push(b);
  }
  await p.evaluate((bs) => {
    for (const b of bs) {
      const d = document.createElement('div');
      d.className = 'hs-ring';
      const x = Math.max(3, b.x - 5), y = Math.max(3, b.y - 5);
      Object.assign(d.style, {
        position: 'fixed', left: `${x}px`, top: `${y}px`,
        width: `${Math.min(innerWidth - 3, b.x + b.width + 5) - x}px`, height: `${Math.min(innerHeight - 3, b.y + b.height + 5) - y}px`,
        border: '3px solid #d4ae62', borderRadius: '14px', boxShadow: '0 0 0 5px rgba(212,174,98,0.35), 0 0 18px rgba(212,174,98,0.6)',
        pointerEvents: 'none', zIndex: 2147483647,
      });
      document.body.appendChild(d);
    }
  }, boxes);
  return boxes;
}

async function clipFor(p, step, boxes) {
  const H = VIEW.height;
  if (step.area === 'full' || !step.area) return { x: 0, y: 0, width: VIEW.width, height: H };
  if (step.area.height) return { x: 0, y: step.area.top, width: VIEW.width, height: step.area.height };
  const b = await p.locator(step.area).first().boundingBox();
  const all = [b, ...boxes].filter(Boolean);
  const pad = step.pad == null ? 40 : step.pad;
  let top = Math.max(0, Math.min(...all.map((r) => r.y)) - pad);
  let bottom = Math.min(H, Math.max(...all.map((r) => r.y + r.height)) + pad);
  if (bottom - top < 300) { const c = (top + bottom) / 2; top = Math.max(0, c - 150); bottom = Math.min(H, top + 300); }
  if (step.max && bottom - top > step.max) bottom = top + step.max;
  return { x: 0, y: Math.round(top), width: VIEW.width, height: Math.round(bottom - top) };
}

// PNG -> smaller WebP, using the browser's own encoder.
async function toWebp(p, png) {
  const data = await p.evaluate(async ({ b64, w }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(img.height * (w / img.width));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.8).split(',')[1];
  }, { b64: png.toString('base64'), w: OUT_W });
  return Buffer.from(data, 'base64');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [app, spec] of Object.entries(APPS)) {
    if (ONLY.length && !ONLY.includes(app)) continue;
    for (const lang of ['ar', 'en']) {
      const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, serviceWorkers: 'block', locale: lang === 'ar' ? 'ar-SA' : 'en-GB', timezoneId: 'Asia/Riyadh' });
      await ctx.addInitScript((l) => {
        const set = { 'app.lang': l, 'app.langChosen': '1', 'app.theme': 'light', 'app.themeChosen': '1', 'app.launcher': '1', 'quran.helpSeen': '1', 'quran.lastPage': '50' };
        if (!sessionStorage.getItem('hs.init')) {
          for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
          if (!localStorage.getItem('app.user')) localStorage.setItem('app.user', '"skipped"');
          sessionStorage.setItem('hs.init', '1');
        }
        sessionStorage.setItem('app.splashSeen', '1');
      }, lang);
      await ctx.route('https://audio.mutasami.sa/**', (r) => r.fulfill({ contentType: 'audio/webm', headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }));
      await ctx.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(sampleWeather(r.request().url())) }));
      const p = await ctx.newPage();
      await p.clock.setFixedTime(NOW);
      p.on('pageerror', (e) => console.warn('  page error:', e.message));
      // Settings first, on a page of the site that is not an app (an app could save over them as it closes).
      await p.goto(BASE + '/manifest.webmanifest');
      if (spec.pre) await spec.pre(p, lang);
      await p.goto(BASE + spec.url);
      await wait(p, 1500);
      for (let i = 0; i < spec.steps.length; i++) {
        const step = spec.steps[i];
        if (step.go) await step.go(p, lang);
        await p.mouse.move(1, VIEW.height - 1);
        await wait(p, 300);
        const boxes = await ring(p, step.ring || []);
        const clip = await clipFor(p, step, boxes);
        const png = await p.screenshot({ clip });
        await p.evaluate(() => document.querySelectorAll('.hs-ring').forEach((e) => e.remove()));
        const file = path.join(OUT, `${app}-${i + 1}-${lang}.webp`);
        fs.writeFileSync(file, await toWebp(p, png));
        console.log(`${path.basename(file)}  ${clip.width}x${clip.height}`);
        if (step.after) await step.after(p);
      }
      await ctx.close();
    }
  }
  await browser.close();
})();
