// ------------------------------------------------------------------
// Live TV channels of the Saudi Broadcasting Authority (SBA): Holy Quran TV (Makkah) and
// Sunnah TV (Madinah). The streams are the Globecast distribution feeds of SBA's channels (HLS,
// H.264 + AAC, 320x256 and 480x384, at most about 0.9 Mbit/s, so about 0.4 GB an hour). SBA's own
// Aloula links expire within seconds and can't be used from our site. Ask SBA for written permission
// before a wide rollout (see docs/HANDOVER.md).
// Used by the TV app and by the start screen (last channel under the tile).
// ------------------------------------------------------------------
(function () {
  // To add a channel (a button in the app), add an entry: a unique key, the HLS stream URL (it must
  // allow CORS, because it plays through hls.js), and its Arabic and English names and place.
  // Add its source to ../credits/credits.js and its host to the kiosk whitelist too.
  // aspect: the picture's true shape, where the feed labels it wrongly. The Globecast feeds are stored as
  // 480x360 (4:3, the middle of SBA's 16:9 picture) but marked with 15:16 pixels, so browsers show them
  // as 480x384 (5:4) and everything looks about 7% too tall. Checked against SBA's YouTube stream, Dec 14 2026.
  const CHANNELS = [
    {
      key: 'sba:quran',
      url: 'https://cdn-globecast.akamaized.net/live/eds/saudi_quran/hls_roku/index.m3u8',
      aspect: 4 / 3,   // see the note above CHANNELS
      ar: 'قناة القرآن الكريم', en: 'Holy Quran TV',
      placeAr: 'المسجد الحرام، مكة المكرمة', placeEn: 'Masjid al-Haram, Makkah',
    },
    {
      key: 'sba:sunnah',
      url: 'https://cdn-globecast.akamaized.net/live/eds/saudi_sunnah/hls_roku/index.m3u8',
      aspect: 4 / 3,   // see the note above CHANNELS
      ar: 'قناة السنة النبوية', en: 'Sunnah TV',
      placeAr: 'المسجد النبوي، المدينة المنورة', placeEn: 'The Prophet’s Mosque, Madinah',
    },
  ];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lastKey = () => get('tv.last');
  const find = (key) => CHANNELS.find((c) => c.key === key);
  const name = (c, lang) => (lang === 'en' ? c.en : c.ar);
  const place = (c, lang) => (lang === 'en' ? c.placeEn : c.placeAr);

  // One line for the tile on the start screen: the last channel watched.
  function short(lang) {
    const c = find(lastKey());
    if (!c) return '';
    return lang === 'ar' ? `آخر قناة: ${name(c, lang)}` : `Last channel: ${name(c, lang)}`;
  }

  window.TV = { CHANNELS, find, name, place, lastKey, short };
})();
