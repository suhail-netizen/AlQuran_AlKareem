// ------------------------------------------------------------------
// Live Quran radio from official broadcasters. First the two channels of the Saudi Broadcasting
// Authority (SBA), as played on radioplus.sba.sa: channel 4, Holy Quran Radio, and channel 1, Nida
// Al-Islam Radio (public HLS, AAC, played natively). Then Oman, Jordan, Sharjah and Egypt (Cairo).
// Qatar Quran Radio (quranradio.qa) was tried and removed (Dec 2026): Chrome stops it with a decode
// error after about 2 seconds. If SBA ever changes an address, its
// player looks them up at https://saudiradio.faulio.com/api/v1.1/channels/{sba}/player/audio
// Used by the radio app and by the start screen (last station under the tile).
// ------------------------------------------------------------------
(function () {
  // To add a station (a button in the app), add an entry: a unique key, the stream URL (HLS .m3u8,
  // MP3 or AAC), its Arabic and English names and place. Add hls: true when the browser's own player
  // can't start the stream (it then plays through vendor/hls.light.min.js; the stream must allow CORS).
  // Add its source to ../credits/credits.js and its host to the kiosk whitelist too.
  const STATIONS = [
    {
      key: 'sba:4', sba: 4,
      url: 'https://live.kwikmotion.com/sbrksaquranradiolive/ksaquranradio/playlist.m3u8',
      ar: 'إذاعة القرآن الكريم', en: 'Holy Quran Radio',
      placeAr: 'السعودية', placeEn: 'Saudi Arabia',
    },
    {
      key: 'sba:1', sba: 1,
      url: 'https://live.kwikmotion.com/sbrksanedaradiolive/ksanedaradio/playlist.m3u8',
      ar: 'إذاعة نداء الإسلام', en: 'Nida Al-Islam Radio',
      placeAr: 'السعودية', placeEn: 'Saudi Arabia',
    },
    {
      // Oman's Ministry of Information. Its server allows no CORS, so it stays on the native player.
      key: 'om', url: 'https://partwota.cdn.mgmlcdn.com/quranrdoorg/quranrdo.stream_aac/chunklist.m3u8',
      ar: 'إذاعة القرآن الكريم من سلطنة عُمان', en: 'Oman Holy Quran Radio',
      placeAr: 'سلطنة عُمان', placeEn: 'Oman',
    },
    {
      // Jordan Radio and Television Corporation (JRTV).
      key: 'jo', hls: true,
      url: 'https://jrtv-live.ercdn.net/jrradio/quranradio.m3u8',
      ar: 'إذاعة القرآن الكريم من الأردن', en: 'Jordan Holy Quran Radio',
      placeAr: 'الأردن', placeEn: 'Jordan',
    },
    {
      // Sharjah Broadcasting Authority. Plain AAC stream (about 56 kbit/s).
      key: 'shj', url: 'https://l3.itworkscdn.net/smcquranlive/quranradiolive/icecast.audio',
      ar: 'إذاعة القرآن الكريم من الشارقة', en: 'Sharjah Holy Quran Radio',
      placeAr: 'الإمارات', placeEn: 'UAE',
    },
    {
      // Egypt's Holy Quran Radio from Cairo (National Media Authority, Maspero), as played on
      // misrquran.gov.eg (its site bundle keeps this address under the key radio_stream). HLS with
      // AES-128 segments; plays natively and allows CORS. If it stops, look for a new address there.
      key: 'eg', url: 'https://service.webvideocore.net/CL1olYogIrDWvwqiIKK7eCxOS4PStqG9DuEjAr2ZjZQtvS3d4y9r0cvRhvS17SGN/a_7a4vuubc6mo8.m3u8',
      ar: 'إذاعة القرآن الكريم من القاهرة', en: 'Egypt Holy Quran Radio (Cairo)',
      placeAr: 'مصر', placeEn: 'Egypt',
    },
  ];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  // Earlier versions saved Quran Radio under its old stream address.
  const LEGACY = { 'https://stream.radiojar.com/0tpy1h0kxtzuv': 'sba:4' };
  const lastKey = () => { const k = get('radio.last'); return LEGACY[k] || k; };
  const find = (key) => STATIONS.find((s) => s.key === key);
  const name = (s, lang) => (lang === 'en' ? s.en : s.ar);
  const place = (s, lang) => (lang === 'en' ? s.placeEn : s.placeAr);

  // One line for the tile on the start screen: the last station played.
  function short(lang) {
    const s = find(lastKey());
    if (!s) return '';
    return lang === 'ar' ? `آخر محطة: ${name(s, lang)}` : `Last station: ${name(s, lang)}`;
  }

  window.Radio = { STATIONS, find, name, place, lastKey, short };
})();
