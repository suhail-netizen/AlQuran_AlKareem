# AlQuran AlKareem — Madinah Mushaf with thematic colours

> New maintainer? Start with [docs/HANDOVER.md](docs/HANDOVER.md). Keep it current: update it (and its change log) in the same pull request as any change to how the system is built, hosted, configured or run.

Three parts built around the 604-page Madinah Mushaf (Ḥafṣ):

1. **Mushaf generator** (repository root): builds the 604 pages as HTML, and optionally as one merged PDF. Theme colours, the Ramadan khatm markers, standard ruku markers and the juz / hizb / half-hizb / quarter labels can each be switched on or off.
2. **Mushaf reader** (`viewer/`): an installable web app for reading those pages. It has a surah and juz index, bookmarks, and ayah details on tap. It works offline, and readers can switch the theme colours and the khatm markers on or off. Its buttons and menus come in Arabic and English.
3. **Start screen** (`launcher/`): the front page of the site, made for the kiosk tablets. The app is called «تسامى» (Tasāmā); its name shows on the splash and as the apps menu heading, and My account explains its meaning. It shows a welcome screen, then a choice of Arabic or English, then an optional name and email sign-up, then a menu of apps. A language button at the top of the sign-up screen, the menu and every app switches between Arabic and English at any time. The reader is the first app.

## Mushaf generator

```bash
npm run setup          # Puppeteer + Chrome, only needed for PDF output
python app.py          # desktop window: pick the layers, then generate HTML or HTML + PDF
```

Page generation uses only the Python standard library. Some tools in `tools/`, and `viewer/make_icons.py`, also need `pip install pillow numpy`.

Command line: `python build_pdf.py ramadan|standard|none out.pdf [juz,hizb,nisf,rub]`

- `compose_page.py` draws one page: the vector page text, frame, surah banners, theme colours and markers.
- `data/` holds everything page generation needs: page SVGs, ayah positions, markers, labels and tints.
- `tools/` rebuilds the files in `data/`. The Python tools read `source_data/`.

## Mushaf reader

```bash
python viewer/build_pages.py   # generates viewer/Pages (604 pages) and refreshes viewer/data
python viewer/serve.py         # opens http://127.0.0.1:8000/index.html
```

The page files are generated, so they are not stored in git. Every push to `main` publishes the site to GitHub Pages: `.github/workflows/publish-reader.yml` generates the pages and deploys `launcher/` at the root and `viewer/` in `quran/`. The one-time setup is Settings → Pages → Source: GitHub Actions. To host it elsewhere, upload the contents of `launcher/` and put the `viewer/` folder, including `Pages/`, beside them as `quran/`, on any HTTPS static host. `sw.js` and `manifest.webmanifest` make it installable and readable offline. If you add or rename app files, list them in `SHELL_FILES` in `sw.js` and bump `SHELL_VERSION`.

## Start screen and kiosk tablets

The site is published as:

- `/` the start screen (`launcher/`): welcome, language, apps menu.
- `/quran/` the Mushaf reader (`viewer/`).

```bash
python viewer/build_pages.py   # once, to generate the reader's pages
python serve_site.py           # serves both, as GitHub Pages does, at http://127.0.0.1:8000/
```

