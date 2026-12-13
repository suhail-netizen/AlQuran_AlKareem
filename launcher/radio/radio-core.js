// ------------------------------------------------------------------
// Quran and Islamic radio stations from MP3Quran.net (API v4, https://docs.mp3quran.net, no key).
// The list (names in Arabic and English) is kept in localStorage 'radio.list' and fetched again
// once a day, so the station list still shows offline. The streams themselves need the internet.
// Saudi Quran Radio (Saudi Broadcasting Authority) is built in and always first, even if the list
// cannot be loaded.
// Used by the radio app and by the start screen (last station under the tile).
// ------------------------------------------------------------------
(function () {
  const API = 'https://api.mp3quran.net/v4/radios?all=true&locale=';
  const KEY = 'radio.list';
  const MAX_AGE = 24 * 3600000;
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* full: keep going */ } };

  // The Saudi Broadcasting Authority's live channels (radioplus.sba.sa), always available and always
  // first, also before the list has been loaded once. `url` is SBA's own HLS stream (AAC); `alt` is
  // used when it fails or the browser cannot play HLS. `key` names the station in favourites and
  // 'radio.last', so it stays the same when a stream address changes.
  const SAUDI = {
    key: 'https://stream.radiojar.com/0tpy1h0kxtzuv',
    url: 'https://live.kwikmotion.com/sbrksaquranradiolive/ksaquranradio/playlist.m3u8',
    alt: 'https://stream.radiojar.com/0tpy1h0kxtzuv',
    cat: 'saudi_quran_radio', live: true, sba: 4,
    ar: 'إذاعة القرآن الكريم - السعودية', en: 'Saudi Quran Radio',
    rw: null,
  };
  const NIDA = {
    key: 'sba:1',
    url: 'https://live.kwikmotion.com/sbrksanedaradiolive/ksanedaradio/playlist.m3u8',
    cat: 'saudi_quran_radio', live: true, sba: 1,
    ar: 'إذاعة نداء الإسلام', en: 'Nida Al-Islam Radio',
    rw: null,
  };
  const SBA = [SAUDI, NIDA];

  // Our own category names (the API's English ones are rough). Order = order of the filter chips.
  const CATS = [
    ['saudi_quran_radio', 'البث المباشر', 'Live broadcast'],
    ['reciters', 'القراء', 'Reciters'],
    ['ten_qiraahs', 'القراءات العشر', 'The ten qiraat'],
    ['featured_recitations', 'تلاوات متميزة', 'Featured recitations'],
    ['tafsir', 'التفسير', 'Tafsir'],
    ['duas_and_adhkar', 'الأذكار والأدعية', 'Adhkar and duas'],
    ['ruqyah', 'الرقية الشرعية', 'Ruqyah'],
    ['sunnah', 'السنة النبوية', 'Sunnah'],
    ['seerah', 'السيرة والقصص', 'Seerah and stories'],
    ['fatwas', 'الفتاوى', 'Fatwas'],
    ['seasons_of_goodness', 'مواسم الخير', 'Seasons of goodness'],
    ['translations', 'ترجمة معاني القرآن', 'Quran translations'],
  ];
  const catName = (code, lang) => { const c = CATS.find((x) => x[0] === code); return c ? c[lang === 'ar' ? 1 : 2] : ''; };

  // Tidy the names: no "Radio " prefix, no decorative dashes or stars.
  const tidy = (s) => String(s || '').replace(/^\s*(radio|اذاعة|أذاعة)\s+/i, '').replace(/[*\-–_]+\s*$/g, '').replace(/^[*\-–_\s]+/g, '').replace(/\s{2,}/g, ' ').trim();
  const hasArabic = (s) => /[؀-ۿ]/.test(s);
  const noMarks = (s) => String(s || '').replace(/[ً-ْٰ]/g, '');

  function merge(ar, en) {
    const byId = new Map(en.map((x) => [x.id, x]));
    return ar.map((a) => {
      const e = byId.get(a.id) || {};
      const enName = tidy(e.name);
      const mujawwad = /mojawwad/i.test(a.stream_url);
      return {
        key: a.stream_url, url: a.stream_url.replace(/^http:/, 'https:'), id: a.id,
        cat: a.category ? a.category.code : '', live: a.category && a.category.code === 'saudi_quran_radio',
        ar: tidy(a.name), en: enName && !hasArabic(enName) ? enName : '',
        rw: a.riwayah ? { ar: noMarks(a.riwayah.name), en: e.riwayah ? e.riwayah.name : '' } : (mujawwad ? { ar: 'مجوّد', en: 'Mujawwad' } : null),
        playlist: !!a.is_playlist,
      };
    });
  }

  function cached() { try { return JSON.parse(get(KEY, 'null')); } catch (e) { return null; } }

  // Resolves to { fetched, stations } (new or saved), or the saved list / null if it cannot load.
  async function load(force = false) {
    const c = cached();
    if (c && !force && Date.now() - c.fetched < MAX_AGE) return c;
    if (!navigator.onLine) return c;
    try {
      const [ar, en] = await Promise.all(['ar', 'en'].map(async (l) => {
        const res = await fetch(API + l, { cache: 'no-store' });
        if (!res.ok) throw new Error(res.status);
        const j = await res.json();
        if (!Array.isArray(j.data) || !j.data.length) throw new Error('bad data');
        return j.data;
      }));
      const out = { fetched: Date.now(), stations: merge(ar, en) };
      set(KEY, JSON.stringify(out));
      return out;
    } catch (e) {
      return c;
    }
  }

  // Every station, Saudi Quran Radio first (the built-in one if the list does not have it).
  function stations(list) {
    const all = (list && list.stations) || [];
    // MP3Quran lists Saudi Quran Radio too (the radiojar link): show it once, as our SBA entry.
    return [...SBA, ...all.filter((s) => !s.live && !SBA.some((b) => b.key === s.key || b.alt === s.key))];
  }

  const name = (s, lang) => (lang === 'en' && s.en ? s.en : s.ar);
  const favs = () => { try { return JSON.parse(get('radio.favs', '[]')) || []; } catch (e) { return []; } };

  // One line for the tile on the start screen: the last station played.
  function short(lang) {
    const last = get('radio.last');
    if (!last) return '';
    const s = stations(cached()).find((x) => x.key === last);
    return s ? (lang === 'ar' ? `آخر محطة: ${name(s, lang)}` : `Last station: ${name(s, lang)}`) : '';
  }

  window.Radio = { load, cached, stations, name, favs, short, CATS, catName, SAUDI, NIDA };
})();
