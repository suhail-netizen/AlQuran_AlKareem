// Credits and sources: every source, licence and thank-you of every app, gathered on one page.
// The apps no longer show their own credit lines; when you add a source to an app, add it here.
// Tafsir works come from ../quran/tafsir/catalog.json (tools/build_tafsir.py), so a new work shows up by itself.
// ?from=quran|account|menu says where the Back button goes (default: the apps menu).
(function () {
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';
  const from = new URLSearchParams(location.search).get('from') || 'menu';

  const T = {
    ar: {
      title: 'المصادر والشكر',
      copyright: '© 2026 وقف مُتسامي. جميع الحقوق محفوظة.',
      intro: 'نشكر كل من أتاح عمله ليُستخدم في هذه التطبيقات. هنا مصدر كل نص وصورة وخط وبيانات، وترخيص كل منها، مرتّبة حسب التطبيق. نص القرآن الكريم لا يُغيَّر، وكل عمل يُعرض كما نشره أصحابه.',
      back: { quran: 'المصحف', account: 'حسابي', menu: 'الرئيسية' },
      what: 'المحتوى', licence: 'الترخيص', source: 'المصدر', checked: 'المراجعة',
      tafsirHead: 'التفسير والترجمة (تُحمَّل عند القراءة)',
    },
    en: {
      title: 'Credits and sources',
      copyright: '© 2026 Mutasami Endowment. All rights reserved.',
      intro: 'With thanks to everyone whose work is used in these apps. Here is where every text, image, font and piece of data comes from, and its licence, grouped by app. The Quranic text is never altered, and every work is shown as its authors published it.',
      back: { quran: 'Quran', account: 'My account', menu: 'Home' },
      what: 'Content', licence: 'Licence', source: 'Source', checked: 'Checked',
      tafsirHead: 'Tafsir and translation (loaded as you read)',
    },
  }[lang];

  // Each item: what it is, its name, who made it, its licence, a note, and a link (plain text in kiosk mode).
  const GROUPS = [
    {
      id: 'quran', badge: true, icon: '../brand/badges/quran-light.svg', name: { ar: 'القرآن الكريم', en: 'Al-Quran Al-Kareem' },
      items: [
        {
          what: { ar: 'صفحات المصحف', en: 'Mushaf pages' },
          name: { ar: 'مصحف المدينة النبوية، النسخة الرقمية المجانية', en: 'The free digital Madinah Mushaf' },
          by: { ar: 'مجمع الملك فهد لطباعة المصحف الشريف', en: "King Fahd Glorious Qur'an Printing Complex" },
          lic: { ar: 'يأذن المجمع باستخدامه مجانًا في المواقع والبرامج، وطباعة المصاحف للبيع حقٌّ للمجمع وحده.', en: 'The Complex allows free use in websites and software; printing Mushafs for sale is reserved to the Complex.' },
          link: 'https://dm.qurancomplex.gov.sa/rights/',
        },
        {
          what: { ar: 'الصفحات المتجهة ومواضع الآيات', en: 'Vector pages and ayah regions' },
          name: { ar: 'مشروع quran-svg', en: 'The quran-svg project' },
          by: { ar: 'Quran.ws', en: 'Quran.ws' },
          lic: { ar: 'CC BY 4.0', en: 'CC BY 4.0' },
          link: 'https://github.com/quranpedia/quran-svg',
        },
        {
          what: { ar: 'خط المصحف', en: 'Mushaf font' },
          name: { ar: 'خط حفص الحاسوبي، الإصدار 3.0', en: 'KFGQPC Uthmanic Script HAFS, version 3.0' },
          by: { ar: 'مجمع الملك فهد لطباعة المصحف الشريف', en: "King Fahd Glorious Qur'an Printing Complex" },
          lic: { ar: 'مجاني للاستخدام والنسخ والتوزيع، ولا يُباع ولا يُعدَّل، لذا يُستخدم كما هو.', en: 'Free to use, copy and distribute, but not to sell or modify, so it is used unchanged.' },
          link: 'https://fonts.qurancomplex.gov.sa',
        },
        {
          what: { ar: 'التقسيم الموضوعي', en: 'Thematic division' },
          name: { ar: 'موضوعات الآيات وألوانها', en: 'The themes of the ayahs and their colours' },
          note: { ar: 'رُوجعت مع جداول «التقسيم الموضوعي» المطبوعة. الألوان والعلامات تُرسم حول النص وتحته، ولا يُغيَّر النص.', en: 'Checked against the printed thematic division tables. Colours and markers are drawn around and beneath the text, which is never altered.' },
        },
        {
          what: { ar: 'نص البحث', en: 'Search text' },
          name: { ar: 'نص القرآن المبسّط، الإصدار 1.0.2', en: 'Tanzil Quran Text (Simple), version 1.0.2' },
          by: { ar: 'مشروع تنزيل', en: 'Tanzil Project' },
          lic: { ar: 'CC BY 3.0، يُنقل كما هو مع ذكر المصدر.', en: 'CC BY 3.0, copied verbatim with its source named.' },
          link: 'https://tanzil.net',
        },
        {
          what: { ar: 'جذور الكلمات في البحث', en: 'Word roots for search' },
          name: { ar: 'المدوّنة القرآنية العربية، الإصدار 0.4', en: 'Quranic Arabic Corpus, version 0.4' },
          by: { ar: 'جامعة ليدز', en: 'University of Leeds' },
          lic: { ar: 'GNU GPL، دون تعديل.', en: 'GNU GPL, unchanged.' },
          note: { ar: 'رُوجعت مع قائمة جذور مستقلة لمركز نور (CRCIS) فاتفقتا في 99% من المواضع.', en: 'Checked against an independent root list by CRCIS (Noor); they agree on 99% of places.' },
          link: 'https://corpus.quran.com',
        },
        { tafsir: true },
        {
          what: { ar: 'التلاوة', en: 'Recitation' },
          name: { ar: 'علي الحذيفي، ومحمود خليل الحصري (مرتّل والمعلّم)، ومحمد صدّيق المنشاوي، ومحمد أيوب', en: 'Ali al-Huthaify, Mahmoud Khalil al-Husary (Murattal and Muallim), Muhammad Siddiq al-Minshawi and Muhammad Ayyub' },
          by: { ar: 'تسجيلات آية بآية من موقع EveryAyah', en: 'Ayah-by-ayah recordings from EveryAyah' },
          note: { ar: 'حقوق التسجيلات لأصحابها، وتُستخدم مجانًا دون تعديل التلاوة. ضُغطت للتطبيق (Opus بمعدل 40 ك.ب/ث) لتصغير حجمها.', en: 'The recordings belong to their reciters and producers and are used free of charge, with the recitation unchanged. They are compressed for the app (Opus, 40 kbps) to keep downloads small.' },
          link: 'https://everyayah.com',
        },
        {
          what: { ar: 'برمجيات', en: 'Software' },
          name: { ar: 'Swiper 11 لتقليب الصفحات', en: 'Swiper 11, for turning pages' },
          by: { ar: 'Vladimir Kharlampidi', en: 'Vladimir Kharlampidi' },
          lic: { ar: 'MIT', en: 'MIT' },
          link: 'https://swiperjs.com',
        },
      ],
    },
    {
      id: 'hadith', badge: true, icon: '../brand/badges/hadith-light.svg', name: { ar: 'الحديث الشريف', en: 'Al-Hadith As-Shareef' },
      items: [
        {
          what: { ar: 'نص الأربعين النووية', en: "Arabic text of An-Nawawi's Forty" },
          name: { ar: 'الأربعون النووية، مع زيادات ابن رجب', en: "An-Nawawi's Forty, with Ibn Rajab's additions" },
          by: { ar: 'تكوين الراسخين (takw.in)', en: 'Takwin Al-Rasikhin (takw.in)' },
          note: { ar: 'نُقل النص كما نشره الموقع ورُوجع معه حرفًا بحرف، ولم يُغيَّر.', en: 'The text is shown as the site publishes it, checked against it letter by letter, and not altered.' },
          link: 'https://takw.in',
        },
        {
          what: { ar: 'الترجمة الإنجليزية (الأحاديث 1 إلى 42)', en: 'English translation (hadith 1 to 42)' },
          name: { ar: "Nawawi's Forty Hadith", en: "Nawawi's Forty Hadith" },
          by: { ar: 'Salaf.Com', en: 'Salaf.Com' },
          lic: { ar: '© Salaf.Com', en: '© Salaf.Com' },
          link: 'https://www.nawawis40hadith.com/nw/',
        },
        {
          what: { ar: 'قراءة الأربعين النووية وعمدة الأحكام وبلوغ المرام', en: "Reading of An-Nawawi's Forty, Umdat al-Ahkam and Bulugh al-Maram" },
          name: { ar: 'صوت آلي (Iapetus)', en: 'Computer voice (Iapetus)' },
          by: { ar: 'Google Gemini 3.8 Flash TTS', en: 'Google Gemini 3.8 Flash TTS' },
          note: { ar: 'القراءة مولّدة آليًا من النص بعد إكمال تشكيله، وليست بصوت قارئ. وهي قيد المراجعة، وقد يقع فيها خطأ في النطق أو التشكيل.', en: 'Generated by computer from the text with its vowel marks completed; it is not a person reading. It is under review and may contain mistakes in pronunciation or vowels.' },
          link: 'https://ai.google.dev/gemini-api/docs/speech-generation',
        },
        {
          what: { ar: 'نص عمدة الأحكام', en: 'Arabic text of Umdat al-Ahkam' },
          name: { ar: 'العمدة في الأحكام، للحافظ عبد الغني المقدسي (متون طالب العلم، تحقيق د. عبد المحسن القاسم)', en: "Al-Umdah fi al-Ahkam by al-Hafiz Abd al-Ghani al-Maqdisi (Mutun Talib al-Ilm, ed. Dr Abd al-Muhsin al-Qasim)" },
          by: { ar: 'حديث إم في (Hadithmv)', en: 'Hadithmv' },
          note: { ar: 'النص كما نشره الموقع، ولون كلام النبي ﷺ كما في النسخة المطبوعة.', en: "The text as the site publishes it; the Prophet's words are marked as in the printed edition." },
          link: 'https://hadithmv.github.io/books-uc/HDT-umdathulAhkam.html',
        },
        {
          what: { ar: 'نص بلوغ المرام وأحكام أحاديثه', en: 'Arabic text of Bulugh al-Maram and its grades' },
          name: { ar: 'بلوغ المرام من أدلة الأحكام، للحافظ ابن حجر العسقلاني (تحقيق سمير بن أمين الزهيري، دار الفلق، الرياض)', en: 'Bulugh al-Maram min Adillat al-Ahkam by al-Hafiz Ibn Hajar al-Asqalani (ed. Samir al-Zuhairi, Dar al-Falaq, Riyadh)' },
          by: { ar: 'المكتبة الشاملة', en: 'al-Maktaba al-Shamila' },
          note: { ar: 'النص كما في المكتبة الشاملة دون الحواشي، والحكم على كل حديث من حواشي المحقق.', en: "The text as al-Maktaba al-Shamila publishes it, without the footnotes; each hadith's grade is from the editor's footnotes." },
          link: 'https://shamela.ws/book/9111',
        },
        {
          what: { ar: 'موسوعة الأحاديث: الأحاديث وشروحها وفوائدها وترجمتها الإنجليزية', en: 'Hadith Encyclopedia: the hadith, their explanations, benefits and English translation' },
          name: { ar: 'موسوعة الأحاديث النبوية المترجمة', en: 'Encyclopedia of Translated Prophetic Hadiths (HadeethEnc)' },
          by: { ar: 'HadeethEnc.com', en: 'HadeethEnc.com' },
          lic: { ar: 'يُسمح بالاستخدام دون اتصال مع ذكر المصدر', en: 'Offline use allowed with credit to the source' },
          note: { ar: 'النصوص كما ينشرها الموقع دون تغيير، ومرتبة على موضوعاته.', en: "The text as the site publishes it, unchanged, arranged by the site's topics." },
          link: 'https://hadeethenc.com',
        },
      ],
    },
    {
      id: 'prayer', badge: true, icon: '../brand/badges/prayer-light.svg', name: { ar: 'مواقيت الصلاة', en: 'Prayer times' },
      items: [
        {
          what: { ar: 'حساب المواقيت', en: 'Prayer time calculation' },
          name: { ar: 'Adhan، يعمل على الجهاز دون إنترنت', en: 'Adhan, running on the tablet without the internet' },
          by: { ar: 'Batoul Apps', en: 'Batoul Apps' },
          lic: { ar: 'MIT', en: 'MIT' },
          link: 'https://github.com/batoulapps/adhan-js',
        },
        {
          what: { ar: 'تقويم أم القرى', en: 'Umm al-Qura calendar' },
          name: { ar: 'جدول أشهر أم القرى الرسمي، 1343 إلى 1500 هـ', en: 'The official Umm al-Qura month table, 1343 to 1500 AH' },
          by: { ar: 'مكتبة hijri-converter، محمد الشهري', en: 'The hijri-converter library, Mohammed Alshehri' },
          lic: { ar: 'MIT', en: 'MIT' },
          link: 'https://github.com/dralshehri/hijri-converter',
        },
        {
          what: { ar: 'قائمة المدن', en: 'City list' },
          name: { ar: 'المدن التي يزيد سكانها على 15,000 نسمة', en: 'Cities with more than 15,000 people' },
          by: { ar: 'GeoNames، وأسماء الدول من i18n-iso-countries', en: 'GeoNames; country names from i18n-iso-countries' },
          lic: { ar: 'GeoNames: CC BY 4.0. i18n-iso-countries: MIT.', en: 'GeoNames: CC BY 4.0. i18n-iso-countries: MIT.' },
          link: 'https://www.geonames.org',
        },
        {
          what: { ar: 'اتجاه القبلة وموضع الشمس والقمر', en: 'Qibla direction, and where the sun and moon are' },
          name: { ar: 'القبلة من Adhan، والشمس والقمر من Astronomy Engine، على الجهاز دون إنترنت', en: 'Qibla from Adhan; sun and moon from Astronomy Engine; on the tablet without the internet' },
          by: { ar: 'Batoul Apps؛ Don Cross', en: 'Batoul Apps; Don Cross' },
          lic: { ar: 'MIT', en: 'MIT' },
          link: 'https://github.com/cosinekitty/astronomy',
        },
        {
          what: { ar: 'الأذان', en: 'The Athan' },
          name: { ar: 'تسجيل الأذان في تنبيه دخول وقت الصلاة', en: 'The Athan recording in the prayer-time alert' },
          by: { ar: 'بصوت محمد بن مروان قصاص', en: 'Voice of Muhammad bin Marwan Qassas' },
          lic: { ar: 'قدّمه وقف مُتسامي لهذا التطبيق.', en: 'Provided by the Mutasami Endowment for this app.' },
        },
      ],
    },
    {
      id: 'calendar', badge: true, icon: '../brand/badges/calendar-light.svg', name: { ar: 'التقويم', en: 'Calendar' },
      items: [
        {
          what: { ar: 'أطوار القمر وشروقه وغروبه', en: 'Moon phases, moonrise and moonset' },
          name: { ar: 'Astronomy Engine، يعمل على الجهاز دون إنترنت', en: 'Astronomy Engine, running on the tablet without the internet' },
          by: { ar: 'Don Cross', en: 'Don Cross' },
          lic: { ar: 'MIT', en: 'MIT' },
          link: 'https://github.com/cosinekitty/astronomy',
        },
        {
          what: { ar: 'صورة القمر', en: 'Moon photo' },
          name: { ar: 'صورة البدر من Dial-A-Moon', en: 'Full Moon photo from Dial-A-Moon' },
          by: { ar: 'استوديو التصوير العلمي في ناسا (NASA SVS)', en: "NASA's Scientific Visualization Studio (SVS)" },
          lic: { ar: 'ملكية عامة', en: 'Public domain' },
          link: 'https://svs.gsfc.nasa.gov',
        },
        {
          what: { ar: 'التقويم الهجري', en: 'Hijri calendar' },
          name: { ar: 'يتبع إعدادات مواقيت الصلاة', en: 'Follows the prayer times settings' },
          note: { ar: 'انظر مصادر «مواقيت الصلاة» أعلاه.', en: 'See the Prayer times sources above.' },
        },
      ],
    },
    {
      id: 'radio', badge: true, icon: '../brand/badges/radio-light.svg', name: { ar: 'البث المباشر (مرئي ومسموع)', en: 'Live (watch and listen)' },
      items: [
        {
          what: { ar: 'بث مرئي', en: 'Live TV' },
          name: { ar: 'قناة القرآن الكريم وقناة السنة النبوية', en: 'Holy Quran TV and Sunnah TV' },
          by: { ar: 'هيئة الإذاعة والتلفزيون السعودية، عبر شبكة التوزيع Globecast', en: 'Saudi Broadcasting Authority, through the Globecast distribution network' },
          note: { ar: 'يحتاج البث إلى الإنترنت، ولا يُحفظ أي شيء منه على الجهاز.', en: 'Live TV needs the internet. Nothing of it is saved on the tablet.' },
          link: 'https://aloula.sba.sa',
        },
        {
          what: { ar: 'بث مسموع', en: 'Live radio' },
          name: { ar: 'إذاعة القرآن الكريم وإذاعة نداء الإسلام', en: 'Holy Quran Radio and Nida Al-Islam Radio' },
          by: { ar: 'هيئة الإذاعة والتلفزيون السعودية، البث العام عبر منصة Saudi Radio+ ‏(radioplus.sba.sa)', en: 'Saudi Broadcasting Authority, public broadcast through the Saudi Radio+ platform (radioplus.sba.sa)' },
          note: { ar: 'يحتاج البث إلى الإنترنت، ولا يُحفظ أي صوت على الجهاز.', en: 'Live radio needs the internet. No audio is saved on the tablet.' },
          link: 'https://radioplus.sba.sa',
        },
        {
          what: { ar: 'بث مسموع', en: 'Live radio' },
          name: { ar: 'إذاعة القرآن الكريم من سلطنة عُمان', en: 'Oman Holy Quran Radio' },
          by: { ar: 'وزارة الإعلام، سلطنة عُمان (منصة عين)', en: 'Ministry of Information, Sultanate of Oman (Ayn platform)' },
          link: 'https://ayn.om',
        },
        {
          what: { ar: 'بث مسموع', en: 'Live radio' },
          name: { ar: 'إذاعة القرآن الكريم من الأردن', en: 'Jordan Holy Quran Radio' },
          by: { ar: 'مؤسسة الإذاعة والتلفزيون الأردنية', en: 'Jordan Radio and Television Corporation (JRTV)' },
          link: 'https://www.jrtv.gov.jo',
        },
        {
          what: { ar: 'بث مسموع', en: 'Live radio' },
          name: { ar: 'إذاعة القرآن الكريم من الشارقة', en: 'Sharjah Holy Quran Radio' },
          by: { ar: 'هيئة الشارقة للإذاعة والتلفزيون', en: 'Sharjah Broadcasting Authority' },
        },
        {
          what: { ar: 'بث مسموع', en: 'Live radio' },
          name: { ar: 'إذاعة القرآن الكريم من القاهرة', en: 'Egypt Holy Quran Radio (Cairo)' },
          by: { ar: 'الهيئة الوطنية للإعلام (ماسبيرو)، جمهورية مصر العربية', en: 'National Media Authority (Maspero), Egypt' },
          link: 'https://misrquran.gov.eg',
        },
        {
          what: { ar: 'مشغّل البث (المرئي والمسموع)', en: 'Stream player (TV and radio)' },
          name: { ar: 'hls.js', en: 'hls.js' },
          by: { ar: 'Dailymotion والمساهمون', en: 'Dailymotion and contributors' },
          lic: { ar: 'ترخيص Apache 2.0', en: 'Apache License 2.0' },
          link: 'https://github.com/video-dev/hls.js',
        },
      ],
    },
    {
      id: 'weather', badge: true, icon: '../brand/badges/weather-light.svg', name: { ar: 'الطقس', en: 'Weather' },
      items: [
        {
          what: { ar: 'بيانات الطقس', en: 'Weather data' },
          name: { ar: 'Open-Meteo.com', en: 'Open-Meteo.com' },
          by: { ar: 'من نماذج الطقس العالمية والوطنية، مثل ECMWF وDWD ICON وNOAA GFS', en: 'From global and national weather models, such as ECMWF, DWD ICON and NOAA GFS' },
          lic: { ar: 'CC BY 4.0، مجاني للاستخدام غير التجاري.', en: 'CC BY 4.0, free for non-commercial use.' },
          link: 'https://open-meteo.com',
        },
      ],
    },
    {
      id: 'look', icon: '../brand/logo-gold.svg', tile: true, name: { ar: 'شاشة البداية والتصميم', en: 'Start screen and design' },
      items: [
        {
          what: { ar: 'الشعار والهوية', en: 'Logo and identity' },
          name: { ar: 'هوية وقف مُتسامي', en: 'The Mutasami Endowment identity' },
          by: { ar: 'وقف مُتسامي', en: 'Mutasami Endowment' },
          lic: { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
        },
        {
          what: { ar: 'شعار تسامى', en: 'Tasāmā logo' },
          name: { ar: '«تسامى» بخط عربي', en: '«تسامى» in Arabic calligraphy' },
          by: { ar: 'وقف مُتسامي', en: 'Mutasami Endowment' },
          lic: { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
        },
        {
          what: { ar: 'البسملة في شاشة الترحيب', en: 'Welcome screen Bismillah' },
          name: { ar: 'Bismillah Calligraphy3', en: 'Bismillah Calligraphy3' },
          by: { ar: 'الخطاط Warraich Sahib، من ويكيميديا كومنز', en: 'Calligraphy by Warraich Sahib, Wikimedia Commons' },
          lic: { ar: 'ملكية عامة (CC0)', en: 'Public domain (CC0)' },
          link: 'https://commons.wikimedia.org',
        },
        {
          what: { ar: 'الخطوط', en: 'Fonts' },
          name: { ar: 'Amiri و Cormorant Garamond', en: 'Amiri and Cormorant Garamond' },
          by: { ar: 'Khaled Hosny (Amiri)، وChristian Thalmann (Cormorant)', en: 'Khaled Hosny (Amiri); Christian Thalmann (Cormorant)' },
          lic: { ar: 'SIL Open Font License 1.1', en: 'SIL Open Font License 1.1' },
          link: 'https://fonts.google.com',
        },
      ],
    },
  ];

  const L = (o) => (o ? o[lang] || o.en || '' : '');

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function itemEl(it) {
    const li = el('li', 'item');
    if (it.what) li.appendChild(el('div', 'item-what', L(it.what)));
    if (it.name) li.appendChild(el('div', 'item-name', L(it.name)));
    if (it.by) li.appendChild(el('div', 'item-by', L(it.by)));
    if (it.lic) {
      const p = el('div', 'item-lic');
      p.appendChild(el('b', '', `${T.licence}: `));
      p.appendChild(document.createTextNode(L(it.lic)));
      li.appendChild(p);
    }
    if (it.note) li.appendChild(el('div', 'item-note', L(it.note)));
    if (it.link) {
      const p = el('div', 'item-link');
      const shown = it.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
      // Links would leave the app on the kiosk tablets: show the address as plain text there.
      const a = KIOSK ? el('bdi', '', shown) : Object.assign(el('a', '', shown), { href: it.link, target: '_blank', rel: 'noopener' });
      a.dir = 'ltr';
      p.appendChild(a);
      li.appendChild(p);
    }
    return li;
  }

  // Tafsir and translations, from the reader's catalogue (name, author, licence, where the text was taken and checked).
  function tafsirItems(catalog) {
    return catalog.map((w) => {
      const [src, chk] = L(w.shown).split(' · ');
      const note = [src, chk].filter(Boolean).join(lang === 'ar' ? '، ' : '; ');
      return {
        what: w.kind === 'translation' ? { ar: 'ترجمة معاني القرآن', en: 'Translation of the meanings' }
          : w.kind === 'words' ? { ar: 'معاني الكلمات', en: 'Word meanings' } : { ar: 'تفسير', en: 'Tafsir' },
        name: w.name, by: w.by, lic: w.licence, note: { ar: note, en: note },
      };
    });
  }

  // A copy of viewer/tafsir/catalog.json for when it cannot be read (first visit offline).
  const TAFSIR_FALLBACK = [
    {
      kind: 'tafsir',
      name: {ar: "التفسير الميسر", en: "Al-Tafsir Al-Muyassar (Arabic)"},
      by: {ar: "مجمع الملك فهد لطباعة المصحف الشريف", en: "King Fahd Glorious Quran Printing Complex"},
      licence: {ar: "من إصدار مجمع الملك فهد لطباعة المصحف الشريف. يُعرض كما هو دون تعديل، مع ذكر المصدر.", en: "Published by the King Fahd Glorious Quran Printing Complex. Shown unchanged, with attribution."},
      shown: {ar: "المصدر: Tanzil.net · رُوجع مع نسخة Quran.com", en: "Source: Tanzil.net · checked against Quran.com"},
    },
    {
      kind: 'tafsir',
      name: {ar: "المختصر في تفسير القرآن الكريم", en: "Al-Mukhtasar in Interpreting the Noble Quran (Arabic)"},
      by: {ar: "مركز تفسير للدراسات القرآنية", en: "Tafsir Center for Quranic Studies"},
      licence: {ar: "من إصدار مركز تفسير للدراسات القرآنية عبر موسوعة القرآن الكريم (QuranEnc.com)، التي تأذن بإعادة نشره دون تعديل مع ذكر الناشر والمصدر.", en: "Published by the Tafsir Center for Quranic Studies on QuranEnc.com, which allows republishing without changes, naming the publisher and the source."},
      shown: {ar: "المصدر: QuranEnc.com · رُوجع مع نسخة Quran.com", en: "Source: QuranEnc.com · checked against Quran.com"},
    },
    {
      kind: 'tafsir',
      name: {ar: "تفسير الجلالين", en: "Tafsir Al-Jalalayn (Arabic)"},
      by: {ar: "جلال الدين المحلي وجلال الدين السيوطي", en: "Jalal al-Din al-Mahalli and Jalal al-Din al-Suyuti"},
      licence: {ar: "تفسير تراثي (القرن التاسع الهجري) في الملك العام. النص الرقمي من Tanzil.net، يُعرض كما هو مع ذكر المصدر.", en: "A classical tafsir (15th century), in the public domain. Digital text from Tanzil.net, shown unchanged with attribution."},
      shown: {ar: "المصدر: Tanzil.net · رُوجع مع نسخة Quran.com", en: "Source: Tanzil.net · checked against Quran.com"},
    },
    {
      kind: 'words',
      name: {ar: "السراج في بيان غريب القرآن", en: "Al-Siraj: meanings of difficult words (Arabic)"},
      by: {ar: "د. محمد بن عبد العزيز الخضيري", en: "Dr. Muhammad ibn Abdulaziz al-Khudairi"},
      licence: {ar: "منشور في موسوعة القرآن الكريم (QuranEnc.com)، التي تأذن بإعادة نشره دون تعديل مع ذكر الناشر والمصدر.", en: "Published on QuranEnc.com, which allows republishing without changes, naming the publisher and the source."},
      shown: {ar: "المصدر: QuranEnc.com · رُوجع مع نسخة fawazahmed0", en: "Source: QuranEnc.com · checked against the fawazahmed0 copy"},
    },
    {
      kind: 'translation',
      name: {ar: "صحيح انترناشونال (ترجمة إنجليزية)", en: "Saheeh International (English translation)"},
      by: {ar: "صحيح انترناشونال، دار أبي القاسم", en: "Saheeh International, Dar Abul-Qasim"},
      licence: {ar: "© صحيح انترناشونال. للاستخدام غير التجاري مع ذكر المصدر ودون تعديل (شروط Tanzil.net).", en: "© Saheeh International. Non-commercial use with attribution and without changes (Tanzil.net terms)."},
      shown: {ar: "المصدر: Tanzil.net · رُوجع مع نسخة QuranEnc.com", en: "Source: Tanzil.net · checked against QuranEnc.com"},
    },
  ];

  function render(catalog) {
    const box = $('groups'), jump = $('jump');
    box.replaceChildren(); jump.replaceChildren();
    for (const g of GROUPS) {
      const sec = el('section', 'card group');
      sec.id = `g-${g.id}`;
      const head = el('div', 'group-head');
      const img = el('img', g.tile ? 'tile' : g.badge ? 'badge' : ''); img.src = badgeSrc(g); img.alt = '';
      head.append(img, el('h2', '', L(g.name)));
      sec.appendChild(head);
      const ul = el('ul', 'items');
      for (const it of g.items) {
        if (it.tafsir) tafsirItems(catalog).forEach((t) => ul.appendChild(itemEl(t)));
        else ul.appendChild(itemEl(it));
      }
      sec.appendChild(ul);
      box.appendChild(sec);

      const a = el('a', '', '');
      a.href = `#g-${g.id}`;
      const ji = el('img', g.tile ? 'tile' : g.badge ? 'badge' : ''); ji.src = badgeSrc(g); ji.alt = '';
      a.append(ji, document.createTextNode(L(g.name)));
      a.addEventListener('click', (e) => { e.preventDefault(); sec.scrollIntoView({ block: 'start' }); });
      jump.appendChild(a);
    }
  }

  // Apps show their menu badge (family colour; the deeper dark file in dark mode), as in the apps menu.
  function badgeSrc(g) {
    return g.badge && document.documentElement.getAttribute('data-theme') === 'dark' ? g.icon.replace('-light.svg', '-dark.svg') : g.icon;
  }

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  render(TAFSIR_FALLBACK);
  fetch('../quran/tafsir/catalog.json')
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((c) => { if (Array.isArray(c) && c.length) render(c); })
    .catch(() => {});

  const BACK = { quran: '../quran/', account: '../#account', menu: '../#menu' };
  $('back-label').textContent = T.back[from] || T.back.menu;
  // Back to the apps menu uses the same house icon and label as every app; back to the reader
  // or My account keeps the chevron (design review, Dec 16 2026).
  if (!BACK[from] || from === 'menu') $('back-btn').querySelector('svg').innerHTML = '<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>';
  $('back-btn').addEventListener('click', () => { if (BACK[from] && from !== 'menu') Nav.back(BACK[from]); else Nav.home(); });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    try { localStorage.setItem('app.lang', lang === 'ar' ? 'en' : 'ar'); } catch (e) { /* ignore */ }
    location.reload();
  });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes.
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { Nav.sleep(); }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }
})();