**Prayer times.** The welcome screen shows today's prayer times and the next prayer with a countdown, and the menu has a **مواقيت الصلاة / Prayer times** app (`launcher/prayer/`, published at `/prayer/`) with a monthly table and settings. Times are calculated on the tablet with [Adhan](https://github.com/batoulapps/adhan-js) (MIT, bundled in `launcher/prayer/vendor/`), so they work offline. Hijri dates are calculated by the app too, not by the browser (Android WebView can show Gregorian month names for Hijri dates): Umm al-Qura from the official month table for 1343-1500 AH taken from [hijri-converter](https://github.com/dralshehri/hijri-converter) (MIT), and the tabular calendars by their formula, with Arabic and English month names. After Isha the lists show tomorrow's times. Today's list shows when three prayers end, on a second line: Fajr at sunrise, Maghrib when the red twilight disappears (غياب الشفق الأحمر; by default the Moonsighting Committee's observation-based Shafaq Ahmar model in Adhan, or a chosen sun angle of 12°–18°, `&shafaq=15`), and Isha at midnight (halfway between sunset and the next sunrise by default, or Maghrib to Fajr, `&midnight=fajr`). While Fajr, Maghrib or Isha is running, its end line also counts down ("بعد 44 دقيقة"); after Isha, when the list shows tomorrow, Isha's countdown appears under the next prayer. Below the list, the last third of the night (الثلث الأخير، وقت القيام) shows when it starts: the same night (sunset to sunrise by default) split in three. Two buttons on top switch the page between today and the month table, one at a time on the whole page; the choice is kept. The month table shows prayer times only. The defaults are Riyadh, Umm al-Qura (with Isha at 120 minutes after Maghrib in Ramadan), standard Asr and the Umm al-Qura Hijri calendar. Preset them for a tablet in its Start URL, for example `&city=jeddah&method=UmmAlQura&asr=shafi&hijri=islamic-umalqura&hijriAdjust=0` (city ids and methods are listed in `launcher/prayer/prayer-core.js`). In settings, users pick a region, then a country, then any of its cities with 15,000+ people (searchable in Arabic or English), or use the device's location; picking a country also selects the calculation method usual there. The list (`launcher/prayer/cities.json`, about 26,000 cities, saved for offline use) comes from GeoNames (CC BY 4.0) and is built with `python3 tools/build_cities.py`. Settings open from the app's Settings button or from the Settings button on the Prayer times tile in the apps menu.

