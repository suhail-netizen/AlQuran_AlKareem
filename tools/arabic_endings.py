"""Endings that the word or the one before it settles by itself, for words HadeethEnc leaves without one before a stop."""
import re

F, U, I, S, FF, II = '\u064e', '\u064f', '\u0650', '\u0652', '\u064b', '\u064d'
PREP = set('في من إلى الى على عن وفي ومن وإلى وعلى وعن ففي فمن فإلى فعلى'.split())
OF = set('''يوم حجة بيت صلاة ليلة سورة أهل أصحاب بنت عبد ذي ذو ذا بين عند بعد قبل مع تحت فوق نحو مثل غير كل جميع بعض أحد إحدى سائر أمام خلف وراء
دون أول أفضل باب رأس ابن بن أبي وأبي أبو أبا بني بنو آل أم وابن وعند وبين وبعد وقبل وغير وكل'''.split())
DIPT = set('''عمر عائشة هريرة إسرائيل إسماعيل مكة قتادة عروة سلمة ثمامة حذيفة حنظلة زينب داود آدم سفيان عمران مروان سلمان عثمان حسان غسان لحيان بريرة عتبة
حارثة أيوب إبراهيم موسى جهنم تبوك معاوية طلحة عبيدة أمامة فاطمة ميمونة خيبر بريدة رمضان عرفة مزدلفة سليمان'''.split())
TRIP = set('بكر ثابت مالك محمد عباس أنس زيد سعد سعيد مسعود حصين حاتم سمرة شهاب جابر عمرو مسلم وقاص طالب ذر سهل معاذ جبل عوف أسيد هشام كعب عبيد'.split()) - {'سمرة'}
THIS = set('ذاك أولئك بذلك لذلك وذلك فذاك هناك كذاك وكذلك قيل فقيل وقيل الآن والآن'.split())
LAST = {}
for v, ws in {
    F: '''وجل ذاك أولئك بذلك لذلك وذلك فذاك هناك كذاك وكذلك ركع سجد انصرف قام خرج شاء سلم نام فقام قرأ بلغ كبر وكبر مات كان فمات قيل فقيل وقيل رجع فرجع جلس فجلس
     انطلق_ دخل ذهب فذهب أخذ وركع وسجد الآن والآن''',
    U: 'قط',
    S: 'قل فليقل وقل لم نعم',
    I: '''هؤلاء وهؤلاء أجران رجلان والرجلان هذان بطانتان واثنان اثنان اثنتان غمامتان شيطانان كبيران نائمان نعلان براءتان المعوذتان الميتتان اليومان''',
}.items():
    for w in ws.split():
        LAST[w] = v


def ending(word, prev, after, bare):
    """The last vowel of word (which has all its marks but that one), or None. prev: the word before it; after: what follows."""
    b, p = bare(word), bare(prev)
    r = re.sub('\u0651', '', word)
    who = 'مَن' in prev or 'أَم' in prev                     # مَنِ السائلُ؟ not مِنَ البيتِ
    if b == 'قط' and 'قط' in bare(prev + after[:8]):
        return None
    if b in LAST and p not in PREP:
        v = LAST[b]
        if v == I or b in THIS or v == U or (v == S and ('ُل' in word or b in ('لم', 'نعم') and I not in word)) or (v == F and not set(r) & {I, U, S}):
            return v
    if not b.endswith('كون') and re.search(f'{U}ون$', r) and re.match('[وف]?ي', b) or re.match('(و|ف)?(ال|لل|بال)(مؤمن|مسلم|مشرك|منافق|كافر|مرسل|عالم|صادق|كاذب|صالح)(ين|ون)$', b):
        return F
    if re.match(f'[وف]?{F}?[يت][{F}{U}]', word) and word.endswith('َان') and b != 'ترجمان':
        return I
    if re.search(f'{F}ت$', r) and len(b) > 3 and not re.search('(سكت|صمت|نبت|ثبت|فت|بت|أنصت|أنعت)$', b) and not re.match('(ال|وال|[وف]?[يتن][َُ].*[ْ])', word) and not word.endswith('ات'):
        return S
    if b in ('فقلت', 'وقلت') or b == 'قلت' and re.match(r'\\s*:', after):
        return U
    if b in ('يقول', 'ويقول', 'فيقول', 'تقول', 'وتقول', 'أقول') and p not in ('أن', 'حتى', 'لن', 'ألا', 'كي', 'لا', 'وأن', 'فلا', 'أو') and U + 'ول' in word:
        return U
    one = not re.search('(ان|ين|ون|ا|ى|ي|و)$', b) or b.endswith(('ري', 'شيطان', 'إيمان', 'قرآن', 'مكان', 'أذان', 'زمان'))
    if re.match('[وف]?(بال|لل|كال)', b) and len(b) > 4 and one:
        return I
    if re.match('ال', b) and one and not word.endswith('َات') and (p in PREP or p in OF) and not who:
        return I
    if re.match('ال', b) and b.endswith('ات') and (p in PREP or p in OF) and not who:
        return I
    if p in PREP | OF - {'أبو', 'أبا'} | {'أبو', 'أبا'}:
        if b in DIPT:
            return F
        if b in TRIP - {'عمرو'} and p not in ('بعض', 'كل', 'غير', 'مثل') and not who and not re.match(r'\s*ا?بن', bare(after[:12])):
            return II
    if b in ('لمسلم', 'ولمسلم'):
        return II
    return None
