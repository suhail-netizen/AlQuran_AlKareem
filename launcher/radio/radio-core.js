// ------------------------------------------------------------------
// The two live channels of the Saudi Broadcasting Authority (SBA), as played on radioplus.sba.sa:
// channel 4, Holy Quran Radio, and channel 1, Nida Al-Islam Radio. Public HLS streams (AAC), which
// Android (Fully Kiosk), Safari and recent Chrome play natively. If SBA ever changes an address, its
// player looks them up at https://saudiradio.faulio.com/api/v1.1/channels/{sba}/player/audio
// Used by the radio app and by the start screen (last station under the tile).
// ------------------------------------------------------------------
(function () {
  // To add a station (a button in the app), add an entry: a unique key, the stream URL (HLS .m3u8,
  // MP3 or AAC) and its Arabic and English names. Add its source to ../credits/credits.js too.
  const STATIONS = [
    {
      key: 'sba:4', sba: 4,
      url: 'https://live.kwikmotion.com/sbrksaquranradiolive/ksaquranradio/playlist.m3u8',
      ar: 'إذاعة القرآن الكريم', en: 'Holy Quran Radio',
    },
    {
      key: 'sba:1', sba: 1,
      url: 'https://live.kwikmotion.com/sbrksanedaradiolive/ksanedaradio/playlist.m3u8',
      ar: 'إذاعة نداء الإسلام', en: 'Nida Al-Islam Radio',
    },
  ];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  // Earlier versions saved Quran Radio under its old stream address.
  const LEGACY = { 'https://stream.radiojar.com/0tpy1h0kxtzuv': 'sba:4' };
  const lastKey = () => { const k = get('radio.last'); return LEGACY[k] || k; };
  const find = (key) => STATIONS.find((s) => s.key === key);
  const name = (s, lang) => (lang === 'en' ? s.en : s.ar);

  // One line for the tile on the start screen: the last station played.
  function short(lang) {
    const s = find(lastKey());
    if (!s) return '';
    return lang === 'ar' ? `آخر محطة: ${name(s, lang)}` : `Last station: ${name(s, lang)}`;
  }

  window.Radio = { STATIONS, find, name, lastKey, short };
})();
