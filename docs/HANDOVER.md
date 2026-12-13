# Quran kiosk tablet app: engineer handover

As of 13 December 2026. Shared copy: https://claude.ai/artifact/3yuVdDxTtCnVPjDcMGrjrS (the repo copy is the one to keep current).

## Purpose, users and product rules

The project is a set of offline-capable web apps for a fleet of 20–30 Android tablets, each locked into the app from boot. The centrepiece is the 604-page Madinah Mushaf with thematic colours; around it sit prayer times, a Hijri/Gregorian calendar, Quran radio, weather and a credits page. The app is called **تسامى (Tasāmā)**, “transcend”, inspired by the hadith «اقرأ وارتقِ» (read and rise) and from the same root as the endowment's name; the meaning is explained in both languages in My account → About the name. It is published under the Waqf Mutasami (وقف متسامي) endowment's identity.

**Code:** [github.com/suhail-netizen/AlQuran\_AlKareem](https://github.com/suhail-netizen/AlQuran_AlKareem) · **Live:** [app.mutasami.sa](https://app.mutasami.sa) · **Tablet Start URL:** `https://app.mutasami.sa/?kiosk=1`

Rules the owner has set, which every change must keep:

- **One tablet, one user.** Tablets are personal, not shared. Nothing the user enters or changes (name, email, language, reading place, bookmarks, prayer settings, theme, last radio station and volume, last TV channel and sound) may disappear on idle, restart or update. Only **حسابي / My account → Delete my data** clears it, and that also asks the Google Sheet to remove their sign-up rows.
- **Arabic and English**, chosen once after the welcome screen. A language switch button must be on every screen.
- **Western digits (0–9) everywhere**, in Arabic too. The only exceptions are the Mushaf artwork and ayah-end markers.
- **Any screen size.** The Redmi Pad 2 is only the test tablet; layouts must work on phones and landscape too.
- **App name:** «تسامى» in Arabic, “Tasāmā” in English (“Tasama” where the ā can't be shown). It is on the splash under the waqf logo, as the apps menu heading, in the page title and as the installed app name (`launcher/manifest.webmanifest`).
- **Waqf Mutasami branding:** 3-second logo splash, then the logo as a faint watermark. Colours green `#1F5C3F`, gold `#D4AE62`, cream `#F5EFE3`, cards `#FCFAF5`; Amiri and Cormorant Garamond for titles. Copyright line: “© 2026 Mutasami Endowment”.
- **Optional content is opt-in.** Tafsir works are downloaded only when the user chooses them. Every source and licence is shown on one Credits and sources page, never as per-app credit lines.
- **The Qur’anic text is never altered.** Colours and markers are drawn around and beneath it.

## Architecture and repo layout

It is a static site with no backend: plain HTML, CSS and JavaScript, no framework and no build step for the apps. Everything runs on the tablet, so prayer times, calendar, search and the Mushaf work offline. Only radio streams, weather refreshes and sign-up uploads need the internet.

**Hosting.** Every push to `main` runs `.github/workflows/publish-reader.yml`. It runs `python viewer/build_pages.py` to generate the 604 reader pages (not stored in git), copies `launcher/` to the site root and `viewer/` to `/quran/` (without `*.py`), and deploys to GitHub Pages. The custom domain `app.mutasami.sa` is a DNS CNAME to `suhail-netizen.github.io`, set in the repo's Settings → Pages (Source: GitHub Actions). The main domain `mutasami.sa` is deliberately kept free for other use.

**Offline.** Two service workers: `launcher/sw.js` (cache `launcher-vNN`, list `FILES`) covers the start screen and every launcher app; `viewer/sw.js` (`SHELL_VERSION`, list `SHELL_FILES`) covers the reader and its pages. Both serve from cache and refresh in the background. When you add, rename or change a file, update the list and bump the version (now `v40` and `v21`).

**Shared state.** Apps talk to each other only through `localStorage` on the one origin: `app.lang` (ar/en), `app.kiosk`, `app.user`, `app.outbox`, `app.theme`, prayer settings, `quran.*` reader state. Shared colours are in `launcher/theme.css` and `launcher/theme.js`; every screen, the reader included, loads them.

| Path in repo | Published at | What it is |
| --- | --- | --- |
| 13 Dec 2026 | New Live TV app (`/tv/`, menu tile after Radio): SBA Holy Quran TV (Makkah) and Prophetic Sunnah TV (Madinah) in our own player, from the Globecast distribution feeds (HLS, 480×384, about 0.4 GB/hour) through the bundled hls.js. Fully whitelist adds `cdn-globecast.akamaized.net`. Credits updated. Service worker v46. | #44 |
| 13 Dec 2026 | Radio: both Qatar stations removed. Chrome stops their stream with a decode error (PIPELINE_ERROR_DECODE) about 2 s in, with or without hls.js, and they did not play on the tablet. Service worker v45. | #43 |
| 13 Dec 2026 | Radio adds five official Quran stations after the two SBA channels: Qatar Holy Quran Radio 1 and 2, Oman, Jordan and Sharjah. Qatar and Jordan play through bundled hls.js 1.7.5 (Apache 2.0, `launcher/radio/vendor/`). Fully whitelist adds `partwota.cdn.mgmlcdn.com`, `jrtv-live.ercdn.net` and `l3.itworkscdn.net`. Credits updated. Service worker v44. | #42 |
| 13 Dec 2026 | Radio has only the two SBA live channels (Holy Quran Radio, Nida Al-Islam), one large button each; MP3Quran stations, favourites, search and the radiojar backup removed. Fully whitelist needs only `live.kwikmotion.com` for radio. Credits updated. Service worker v43. | #41 |
| 13 Dec 2026 | Radio: Saudi Broadcasting Authority live channels 1 (Nida Al-Islam, new) and 4 (Quran Radio, now from SBA's own HLS stream with the radiojar link as backup) pinned first. Fully whitelist adds `live.kwikmotion.com`. Credits updated. Service worker v42. | #40 |
| `launcher/` | `/` | Splash, welcome (Bismillah, clock or prayer list), language, optional sign-up, apps menu, My account. Apps are listed in `APPS` in `launcher.js`. |
| `viewer/` | `/quran/` | Mushaf reader: index, bookmarks, full-screen reading, search, tafsir. Pages in `viewer/Pages/` are generated by CI. |
| `launcher/prayer/` | `/prayer/` | Prayer times, month table, settings. Adhan-js bundled; cities from GeoNames. Core logic in `prayer-core.js`. |
| `launcher/calendar/` | `/calendar/` | Hijri/Gregorian month, Moon page, date converter. Astronomy Engine bundled; NASA moon photo. 1343–1500 AH. |
| `launcher/tv/` | `/tv/` | Live TV: SBA Holy Quran TV (Makkah) and Prophetic Sunnah TV (Madinah), own player. |
| `launcher/radio/` | `/radio/` | Live Quran radio: SBA Holy Quran Radio and Nida Al-Islam Radio, then Oman, Jordan and Sharjah. |
| `launcher/weather/` | `/weather/` | Now, 24 hours, 7 days for the prayer city from Open-Meteo; cached 30 min. |
| `launcher/clock/` | `/clock/` | 24-hour prayer clock screensaver (kiosk only). |
| `launcher/credits/` | `/credits/` | Every source and licence in one page (`GROUPS` in `credits.js`; tafsir from `catalog.json`). |
| `launcher/brand/`, `launcher/fonts/` |  | Waqf logo, watermarks, Bismillah, star pattern, OFL fonts. |
| Root `app.py`, `compose_page.py`, `build_pdf.py`, `data/`, `source_data/` | not published | Mushaf generator: draws the 604 pages (and an optional PDF) with theme colours and markers. |
| `tools/` | not published | Data builders: `build_tafsir.py`, `build_search.py`, `build_cities.py`, marker and label builders, and `signup-sheet.gs` (Google Apps Script). |

## Apps and features

The README in the repo describes each app in detail; these are the points a new maintainer most needs.

- **Start flow.** Splash (3 s, once per session) → welcome → language (first visit only) → optional name and email with consent (first visit only) → apps menu in the order Quran, Prayer times, Calendar, Radio, Live TV, Weather. After the first visit, a tap on the welcome screen goes straight to the menu.
- **Quran reader** (`viewer/app.js`). Swipe pages (Swiper 11 bundled), surah and juz index, bookmarks, ayah details on tap, theme colours and khatm markers on or off, full-screen reading (auto-hides bars after 4 s). In kiosk mode it downloads the whole Mushaf on first open (about 65 MB transfer, 320 MB stored) and retries every 5 minutes.
- **Search** (`viewer/search.js`, data `viewer/data/search_data.js`). Word, root and surah search, offline. Text: Tanzil Simple 1.0.2. Roots: Quranic Arabic Corpus 0.4 (GPL, unchanged). Rebuild with `tools/build_search.py`.
- **Tafsir.** Long-press an ayah. Works are listed in `viewer/tafsir/catalog.json`, downloaded only on request, checked by SHA-256. Now: Al-Tafsir Al-Muyassar (Arabic) and Saheeh International (English).
- **Prayer times.** Umm al-Qura by default, other methods selectable, Hijri calendar computed in-app (not by the WebView). End-time lines for Fajr, Maghrib (red twilight) and Isha (midnight), last third of the night, countdowns, month table (on phones under 600 px: Hijri date under the day, AM/PM hidden, so all five prayers fit). City picker over about 26,000 GeoNames cities.
- **Qibla** (`launcher/prayer/qibla.js`, third tab of Prayer times, or open `prayer/#qibla`). Always shows the Qibla angle from true north for the prayer city (adhan-js `Qibla()`) and the distance to Makkah, offline. Sun and moon guide for devices without a compass: where the sun (or the moon when the sun is down) is now, from the bundled Astronomy Engine (`calendar/vendor`), and how many degrees the Qibla is to its right or left; the dial shows both so the user can turn the tablet until the sun symbol points at the sun. Lists the next moments the sun is directly over the Kaaba (about 28 May 12:18 and 15–16 July 12:27 Makkah time) or over its antipode (about 28 Nov and 13 Jan, 21:09 / 21:29 UTC), computed per year and shown only when the sun is up at the user's city. A live rotating needle appears only when the device sends absolute orientation (`deviceorientationabsolute`, or `webkitCompassHeading` after a tap on iPhone/iPad). A small "Compass check" line at the bottom says what was detected.
- **Prayer clock and screensaver.** 24-hour dial with 00:00 on top and a pie slice per prayer. On the welcome screen behind a clock/list toggle (list is default) and full-screen at `/clock/` after 3 min idle in kiosk mode. Never opens inside the reader or while radio plays.
- **Calendar.** Month, Moon and Convert views. Shares Hijri settings with prayer times via `prayer-core.js`.
- **Radio.** Live Quran radio from official broadcasters, one large button each. First the two Saudi Broadcasting Authority channels (radioplus.sba.sa channel 4 Holy Quran Radio and channel 1 Nida Al-Islam Radio, HLS on `live.kwikmotion.com`), then Oman Holy Quran Radio (Ministry of Information, `partwota.cdn.mgmlcdn.com`), Jordan Holy Quran Radio (JRTV, `jrtv-live.ercdn.net`) and Sharjah Holy Quran Radio (Sharjah Broadcasting Authority, `l3.itworkscdn.net`, about 56 kbit/s). Streams need internet. Stations are a small list (`STATIONS` in `launcher/radio/radio-core.js`) so more buttons can be added; entries with `hls: true` (Jordan) play through bundled hls.js, which needs the stream to allow CORS (Oman's doesn't, so it stays on the native player). SBA's player looks up stream addresses at `saudiradio.faulio.com/api/v1.1/channels/{id}/player/audio` if they ever change. Qatar Quran Radio (quranradio.qa) was added and then removed: Chrome stops its packed-AAC stream with a decode error about 2 s in. Aloula's Quran and Sunnah TV channels were considered but not added: video only, with links that expire in seconds and a link service that refuses requests from our domain.
- **Live TV.** SBA's Holy Quran TV (Masjid al-Haram) and Prophetic Sunnah TV (the Prophet's Mosque), one button each, played in our own player (sound, full screen, close) through the radio's bundled hls.js. Streams: the Globecast distribution feeds `cdn-globecast.akamaized.net/live/eds/saudi_quran|saudi_sunnah/hls_roku/index.m3u8` (320×256 and 480×384, at most about 0.9 Mbit/s, about 0.4 GB an hour). Suhail chose this over framing the Aloula page or a YouTube embed (Dec 13 2026). Aloula's own links expire in seconds and its link service refuses our domain; SBA's YouTube has Quran TV only, and its live video id changes. Channels are listed in `CHANNELS` in `launcher/tv/tv-core.js`.
- **Weather.** Open-Meteo, no key, cached in `localStorage`, shows a data-source card.
- **My account.** Name and email, Appearance (Follow tablet / Light / Dark), Credits, Delete my data.

## URL parameters

Tablets are configured through Fully Kiosk's Start URL. Parameters are read once and remembered on the tablet; a user's own later choice wins over a preset. Example: `https://app.mutasami.sa/?kiosk=1&device=Tablet-01&city=riyadh&method=UmmAlQura`.

| Parameter | Default | Effect |
| --- | --- | --- |
| `kiosk=1` / `kiosk=0` | off | Kiosk mode: hides outbound links and delete/install buttons, saves the whole Mushaf, idle return, screensaver, hourly reload of the welcome screen. |
| `idle=N` | 10 | Minutes without a touch before returning to the welcome screen (0 = off). Nothing is cleared. |
| `clockidle=N` | 3 | Minutes idle on the start screen before the clock screensaver (0 = off). |
| `clockwake=0` | on | Stops the screensaver opening when the screen wakes. |
| `splash=N` | 3 | Logo splash seconds (0 = off). |
| `device=Tablet-01` | random id | Tablet name sent with sign-ups and status rows. |
| `city=` | riyadh | Prayer city id (see `prayer-core.js` / `cities.json`). |
| `method=` | UmmAlQura | Calculation method. |
| `asr=` | standard | `shafi` or `hanafi` (standard Asr is shafi, the default). |
| `hijri=`, `hijriAdjust=` | islamic-umalqura, 0 | Hijri calendar and ± day correction. |
| `shafaq=N` | Moonsighting Ahmer | Sun angle 12–18 for the end of Maghrib. |
| `midnight=fajr` | sunset to sunrise | How Isha's end (midnight) is computed. |
| `daystart=sunset` | midnight | Hijri date changes at Maghrib. |
| `theme=light` / `dark` / `auto` | auto | Theme preset. |

## Data: sign-ups and the Tablets sheet

The only data leaving a tablet goes to one Google Sheet through a Google Apps Script web app (`tools/signup-sheet.gs`). **Status: not connected yet.** `SIGNUP.endpoint` in `launcher/launcher.js` is still empty, so sign-ups and status rows wait on each tablet in `localStorage` (`app.outbox`) and nothing is lost.

To connect it (steps are also at the top of the script):

1. Create a Google Sheet owned by the waqf's Google account. Extensions → Apps Script, paste `tools/signup-sheet.gs`, save.
2. Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone. Copy the `/exec` URL.
3. Paste it into `SIGNUP.endpoint`, push to `main` (bump `VERSION` in `launcher/sw.js`).
4. After any later script edit, use Deploy → Manage deployments → Edit → New version so the URL stays the same.

The sheet gets three tabs:

- **Sign-ups:** name, email, language, tablet name, consent, model, Android, screen.
- **Tablets:** one row per tablet, refreshed hourly (`SIGNUP.statusEveryMinutes`): model, screen, Android, memory, storage, battery, Mushaf pages saved (of 604), kiosk mode, last seen. Turn on Fully's JavaScript interface to add Fully's device ID.
- **Deletions:** a log of Delete my data requests, without the email.

“Anyone” access lets tablets add rows but nobody can read the sheet through the URL. Set `SIGNUP.ask: false` to hide the sign-up screen entirely.

## Devices and kiosk lockdown

**Test tablet:** one Xiaomi Redmi Pad 2 9.7 (model 2603ARP14G, Wi-Fi, Snapdragon 6s 4G Gen 2, Android 16, HyperOS 3.0.308). It has no compass (magnetometer) or gyroscope, only an accelerometer, a Hall sensor and a virtual light sensor, so the Qibla page uses the angle and the sun and moon guide there. Fully Kiosk has no separate switch for motion sensors: Android's WebView sends orientation readings to the page whenever the hardware has them, so a model with a compass gets the live needle with no Fully change. The fleet model is not final: lighter 8–9" options such as the Teclast T60 Mini were also shortlisted, so keep layouts responsive.

**Lockdown: Fully Kiosk Browser PLUS as device owner.** Tested and working on the Redmi: kiosk survives a restart, and swipes and the power button cannot escape it.

1. Factory-reset the tablet. On the first welcome screen, tap six times to open the QR provisioning scanner.
2. Scan the QR from Fully Cloud → Device Provisioning (free account; app Fully Kiosk Browser 1.61.4-emm). This makes Fully the device owner.
3. In Fully set Start URL `https://app.mutasami.sa/?kiosk=1&device=Tablet-NN` plus any prayer presets, enable kiosk mode and, optionally, the JavaScript interface.
4. Open the Quran app once on Wi-Fi so the whole Mushaf downloads; its menu tile shows when complete.
5. If Fully uses a URL whitelist, allow `app.mutasami.sa`, `api.open-meteo.com`, the radio hosts (`live.kwikmotion.com`, `partwota.cdn.mgmlcdn.com`, `jrtv-live.ercdn.net`, `l3.itworkscdn.net`), Live TV (`cdn-globecast.akamaized.net`) and the Apps Script host (`script.google.com`, `script.googleusercontent.com`).

Still to do on the device side: buy a PLUS licence per tablet (about US$10.99 one-time; the test unit is on trial), decide Wi-Fi picker access and screen settings, and export Fully settings to clone onto the other tablets.

**Remote management (undecided).** Recommended: Fully Cloud Advanced, about €1.18 per device per month billed yearly (about €425 a year for 30), for pushing settings and Start URL changes. Fully Cloud Basic is free (status and location). Fully's own device-owner settings already include a System Update Policy and APK-from-URL installs. Alternatives: Headwind MDM, or ManageEngine MDM free edition (up to 25 devices). Only one device owner is allowed, so switching MDM later means factory-resetting every tablet.

## Run, deploy and update

**Run locally** (Python 3, standard library only):

```bash
python viewer/build_pages.py     # once: generates viewer/Pages (604 pages) and viewer/data
python serve_site.py             # http://127.0.0.1:8000/  (/ = launcher, /quran/ = reader)
```

Add `?kiosk=1` to try kiosk mode and `?kiosk=0` to leave it. Use browser dev tools → Application → Service workers → Update on reload while developing, or caches will hide changes. Some `tools/` scripts need `pip install pillow numpy`; PDF output needs `npm run setup` (Puppeteer).

**Deploy.** Merge to `main`. The Publish reader workflow builds and deploys in a few minutes; check the Actions tab. There is no staging site: test locally or on a branch before merging.

**How updates reach the tablets.** Service workers serve the cached copy first and fetch the new one in the background, so a change shows on the *second* load after deploy. On a tablet, reload twice (or wait: in kiosk mode the welcome screen reloads about once an hour when online). This only works if you bump `VERSION` in `launcher/sw.js` (and `SHELL_VERSION` in `viewer/sw.js` for reader changes) and list any new file in `FILES` / `SHELL_FILES`. Forgetting this is the most common reason a change “doesn't show”.

**Add an app.** Create `launcher/<app>/`, add an entry to `APPS` in `launcher/launcher.js`, add its files to `FILES` in `launcher/sw.js` and bump `VERSION`, load `../theme.css`, follow `app.lang` and add a language button, and add its sources to `GROUPS` in `launcher/credits/credits.js`.

**Add a tafsir or translation.** Add an entry to `WORKS` in `tools/build_tafsir.py` with a primary source and an independent second source, run `python3 tools/build_tafsir.py`, read `tools/tafsir_report.md` (every differing ayah is listed) and commit the JSON in `viewer/tafsir/` plus `catalog.json`. The owner's rule: each work must be verified against a second source and its licence shown. Credits pick it up from `catalog.json` automatically.

**Other rebuilds.** Search data: `tools/build_search.py`. City list: `tools/build_cities.py`. Mushaf page layers: the other `tools/build_*` scripts, which read `source_data/` and write `data/`.

## Repo conventions

- **Accounts.** The repo lives under the `suhail-netizen` GitHub account; use `suhail-netizen` as commit author and PR assignee. A second account, `magrahi-black`, appears as author on a few early commits and is not a collaborator on this repo. Give the engineer collaborator access (Settings → Collaborators) rather than sharing a login.
- **Flow.** One branch and one pull request per change, merged into `main` by the owner. Every merge deploys straight to production, so `main` must always be releasable. 35 PRs have been merged so far, each as a merge commit.
- **Branches.** Merged feature branches are not deleted automatically (24 remain on GitHub). Suggest turning on Settings → General → Automatically delete head branches, then deleting the old ones. All but one are fully merged. `language-switch` holds one unmerged commit (“Use Western digits…”) that was superseded by PR #6; it can be deleted.
- **Style.** Plain JavaScript files per app, no bundler, no runtime dependencies from other servers. Third-party libraries are vendored with their licence file next to them (`vendor/`). Comments at the top of each file explain its settings; keep them current.
- **Every change checks:** both languages, light and dark, phone and tablet widths and landscape, Western digits, kiosk mode, the service-worker file lists and versions, and a Credits entry for any new source.
- **Documentation.** `README.md` is the feature reference; `docs/HANDOVER.md` (this document) is the orientation guide.

## Open items and risks

| Item | Why it matters | Next step |
| --- | --- | --- |
| Google Sheet endpoint not set | Sign-ups and tablet status pile up on each tablet and reach no one. | Deploy `tools/signup-sheet.gs` under the waqf's Google account and set `SIGNUP.endpoint`. |
| Radio permissions | All stations are public broadcasts of official broadcasters (SBA, Oman Ministry of Information, JRTV, Sharjah Broadcasting Authority), but none publishes terms for use in other apps. | Ask each broadcaster for written permission before wide rollout. |
| Live TV feed | The TV streams are Globecast's distribution feeds of SBA's channels, not a link SBA publishes for public use; they could change or stop without notice. | Ask SBA for written permission (and ideally an official stream link) before wide rollout. |
| Data licences | Open-Meteo is free for non-commercial use only (CC BY 4.0). Saheeh International is non-commercial with attribution. Quranic Arabic Corpus roots are GPL. King Fahd Complex artwork and font may be used but not sold or modified. | Keep the project non-commercial or buy/obtain licences; keep the Credits page complete. |
| Hosting limits | GitHub Pages: 1 GB site, about 100 GB a month bandwidth, no SLA. Each tablet downloads about 65 MB for the Mushaf. | Fine for 30 tablets; move to paid static hosting (any HTTPS host, same folder layout) before public scale. Keep the `app.mutasami.sa` name so tablets need no change. |
| Xiaomi / HyperOS updates | Updates can reset permissions or block the kiosk launcher; Fully warns Xiaomi may block launcher changes unless it is device owner. | Set Fully's System Update Policy (postpone or night window) and test each OS update on one tablet first. |
| Fully licences and MDM | Test unit is on a PLUS trial; remote management not chosen. | Buy PLUS per tablet; decide on Fully Cloud Advanced before provisioning all units. |
| Fleet model not final | Owner may choose a lighter 8–9" tablet. | Keep testing on phone and tablet sizes; re-test QR provisioning on the chosen model. |
| Personal data | Names and emails are collected with consent; tablets keep them until Delete my data. | Write a short privacy notice; restrict who can open the sheet. |
| Welcome screen redesign | The owner plans to redesign the first screen. | Wait for the owner's brief. |
| Single maintainer access | The site, domain DNS, Fully Cloud and the Google Sheet sit on the owner's accounts. | Hand over access deliberately; record where each credential lives (not in the repo). |

## Keeping this document current

This is a living document. Any change that alters how the system is built, hosted, configured or run updates it in the same pull request: `docs/HANDOVER.md` in the repo, then the shared copy. The pull request template (`.github/pull_request_template.md`) asks for it. Add a row to the change log below, newest first.

| Date | Change | PR |
| --- | --- | --- |
| 13 Dec 2026 | Qibla page in Prayer times: angle from north, distance to Makkah, sun and moon guide, yearly sun-over-the-Kaaba moments, live compass only when the device has one, plus a Compass check line; `prayer/#qibla`; Credits entry. Service worker v47. | #46 |
| 13 Dec 2026 | Prayer times month table fits phones: all five prayers visible at 360 px (Hijri date under the day, AM/PM hidden below 600 px), and a wide table now scrolls inside its box instead of being cut off. Service worker v41. | #39 |
| 13 Dec 2026 | App named تسامى (Tasāmā): splash, menu heading, page title, installed app name; About the name card in My account; Cormorant latin-ext subset for the ā. Name means “transcend” (hadith «اقرأ وارتقِ»). Service workers v40 / v21. | #38 |
| 13 Dec 2026 | First version: purpose, architecture, apps, URL parameters, data, devices, deploy, conventions, open items. Added this change log and the PR template reminder. | #36 |