**Weather.** The menu has a **الطقس / Weather** app (`launcher/weather/`, published at `/weather/`) for the prayer times city: the weather now (temperature, sky, feels like, humidity, wind, UV, sunrise and sunset), the next 24 hours and 7 days, in Arabic or English with the prayer times 12/24-hour setting. The forecast comes from [Open-Meteo](https://open-meteo.com) (free for non-commercial use, no key, data CC BY 4.0, credited on the Credits and sources page). The last forecast is kept on the tablet so it shows offline, and a new one is fetched when it is over 30 minutes old (on opening the app or the menu). The weather tile shows the temperature and sky.

**Calendar.** The menu has a **التقويم / Calendar** app (`launcher/calendar/`, published at `/calendar/`), placed after Prayer times. Three views: **Month**, a Hijri or Gregorian month (the user's choice is kept) with both dates in every day, Fridays shaded, today marked and the main moon phases (new, first quarter, full, last quarter) on their days; tapping a day shows both full dates and that day's Moon. **Moon**, the phase drawing, name, lit percentage, age, moonrise and moonset for the prayer city, and the next 4 main phases with date and time. **Convert date**, Gregorian to Hijri and back, with a check that the day exists (29- or 30-day months) and a button to show the result in the month. The Hijri calendar, its ± day adjustment, the city and its time zone all come from the prayer times settings (`prayer-core.js`: `hijriFromDays`, `daysFromHijri`, `hijriMonthLength`), so every app shows the same date; with the Hijri day starting at Maghrib, today's card says when the new Hijri date has begun. Moon positions are calculated on the tablet with [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT, `launcher/calendar/vendor/`), and drawn on a real photo of the full Moon (`launcher/calendar/moon.webp`, from NASA's Scientific Visualization Studio Dial-A-Moon, public domain, credited on the Credits and sources page) with the unlit part shaded, so the app works offline. Years 1343–1500 AH (1925–2076), the range of the Umm al-Qura table. The tile shows today's Hijri date.

**Prayer clock and screensaver (prototype).** The welcome screen can show today's prayer times on a 24-hour clock instead of the list: one turn a day with 00:00 at the top, each prayer's time shaded as a pie slice from the centre, short ticks inside the rim where the slices meet (green with labels where each prayer starts, blue where Fajr, Maghrib and Isha end), time marks outside the rim (every hour, longer every 3 hours, minor marks every 15 minutes), and a gold hand for the time now. A button under the times switches between clock and list (kept on the tablet; the list is the default). The same clock is a full-screen screensaver page at `/clock/` (black, dim, shifts a few pixels each minute against burn-in, saved for offline use). In kiosk mode it opens when the start screen has not been touched for 3 minutes (`&clockidle=3`, 0 turns it off) and when the screen comes back on (`&clockwake=0` turns that off); it does not open in the Quran reader. A tap goes back. A prayer setting (`&daystart=sunset`) makes today's Hijri date move on at Maghrib instead of midnight. Code: `launcher/prayer/prayer-clock.js`, `launcher/clock/`.

**Radio.** The menu has a **الإذاعة / Radio** app (`launcher/radio/`, published at `/radio/`) with live Quran radio from official broadcasters. The two Saudi Broadcasting Authority channels come first: **إذاعة القرآن الكريم / Holy Quran Radio** and **إذاعة نداء الإسلام / Nida Al-Islam Radio** (radioplus.sba.sa channels 4 and 1). Then Qatar Holy Quran Radio 1 and 2 (Qatar Media Corporation), Oman Holy Quran Radio (Ministry of Information), Jordan Holy Quran Radio (JRTV) and Sharjah Holy Quran Radio (Sharjah Broadcasting Authority). Each channel is one large button: tap to play, tap again to stop. The last station played and the volume stay on the tablet until **Delete my data**. To add a station, add an entry to `STATIONS` in `launcher/radio/radio-core.js` and its source to the Credits page. Streams the browser's own player can't start (Qatar, Jordan) are marked `hls: true` and play through the bundled hls.js (`launcher/radio/vendor/`, Apache 2.0, loaded only when needed). The streams need the internet: offline, the app says so and the buttons are off, and it starts playing again by itself when the connection returns if it was playing. In kiosk mode the idle return to the start screen waits while the radio plays, and the clock screensaver is not used on this page (it would stop the sound). If Fully Kiosk uses a URL whitelist, allow `live.kwikmotion.com`, `partwota.cdn.mgmlcdn.com`, `jrtv-live.ercdn.net` and `l3.itworkscdn.net`.

**Colours and light/dark look.** Every screen (start screen, prayer times, weather, clock and the Quran reader) takes its colours from one shared file, `launcher/theme.css`, published at the site root; `launcher/theme.js` picks light or dark. Users choose under **حسابي / My account → المظهر / Appearance**: follow the tablet's setting (default), always light, or always dark. Preset it for a tablet with `&theme=light` (or `dark`, `auto`) in its Start URL; the user's own choice wins once they make one, and **Delete my data** returns to the default. In the dark look, highlights (next prayer, the chosen view, the weather's "Now" hour) become a gold outline, and the Mushaf page is dimmed slightly. Prayer names in the lists carry a small dot in the same colour as their slice on the prayer clock.

**Name and email.** After the language choice, people can enter their name and email (for competitions and new content) or skip. Sign-ups wait on the tablet (`localStorage` key `app.outbox`) until they reach a Google Sheet, so none are lost offline. To connect the sheet, follow the steps at the top of `tools/signup-sheet.gs` and paste its web app URL into `SIGNUP.endpoint` in `launcher/launcher.js`. Give each tablet a name with `&device=Tablet-01` in its Start URL so you can see where each sign-up came from. Set `SIGNUP.ask` to `false` to turn the screen off. Each sign-up row also records the tablet's model, Android version and screen size, and each tablet updates its own row in a **Tablets** tab about once an hour (model, screen and approximate inches, Android, memory, storage, battery, Mushaf pages saved, last seen; `SIGNUP.statusEveryMinutes`). Turn on Fully Kiosk's JavaScript interface to add Fully's device ID. Each tablet stays with one user, so everything they enter or change is kept: their name and email (`app.user`, asked only once; they can sign up or change it later under **حسابي / My account** in the apps menu), their language, their reading place and their prayer settings. After the first visit, tapping the welcome screen goes straight to the apps. Nothing is cleared when the tablet sits idle or restarts; prayer presets in the Start URL are applied once (and again only if you change them). Only **Delete my data** under My account removes the user's data from the tablet (tablet setup and the saved Mushaf stay) and asks the sheet to remove their sign-up rows; the sheet logs each deletion, without the email, in a **Deletions** tab. If you deployed the Apps Script before this change, redeploy it (Deploy → Manage deployments → edit → New version) so it handles deletions.

To add an app to the menu, add an entry to `APPS` at the top of `launcher/launcher.js`. The chosen language is stored on the device (`localStorage` key `app.lang`: `ar` or `en`), so apps on the same site can follow it.

**Kiosk mode.** On the tablets, set Fully Kiosk's Start URL to the site with `?kiosk=1`, for example `https://suhail-netizen.github.io/AlQuran_AlKareem/?kiosk=1`. The tablet remembers the setting (`?kiosk=0` turns it off). In kiosk mode:

- the reader saves the whole Mushaf (about 65 MB to download, about 320 MB stored) the first time it opens, and retries every 5 minutes or when the connection returns. The app's tile in the menu shows when it is complete;
- the buttons that delete the saved copy or offer to install the app are hidden, and links that would leave the app become plain text;
- after 10 minutes without a touch the tablet returns to the welcome screen (nothing the user saved is cleared). Change this with `?idle=MINUTES` in the Start URL (`?idle=0` turns it off);
- the welcome screen reloads about once an hour when online, so changes to the site reach the tablets without anyone touching them.

The page-swipe library (Swiper 11) is bundled in `viewer/vendor/`, so the site needs no outside server. If you change the files that make up the start screen, update `FILES` and `VERSION` in `launcher/sw.js`.

## Source data (`source_data/`)

- `quran-full-tashkeel.json`: ayah text (Uthmani, with tashkeel).
- `quran_complete.json`: surah details and the thematic sections, with their ayah ranges and theme text. The theme text was checked against the printed «التقسيم الموضوعي» tables, and every flagged section matched (2026-09-24).
- `quran_divisions_map.json`: juz / hizb-quarter / ruku / page for every ayah.
- `theme_tints.py` and `theme_colours.json`: give each theme one of six soft tints, so that neighbouring themes never share a colour.

## Credits and terms

Inside the app, every source, licence and thank-you is on one page, **المصادر والشكر / Credits and sources** (`launcher/credits/`, published at `/credits/`), grouped by app; the apps themselves show no credit lines. It opens from the button next to the copyright at the bottom of the apps menu, from **حسابي / My account**, and from the Quran reader's Index panel. Tafsir works are read from `viewer/tafsir/catalog.json`, so a new work appears there by itself; any other new source must be added to `GROUPS` in `launcher/credits/credits.js`.

- **Mushaf page artwork:** King Fahd Glorious Qur'an Printing Complex (مجمع الملك فهد لطباعة المصحف الشريف), from its free digital Muṣḥaf al-Madinah. The Complex allows free use in websites and software; printing muṣḥafs for commercial sale is reserved to the Complex. See its [usage rights](https://dm.qurancomplex.gov.sa/rights/).
- **Vector pages and ayah regions:** [quran-svg](https://github.com/quranpedia/quran-svg) by Quran.ws (CC BY 4.0; attribution waived inside products).
- **Font:** KFGQPC Uthmanic Script HAFS v3.0, King Fahd Complex ([fonts.qurancomplex.gov.sa](https://fonts.qurancomplex.gov.sa)). It is free to use, copy and distribute, but must not be sold or modified, so it is included unmodified.
- The Qur'anic text is never altered. Colours and markers are drawn around and beneath it.

**Tafsir and translations.** Pressing and holding an ayah shows its tafsir from a downloaded work. Nothing is downloaded until the user chooses it in the reader's **التفسير / Tafsir** tab (or from the ayah panel); downloads are checked against a SHA-256 checksum, kept on the device for offline reading, and can be removed there. The works are listed in `viewer/tafsir/catalog.json` and built with `python3 tools/build_tafsir.py`, which takes each from pinned sources, compares it ayah by ayah with an independently published copy, and writes `tools/tafsir_report.md` (sources, versions, checksums and every ayah that differs). Now: Al-Tafsir Al-Muyassar (King Fahd Complex, from Tanzil.net, checked against Quran.com) and Saheeh International (from Tanzil.net, checked against QuranEnc.com; non-commercial use with attribution). To add another work (for example Al-Sa'di or Ibn Kathir), add an entry to `WORKS` in the script with a primary and a second source.
