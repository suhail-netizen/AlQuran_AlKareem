// ------------------------------------------------------------------
// Help pages: a "?" button in each app's top bar that opens a short "How to use" page for that app,
// with numbered steps and a picture of the screen for each step, in Arabic and English.
//
//   Load it on a page after theme.js:   <script src="../help/help.js" data-app="hadith" defer></script>
//   The button goes beside the page's language button (#lang-btn, or #menu-lang / #settings-lang on the
//   start screen's apps menu and My account), at the end of the button's group, with the same look.
//   Window.Help.open('prayer') opens a page from code (the reader's "How to use" link does this).
//
// The text is in PAGES below. Pictures are help/img/<app>-<step>-<ar|en>.webp, made by
// tools/make_help_shots.js (run it again after changing a screen; see docs/DEVELOPMENT.md).
// The help follows the app's language, and its own switch shows it in the other language
// without changing the app's language.
// ------------------------------------------------------------------
(function () {
  var script = document.currentScript;
  var BASE = script ? script.src.replace(/help\.js(\?.*)?$/, '') : '../help/';
  var PAGE_APP = (script && script.dataset.app) || '';

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = BASE + 'help.css';
  document.head.appendChild(css);

  var UI = {
    ar: { btn: 'مساعدة', kicker: 'طريقة الاستخدام', other: 'English', close: 'إغلاق', done: 'تم', tip: 'تلميح:' },
    en: { btn: 'Help', kicker: 'How to use', other: 'العربية', close: 'Close', done: 'Done', tip: 'Tip:' },
  };

  // Each page: title, a one-line intro, 3 to 6 steps (h = heading, p = text, img = has a picture), and an optional tip.
  var PAGES = {
    quran: {
      badge: 'quran',
      title: { ar: 'القرآن الكريم', en: 'Al-Quran Al-Kareem' },
      intro: { ar: 'مصحف المدينة كاملًا، مع البحث والتفسير، ويعمل دون إنترنت.', en: 'The whole Madinah Mushaf, with search and tafsir. It works without the internet.' },
      steps: [
        { h: { ar: 'تقليب الصفحات', en: 'Turning pages' },
          p: { ar: 'اسحب الصفحة يمينًا أو يسارًا، أو اضغط زرَّي <b>«التالية»</b> و<b>«السابقة»</b> أسفل الشاشة. يفتح المصحف دائمًا على آخر صفحة قرأتها.', en: 'Swipe the page left or right, or tap <b>Next</b> and <b>Previous</b> at the bottom. The Mushaf reads right to left, so the next page is to the left. It always opens on the last page you read.' }, img: 1 },
        { h: { ar: 'الفهرس', en: 'The Index' },
          p: { ar: 'زر <b>«الفهرس»</b> أعلى الشاشة يفتح السور والأجزاء والمحفوظات والتفاسير. اضغط أي سورة أو جزء للانتقال إليه، أو اكتب رقم الصفحة.', en: 'The <b>Index</b> button at the top opens the surahs, juz, bookmarks and tafsir works. Tap a surah or juz to go there, or type a page number.' }, img: 1 },
        { h: { ar: 'تفسير الآية', en: 'Tafsir of an ayah' },
          p: { ar: 'اضغط مطوّلًا على أي آية (نصف ثانية) ليظهر تفسيرها. اختر التفسير من الأزرار، و<b>«مقارنة»</b> لعرض أكثر من تفسير معًا، و<b>«اختيار»</b> لتحديد التفاسير الظاهرة.', en: 'Press and hold any ayah (half a second) to see its tafsir. Pick a tafsir from the buttons, <b>Compare</b> to see several together, or <b>Choose</b> to set which ones show.' }, img: 1 },
        { h: { ar: 'الاستماع إلى التلاوة', en: 'Listening to the recitation' },
          p: { ar: 'زر <b>«استماع»</b> أعلى الشاشة يبدأ التلاوة من أول الصفحة، وزر التشغيل عند الضغط المطوّل على آية يبدأ منها. تضيء الآية المتلوّة وتُقلَّب الصفحات وحدها. من الشريط السفلي: الإيقاف، و<b>«آية واحدة»</b> أو <b>«متواصل»</b>، والتكرار، واضغط اسم القارئ لتغييره.', en: 'The <b>Listen</b> button at the top starts the recitation at the top of the page; the play button when you press and hold an ayah starts there. The ayah being recited lights up and the pages turn by themselves. The player bar has pause, <b>One ayah</b> or <b>Continuous</b>, and repeat; tap the reciter\'s name to change it.' }, img: 1 },
        { h: { ar: 'البحث في القرآن', en: 'Searching the Quran' },
          p: { ar: 'زر <b>«بحث»</b> يبحث بكلمة أو بجذر أو باسم السورة، ويعمل دون اتصال. اضغط أي نتيجة لتنتقل إلى صفحتها وآيتها.', en: 'The <b>Search</b> button finds a word, a root or a surah name, even offline. Tap a result to go to its page and ayah.' }, img: 1 },
        { h: { ar: 'حفظ الصفحة', en: 'Bookmarks' },
          p: { ar: 'زر <b>«حفظ الصفحة»</b> يضيف الصفحة إلى المحفوظات. تجدها في <b>«الفهرس»</b> ثم <b>«المحفوظات»</b>.', en: 'The <b>Bookmark</b> button saves the page. Find it again in the <b>Index</b>, under <b>Bookmarks</b>.' }, img: 1 },
        { h: { ar: 'ملء الشاشة', en: 'Full screen' },
          p: { ar: 'زر <b>«ملء الشاشة»</b> يُخفي الأشرطة لتملأ الصفحة الشاشة. المس الصفحة مرة واحدة لتظهر الأزرار، ثم تختفي وحدها بعد ثوانٍ.', en: 'The <b>Full screen</b> button hides the bars so the page fills the screen. Tap the page once to bring the buttons back; they hide again after a few seconds.' }, img: 1 },
      ],
      tip: { ar: 'من «الفهرس» أيضًا: علامات الركوع والختمة، وإطفاء التلوين الموضوعي لقراءة صفحة بيضاء.', en: 'Also in the Index: ruku and khatm markers, and a switch to turn the thematic colours off for a plain page.' },
    },
    hadith: {
      badge: 'hadith',
      title: { ar: 'الحديث الشريف', en: 'Al-Hadith As-Shareef' },
      intro: { ar: 'كتب الحديث المختارة وموسوعة الأحاديث، مع الترجمة والشرح.', en: 'Chosen hadith books and the Hadith Encyclopedia, with translation and explanation.' },
      steps: [
        { h: { ar: 'اختر الكتاب', en: 'Choose a book' },
          p: { ar: 'الأزرار أعلى الصفحة تفتح الكتب: <b>الأربعون النووية</b> و<b>عمدة الأحكام</b> و<b>بلوغ المرام</b> و<b>موسوعة الأحاديث</b>. يبقى آخر كتاب فتحته.', en: 'The buttons at the top open the books: <b>An-Nawawi\'s Forty</b>, <b>Umdat al-Ahkam</b>, <b>Bulugh al-Maram</b> and the <b>Hadith Encyclopedia</b>. The last book you opened stays open.' }, img: 1 },
        { h: { ar: 'ابحث أو انتقل إلى رقم', en: 'Search or go to a number' },
          p: { ar: 'اكتب كلمات من الحديث في مربع البحث، أو اكتب رقم الحديث واضغط <b>«اذهب»</b>. أزرار الأرقام تنقلك إلى مجموعة من الأحاديث.', en: 'Type words from the hadith (in Arabic) in the search box, or type its number and tap <b>Go</b>. The number buttons jump to a group of hadith.' }, img: 1 },
        { h: { ar: 'اقرأ الحديث وترجمته', en: 'Read a hadith and its translation' },
          p: { ar: 'كل حديث في بطاقة برقمه، ونصّه بالعربية دائمًا. وفي الواجهة الإنجليزية يظهر تحت الحديث زر <b>Translation</b> لترجمته حيث توجد (الأربعون النووية والموسوعة). وفي الأربعين النووية وعمدة الأحكام وبلوغ المرام اضغط <b>«استمع»</b> لسماع الحديث بصوت آلي.', en: 'Each hadith is on a card with its number, always in Arabic. The <b>Translation</b> button under it shows the English translation where there is one (An-Nawawi\'s Forty and the Encyclopedia). In An-Nawawi\'s Forty, Umdat al-Ahkam and Bulugh al-Maram, tap <b>Listen</b> to hear the hadith in a computer voice.' }, img: 1 },
        { h: { ar: 'موسوعة الأحاديث', en: 'The Hadith Encyclopedia' },
          p: { ar: 'في <b>«موسوعة الأحاديث»</b> اختر موضوعًا، ثم افتح أي حديث لترى <b>الشرح</b> و<b>الفوائد</b> و<b>معاني الكلمات</b>. تعمل دون إنترنت أيضًا.', en: 'In the <b>Hadith Encyclopedia</b>, choose a topic, then open a hadith to see its <b>Explanation</b>, <b>Benefits</b> and <b>Word meanings</b>. It works offline too.' }, img: 1 },
      ],
    },
    notes: {
      badge: 'notes',
      title: { ar: 'الدفتر', en: 'Notebook' },
      intro: { ar: 'دفتر ملاحظاتك، يحفظ ما تكتبه على هذا الجهاز تلقائيًا.', en: 'Your own notebook. What you write is saved on this tablet by itself.' },
      steps: [
        { h: { ar: 'ملاحظة جديدة', en: 'A new note' },
          p: { ar: 'اضغط <b>«ملاحظة جديدة»</b>، واكتب العنوان ثم النص. يُحفظ كل شيء تلقائيًا، فلا حاجة إلى زر حفظ.', en: 'Tap <b>New note</b>, then type a title and your text. Everything is saved as you type; there is no Save button.' }, img: 1 },
        { h: { ar: 'إدراج آية', en: 'Insert an ayah' },
          p: { ar: 'اكتب <b>@</b> ثم رقم السورة والآية، مثل <b>@2:255</b>، لتُدرج الآية بنصّها. أو اضغط زر <b>«آية»</b> واختر بالسورة والرقم أو بالبحث في النص.', en: 'Type <b>@</b> and a reference like <b>@2:255</b> to insert the ayah. Or tap the <b>Ayah</b> button and choose by surah and number, or by searching the text.' }, img: 1 },
        { h: { ar: 'التفسير والترجمة تحت الآية', en: 'Tafsir and translation under an ayah' },
          p: { ar: 'تحت كل آية أُدرجت أزرار: <b>«التفسير»</b> يفتح التفاسير لتختار منها ما تُدرجه تحت الآية، و<b>«الترجمة»</b> تضيف الترجمة الإنجليزية، و<b>«حذف»</b> تزيل الآية.', en: 'Each inserted ayah has buttons under it: <b>Tafsir</b> opens the tafsir works so you can insert one under the ayah, <b>Translation</b> adds the English translation, and <b>Remove</b> takes the ayah out.' }, img: 1 },
        { h: { ar: 'حديث، والصلاة على النبي ﷺ', en: 'Hadith and honorifics' },
          p: { ar: 'زر <b>«حديث»</b> يبحث في كتب الحديث ويُدرج الحديث. زر <b>ﷺ</b> يُدرج الصلاة على النبي وعبارات الترضّي والترحّم. واكتب <b>/</b> لقائمة كل الأوامر.', en: 'The <b>Hadith</b> button searches the hadith books and inserts one. The <b>ﷺ</b> button inserts honorifics such as ﷺ and رضي الله عنه. Type <b>/</b> for a list of all commands.' }, img: 1 },
        { h: { ar: 'ابحث في ملاحظاتك', en: 'Find your notes' },
          p: { ar: 'اضغط <b>«الملاحظات»</b> للعودة إلى القائمة، واكتب في مربع البحث لتجد أي ملاحظة. ومن الملاحظة: <b>طباعة</b> و<b>نسخ النص</b> و<b>حذف الملاحظة</b>.', en: 'Tap <b>Notes</b> to go back to the list, and type in the search box to find any note. From a note you can also <b>Print</b>, <b>Copy text</b> or <b>Delete note</b>.' }, img: 1 },
      ],
      tip: { ar: 'تبقى ملاحظاتك على الجهاز حتى تحذفها أنت، أو تختار «حذف بياناتي» في «حسابي».', en: 'Your notes stay on the tablet until you delete them, or choose «Delete my data» in My account.' },
    },
    prayer: {
      badge: 'prayer',
      title: { ar: 'مواقيت الصلاة', en: 'Prayer times' },
      intro: { ar: 'مواقيت اليوم والشهر، واتجاه القبلة، وتنبيه عند دخول وقت كل صلاة.', en: 'Today\'s and the month\'s times, the Qibla direction, and an alert when each prayer time comes in.' },
      steps: [
        { h: { ar: 'مواقيت اليوم', en: 'Today\'s times' },
          p: { ar: 'تظهر الصلاة القادمة والوقت الباقي لها، ثم مواقيت اليوم كلها. الصلاة الحالية تعدّ تنازليًا حتى خروج وقتها.', en: 'The next prayer and the time left show first, then all of today\'s times. The current prayer counts down to when its time ends.' }, img: 1 },
        { h: { ar: 'اليوم، الشهر، القبلة', en: 'Today, Month, Qibla' },
          p: { ar: 'الأزرار <b>«اليوم»</b> و<b>«الشهر»</b> و<b>«القبلة»</b> تبدّل العرض: جدول الشهر كاملًا، أو اتجاه القبلة والمسافة إلى الكعبة.', en: 'The <b>Today</b>, <b>Month</b> and <b>Qibla</b> buttons switch the view: the whole month\'s table, or the Qibla direction and distance to the Kaaba.' }, img: 1 },
        { h: { ar: 'المدينة', en: 'Your city' },
          p: { ar: 'زر <b>«الإعدادات»</b> ثم <b>«الموقع»</b>: اختر الدولة والمدينة، أو ابحث باسمها. تُختار طريقة الحساب المعتادة في الدولة تلقائيًا.', en: 'Tap <b>Settings</b>, then <b>Location</b>: choose the country and city, or search by name. The usual calculation method for that country is set for you.' }, img: 1 },
        { h: { ar: 'طريقة الحساب', en: 'Calculation method' },
          p: { ar: 'في <b>«طريقة الحساب»</b>: الطريقة، ومذهب العصر، والتقويم الهجري، وصيغة الوقت 12 أو 24 ساعة.', en: 'Under <b>Method</b>: the calculation method, the Asr school, the Hijri calendar, and a 12 or 24-hour clock.' }, img: 1 },
        { h: { ar: 'تنبيه الأذان', en: 'Athan alerts' },
          p: { ar: 'زر <b>«التنبيهات»</b>: لكل صلاة اختر التنبيه مع <b>التكبير</b>، أو <b>الأذان كاملًا</b> (عدا الفجر)، أو تنبيهًا بلا صوت، أو بدون تنبيه. جرّب الصوت من الزر نفسه.', en: 'The <b>Alerts</b> button: for each prayer choose an alert with the <b>Takbir</b>, the <b>full Athan</b> (not for Fajr), an alert with no sound, or no alert. Try the sound from the same screen.' }, img: 1 },
      ],
      tip: { ar: 'المواقيت محسوبة فلكيًا على الجهاز، وقد تختلف دقيقة أو دقيقتين عن التقويم الرسمي.', en: 'Times are calculated on the tablet and may differ by a minute or two from the official calendar.' },
    },
    calendar: {
      badge: 'calendar',
      title: { ar: 'التقويم', en: 'Calendar' },
      intro: { ar: 'التاريخ الهجري والميلادي معًا، وأطوار القمر، وتحويل التاريخ.', en: 'Hijri and Gregorian dates together, the phases of the Moon, and a date converter.' },
      steps: [
        { h: { ar: 'الشهر', en: 'The month' },
          p: { ar: 'في <b>«الشهر»</b> يظهر كل يوم بتاريخيه الهجري والميلادي. السهمان ينقلان إلى الشهر السابق والتالي، و<b>«اليوم»</b> يعيدك إلى اليوم.', en: 'In <b>Month</b> each day shows both its Hijri and Gregorian dates. The arrows move to the previous or next month, and <b>Today</b> brings you back.' }, img: 1 },
        { h: { ar: 'شهر هجري أو ميلادي', en: 'Hijri or Gregorian month' },
          p: { ar: 'اختر <b>«شهر هجري»</b> أو <b>«شهر ميلادي»</b> لترتيب الصفحة حسبه. اضغط أي يوم لترى تفاصيله والقمر فيه.', en: 'Choose <b>Hijri month</b> or <b>Gregorian month</b> to lay out the page by it. Tap any day to see its details and its Moon.' }, img: 1 },
        { h: { ar: 'القمر', en: 'The Moon' },
          p: { ar: 'في <b>«القمر»</b>: شكل القمر ونسبة إضاءته وعمره وطلوعه وغروبه، والأطوار المقبلة.', en: 'In <b>Moon</b>: the Moon\'s shape, how much is lit, its age, moonrise and moonset, and the next phases.' }, img: 1 },
        { h: { ar: 'تحويل التاريخ', en: 'Convert a date' },
          p: { ar: 'في <b>«تحويل التاريخ»</b> اختر الاتجاه، ثم اليوم والشهر والسنة. <b>«عرض في التقويم»</b> يفتح ذلك الشهر.', en: 'In <b>Convert date</b> choose the direction, then the day, month and year. <b>Show in calendar</b> opens that month.' }, img: 1 },
      ],
      tip: { ar: 'التقويم الهجري يتبع ما اخترته في إعدادات مواقيت الصلاة (أم القرى افتراضيًا).', en: 'The Hijri calendar follows your choice in the Prayer times settings (Umm al-Qura by default).' },
    },
    live: {
      badge: 'radio',
      title: { ar: 'البث المباشر', en: 'Live' },
      intro: { ar: 'قنوات القرآن والسنة، وإذاعات القرآن الكريم. يحتاج البث إلى الإنترنت.', en: 'Quran and Sunnah TV channels and Quran radio stations. Live broadcasts need the internet.' },
      steps: [
        { h: { ar: 'مرئي أو مسموع', en: 'Watch or Listen' },
          p: { ar: 'الزر <b>«مرئي»</b> يعرض القنوات التلفزيونية، و<b>«مسموع»</b> يعرض الإذاعات.', en: '<b>Watch</b> shows the TV channels, and <b>Listen</b> shows the radio stations.' }, img: 1 },
        { h: { ar: 'شاهد قناة', en: 'Watch a channel' },
          p: { ar: 'اضغط القناة لتبدأ. من أزرار المشغّل: كتم الصوت، و<b>ملء الشاشة</b>، والإغلاق. ويظهر تحت الصورة الوقت المتبقي للأذان القادم في مكة المكرمة أو المدينة المنورة، بحسب القناة.', en: 'Tap a channel to start it. The player\'s buttons mute the sound, go <b>Full screen</b>, or close it. The line under the picture counts down to the next athan in Makkah or Madinah, whichever the channel shows.' }, img: 1 },
        { h: { ar: 'استمع إلى إذاعة', en: 'Listen to a station' },
          p: { ar: 'اضغط زر التشغيل على الإذاعة، واضغطه مرة أخرى للإيقاف. يبقى الصوت يعمل وأنت تتنقل في الصفحة.', en: 'Tap the play button on a station, and tap it again to stop. The sound carries on while you move around the page.' }, img: 1 },
      ],
      tip: { ar: 'يستهلك البث المرئي نحو 0.4 جيجابايت في الساعة من الإنترنت.', en: 'Watching uses about 0.4 GB of internet data an hour.' },
    },
    weather: {
      badge: 'weather',
      title: { ar: 'الطقس', en: 'Weather' },
      intro: { ar: 'طقس مدينتك الآن، والساعات القادمة، والأيام السبعة.', en: 'The weather in your city now, for the next hours and for 7 days.' },
      steps: [
        { h: { ar: 'الطقس الآن', en: 'Weather now' },
          p: { ar: 'الحرارة الآن والمحسوسة، والرطوبة والرياح والأشعة فوق البنفسجية، ووقتا الشروق والغروب.', en: 'The temperature now and how it feels, humidity, wind and UV index, and sunrise and sunset.' }, img: 1 },
        { h: { ar: 'الساعات والأيام', en: 'Hours and days' },
          p: { ar: 'اسحب <b>«الساعات القادمة»</b> جانبًا لترى بقية اليوم، وتحتها <b>«الأيام السبعة»</b> بالعظمى والصغرى.', en: 'Swipe <b>Next hours</b> sideways for the rest of the day; below it are the <b>7 days</b> with highs and lows.' }, img: 1 },
        { h: { ar: 'المدينة', en: 'Which city' },
          p: { ar: 'الطقس لمدينة مواقيت الصلاة. لتغييرها افتح <b>«مواقيت الصلاة»</b> ثم <b>«الإعدادات»</b>. يتحدّث الطقس كل نصف ساعة.', en: 'The weather is for your Prayer times city. To change it, open <b>Prayer times</b>, then <b>Settings</b>. It updates every half hour.' }, img: 1 },
      ],
    },
    account: {
      title: { ar: 'حسابي', en: 'My account' },
      intro: { ar: 'بياناتك وإعداداتك على هذا الجهاز، وكلها تبقى محفوظة حتى تحذفها أنت.', en: 'Your details and settings on this tablet. They all stay saved until you delete them.' },
      steps: [
        { h: { ar: 'بياناتك', en: 'Your details' },
          p: { ar: 'سجّل اسمك وبريدك أو عدّلهما، لنرسل إليك المسابقات والمحتوى الجديد. التسجيل اختياري.', en: 'Sign up with your name and email, or change them, so we can send you competitions and new content. Signing up is optional.' }, img: 1 },
        { h: { ar: 'المظهر', en: 'Appearance' },
          p: { ar: 'اختر <b>«حسب الجهاز»</b> أو <b>«فاتح»</b> أو <b>«داكن»</b>. الداكن أريح للقراءة ليلًا. وزر القمر أو الشمس أعلى كل تطبيق يبدّل بينهما بسرعة.', en: 'Choose <b>Follow tablet</b>, <b>Light</b> or <b>Dark</b>. Dark is easier on the eyes at night. The moon or sun button at the top of every app switches quickly.' }, img: 1 },
        { h: { ar: 'مواقيت الصلاة والمصادر', en: 'Prayer times and Credits' },
          p: { ar: '<b>«مواقيت الصلاة»</b> يفتح إعدادات المدينة وطريقة الحساب. و<b>«المصادر والشكر»</b> يذكر مصدر كل نص وصورة وترخيصه.', en: '<b>Prayer times</b> opens the city and method settings. <b>Credits and sources</b> lists where every text and picture comes from, and its licence.' }, img: 1 },
        { h: { ar: 'حذف بياناتي', en: 'Delete my data' },
          p: { ar: 'يحذف اسمك وبريدك ولغتك وموضع قراءتك وإعداداتك وملاحظاتك من الجهاز، ويحذف تسجيلك من قائمتنا. يُطلب منك التأكيد، ولا يمكن التراجع.', en: 'Removes your name, email, language, reading place, settings and notes from this tablet, and your sign-up from our list. You are asked to confirm; it cannot be undone.' }, img: 1 },
      ],
    },
    menu: {
      title: { ar: 'التطبيقات', en: 'Apps' },
      intro: { ar: 'من هنا تفتح كل تطبيقات «تسامى».', en: 'Open every Tasāmā app from here.' },
      steps: [
        { h: { ar: 'افتح تطبيقًا', en: 'Open an app' },
          p: { ar: 'اضغط أي شعار لفتح تطبيقه. زر <b>«الرئيسية»</b> أعلى كل تطبيق يعيدك إلى هنا.', en: 'Tap any badge to open its app. The <b>Home</b> button at the top of each app brings you back here.' }, img: 1 },
        { h: { ar: 'اللغة والمظهر', en: 'Language and look' },
          p: { ar: 'زر اللغة يبدّل بين العربية والإنجليزية في كل التطبيقات، وزر القمر أو الشمس يبدّل بين الفاتح والداكن.', en: 'The language button switches every app between Arabic and English, and the moon or sun button switches between light and dark.' }, img: 1 },
        { h: { ar: 'حسابي', en: 'My account' },
          p: { ar: 'زر <b>«حسابي»</b> فيه بياناتك والمظهر وإعدادات مواقيت الصلاة و«حذف بياناتي».', en: '<b>My account</b> holds your details, the look, the Prayer times settings and «Delete my data».' }, img: 1 },
        { h: { ar: 'قفل الشاشة', en: 'Lock the screen' },
          p: { ar: 'زر <b>«قفل»</b> أعلى الشاشة يمنع اللمس بالخطأ وتظهر ساعة الصلاة. لفتحها اضغط مطوّلًا (ثانيتين) على المساحة المحددة أسفل الشاشة، فتعود إلى حيث كنت. ولتغيير اللغة والشاشة مقفلة اضغط مطوّلًا على الزر في أعلاها. وتظهر شاشة القفل نفسها إذا تُرك الجهاز دون لمس أو بعد إضاءة شاشته. لا حاجة إلى كلمة مرور.', en: 'The <b>Lock</b> button at the top stops accidental taps and shows the prayer clock. To unlock, press and hold the marked area at the bottom for two seconds; you return to where you were. To change the language while locked, press and hold the button in its top corner. The same lock screen appears when the tablet is left alone or wakes up. There is no password.' }, img: 1 },
      ],
      tip: { ar: 'في كل تطبيق زر «مساعدة» مثل هذا يشرح طريقة استخدامه.', en: 'Every app has a Help button like this one that explains how to use it.' },
    },
  };

  var STAR = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2l6.4 8.6 10.6-1.6-1.6 10.6L48 24l-8.6 6.4 1.6 10.6-10.6-1.6L24 46l-6.4-8.6-10.6 1.6 1.6-10.6L0 24l8.6-6.4L7 7l10.6 1.6z"/></svg>';
  var Q_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.9-2.6 2.4-2.6 4"/><circle class="q" cx="12" cy="17.2" r="1.1"/></svg>';

  function appLang() { return (document.documentElement.lang || 'ar').slice(0, 2) === 'en' ? 'en' : 'ar'; }
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

  var box = null, shown = null, shownLang = 'ar', lastFocus = null;

  var layer = null;
  function build(app, lang) {
    var pg = PAGES[app];
    var t = UI[lang];
    var h = '';
    h += '<div class="hx-panel" role="dialog" aria-modal="true" aria-labelledby="hx-title" lang="' + lang + '" dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '">';
    h += '<header class="hx-head">';
    if (pg.badge) h += '<img class="hx-badge" alt="" src="' + BASE + '../brand/badges/' + pg.badge + (isDark() ? '-dark' : '-light') + '.svg">';
    h += '<div class="hx-titles"><div class="hx-kicker">' + t.kicker + '</div><h2 id="hx-title" class="hx-title">' + pg.title[lang] + '</h2></div>';
    h += '<button type="button" class="hx-lang" lang="' + (lang === 'ar' ? 'en' : 'ar') + '">' + t.other + '</button>';
    h += '<button type="button" class="hx-x" aria-label="' + t.close + '" title="' + t.close + '">×</button>';
    h += '</header><div class="hx-body">';
    if (pg.intro) h += '<p class="hx-intro">' + pg.intro[lang] + '</p>';
    h += '<ol class="hx-steps">';
    pg.steps.forEach(function (s, i) {
      var n = i + 1;
      h += '<li class="hx-step"><span class="hx-num">' + STAR + '<b>' + n + '</b></span><div><h3>' + s.h[lang] + '</h3><p>' + s.p[lang] + '</p></div>';
      if (s.img) h += '<figure><img loading="lazy" decoding="async" alt="' + s.h[lang] + '" src="' + BASE + 'img/' + app + '-' + n + '-' + lang + '.webp"></figure>';
      h += '</li>';
    });
    h += '</ol>';
    if (pg.tip) h += '<p class="hx-tip"><b>' + t.tip + '</b> ' + pg.tip[lang] + '</p>';
    h += '</div><footer class="hx-foot"><button type="button" class="hx-done">' + t.done + '</button></footer></div>';
    return h;
  }

  function render() {
    box.innerHTML = build(shown, shownLang);
    box.querySelector('.hx-x').addEventListener('click', close);
    box.querySelector('.hx-done').addEventListener('click', close);
    box.querySelector('.hx-lang').addEventListener('click', function () {
      shownLang = shownLang === 'ar' ? 'en' : 'ar';
      render();
      box.querySelector('.hx-lang').focus();
    });
  }

  function open(app, lang) {
    if (!PAGES[app]) return;
    if (!box) {
      box = document.createElement('div');
      box.className = 'hx';
      box.hidden = true;
      box.addEventListener('click', function (e) { e.stopPropagation(); if (e.target === box) close(); });
      // Taps inside the help must not reach the app beneath (some apps close panels or count idle time on them).
      box.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      document.body.appendChild(box);
    }
    lastFocus = document.activeElement;
    shown = app;
    shownLang = lang || appLang();
    render();
    box.hidden = false;
    if (!layer && window.Nav) layer = Nav.layer(close);   // Android's Back closes the help first
    box.querySelector('.hx-body').scrollTop = 0;
    box.querySelector('.hx-x').focus();
  }

  function close() {
    if (!box || box.hidden) return;
    box.hidden = true;
    if (layer) { layer.done(); layer = null; }
    shown = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && box && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
  }, true);

  // ---- The "?" button beside each language button ----
  var buttons = [];
  function topicFor(langBtn) {
    if (langBtn.id === 'menu-lang') return 'menu';
    if (langBtn.id === 'settings-lang') return 'account';
    return PAGE_APP;
  }
  function refresh() {
    var t = UI[appLang()];
    buttons.forEach(function (b) {
      b.querySelector('span').textContent = t.btn;
      b.title = t.btn;
      b.setAttribute('aria-label', t.btn);
    });
  }
  function addButtons() {
    var langs = document.querySelectorAll('#lang-btn, #menu-lang, #settings-lang');
    for (var i = 0; i < langs.length; i++) {
      var lb = langs[i];
      var app = topicFor(lb);
      if (!PAGES[app] || lb.dataset.helpBtn) continue;
      lb.dataset.helpBtn = '1';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = lb.className.replace(/\btheme-btn\b/, '') + ' help-btn';
      b.id = 'help-btn' + (i ? '-' + i : '');
      b.dataset.helpApp = app;
      b.innerHTML = Q_ICON + '<span></span>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        open(this.dataset.helpApp);
      });
      // At the end of the language button's group (or of the bar, when the button sits in the bar itself).
      lb.parentNode.appendChild(b);
      buttons.push(b);
    }
    refresh();
    if (window.MutationObserver) {
      new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons);
  else addButtons();

  window.Help = { open: open, close: close, isOpen: function () { return !!(box && !box.hidden); }, pages: PAGES };
})();
