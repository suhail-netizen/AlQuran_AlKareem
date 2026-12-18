"""Where the Prophet's own words are in a HadeethEnc hadith, for the title colour (Suhail, 18 Dec 2026).

HadeethEnc quotes the Prophet's words with « », but its older entries also use " ", ( ), (( )) and “ ”,
some pairs are mixed or left open, and some quotes wrap a whole narration («صلى بنا رسول الله …»). So:
  - every quote is found, whatever its marks (a ( only after a colon or مرفوعا);
  - a quote counts as the Prophet's unless the speaker just before it is someone else (قالت، قالوا، قلت،
    قال عمر، a verse that was revealed …);
  - a quote that holds a narration about him is not coloured, but the quotes inside it are looked at the same way;
  - MANUAL lists his words where the source has no quote marks, by first and last words.
Used by tools/build_hadeethenc.py, which stores the result as "q": [[start, end], …] in core-ar.json.
"""
import re
VOW = re.compile(r'[\u064b-\u0652\u0670\u0640\u200c\u200d]')
OPEN = {'«': '»', '“': '”', '"': '"', '((': '))', '(': ')'}
PROPHET = re.compile(r'(صلى الله عليه وسلم|رسول الله|النبي|نبي الله|رسول|ﷺ|مرفوعا|مرفوعًا|عن النبي)')
NOT_SPEAKER_VERB = re.compile(r'(قالت|قالوا|قلت|فقلت|قالا|قلنا|فقلنا|فقالت|فقالوا|وقالت|وقالوا|يقولون|تقول|فتقول|أقول|نقول|سألت|فسألته|سأله|يقال|فقيل|قيل|كتب|نادى منادي|قرأ|فقرأ|تلا|فتلا|أنزل|نزلت|فنزلت|فأنزل|أنزلت|قوله تعالى|قول الله|قال الله|يقول الله|وقال الله)$')
OTHER_NAME = re.compile(r'^(?:ثم |و|ف)?(?:قال|يقول|فيقول)\s+(?:(?:له|لها|لهم|لي|لنا|لهما)\s+)?(?:ابن|أبو|أبا|أبي|عمر|عثمان|علي|عائشة|أنس|جابر|رجل|الرجل|أعرابي|الأعرابي|عبد|معاذ|بلال|سعد|عمار|حذيفة|الناس|القوم|المشركون|فلان|اليهودي|يهودي|جبريل|جبرائيل|الملك|ملك|إبليس|موسى|عيسى|إبراهيم|ربه|الله|رب|الشيطان|أمية|عتبة|مروان|هرقل|امرأة|المرأة|الأنصار|الأنصاري|رجال|صاحب|صاحبه|أحدهما|الآخر|الحبر|سلمان|زيد|أسامة|خالد|حمزة|العباس|عباس|أبوه|أمه|أخوه|نافع|سالم|عروة|الزهري|سفيان|قتادة|مجاهد|الحسن|عكرمة|الأعمش|شعبة|مالك|الراوي|أصحابه|الصحابة|المهاجرين|بعضهم|قائل|القائل|يعقوب|يوسف|سليمان|داود|نوح|آدم|الخضر|فرعون|الغلام|الراهب|الساحر|الأبرص|الأقرع|الأعمى|كعب|أبيّ|أبي بن|حسان|ورقة|النجاشي|المغيرة|البراء|أبو بكر|أبوبكر)\b')

def find_spans(t):
    """Top-level quote spans (a, e, open, close)."""
    out, i, n = [], 0, len(t)
    while i < n:
        ch = t[i]
        op = None
        if t.startswith('((', i): op = '(('
        elif ch in '«“"': op = ch
        elif ch == '(':
            before = VOW.sub('', t[max(0, i - 12):i]).rstrip()
            if before.endswith(':') or before.endswith('مرفوعا') or i == 0:
                op = '('
        if not op:
            i += 1; continue
        # find the matching close; « and ( nest, " does not; accept any closing mark as a fallback
        depth, j = 0, i
        closes = {'«': '»”"', '“': '”»"', '"': '"»”', '((': '))', '(': ')'}[op]
        end = None
        k = i + len(op)
        if op in ('«', '(('):
            depth = 1
            while k < n:
                if op == '«' and t[k] == '«': depth += 1
                elif op == '«' and t[k] in '»': 
                    depth -= 1
                    if depth == 0: end = k + 1; break
                elif op == '((' and t.startswith('))', k): end = k + 2; break
                k += 1
            if end is None and op == '«':
                m = re.compile(r'[”"]').search(t, i + 1)
                end = m.end() if m else None
        elif op == '(':
            d = 1
            while k < n:
                if t[k] == '(': d += 1
                elif t[k] == ')':
                    d -= 1
                    if d == 0: end = k + 1; break
                k += 1
        else:
            m = re.compile('[' + re.escape(closes) + ']').search(t, k)
            end = m.end() if m else None
        if end is None:
            i += len(op); continue
        out.append((i, end))
        i = end
    return out

def speaker_ok(t, a, prev_end):
    """Is the quote starting at a the Prophet's words? Looks at the words just before it."""
    lead = VOW.sub('', t[prev_end:a])
    lead = re.sub(r'\s+', ' ', lead).strip()
    lead_tail = lead[-70:]
    # the last speech verb before the quote, with what follows it
    m = None
    for m in re.finditer(r'(?:^|\s)((?:ثم |و|ف)?(?:قال|يقول|قالت|قالوا|قلت|قالا|قلنا|نقول|تقول|يقولون|هتف|فهتف|صاح|خطب|سمعته يقول|سمعت رسول الله صلى الله عليه وسلم يقول|مرفوعا|مرفوعًا|كتب|قرأ|تلا|أنزل|نزلت|سألت|سأله|قيل|يقال|نادى|ينادي|دعا|يدعو|بلفظ|لفظ|رواية)\S*)', lead):
        pass
    if not m:
        # no verb: a quote at the very start or after a bare colon -- Prophet if he is mentioned
        return bool(PROPHET.search(lead)) or a == 0 or not lead
    verb = m.group(1)
    after = lead[m.start(1):]
    base = re.sub(r'^(?:ثم |و|ف)', '', verb)
    if base.startswith(('قالت', 'قالوا', 'قلت', 'قالا', 'قلنا', 'نقول', 'تقول', 'يقولون', 'سألت', 'سأله', 'قيل', 'يقال', 'كتب', 'قرأ', 'تلا', 'أنزل', 'نزلت')):
        return False
    if base.startswith(('مرفوع', 'سمعت', 'دعا', 'يدعو', 'بلفظ', 'لفظ', 'رواية')):
        return True
    # قال / يقول: whose? the words between the verb and the quote, and before the verb
    if OTHER_NAME.match(after):
        return False
    return True

def is_wrapper(body):
    """A quote that holds a narration (the Prophet in the third person), not his words."""
    b = VOW.sub('', body)[:60]
    return bool(re.search(r'(رسول الله|النبي|نبي الله|رسول)\s*-?\s*صلى الله عليه وسلم', b)) or bool(re.match(r'\W*(أن|أنه|أنها|كان|كنا|كانت|جاء|جاءت|خرج|صلى|صليت|لما|بينما|بينا|إن رسول|رأيت|سمعت|أتى|أتيت|قدم|دخل|دخلت|سألت|سئل|كنت)\b', b))

DIRECT = re.compile(r'(صلى الله عليه وسلم|ﷺ|مرفوعا|مرفوعًا)\s*-?\s*(?:قال|يقول|فقال)?\s*[:،]?\s*$')
VARIANT = re.compile(r'(?:وزاد|زاد|وعند|ولمسلم|وللبخاري|ولأحمد|ولأبي داود|وللترمذي|وللنسائي|وفي لفظ|وفي رواية|وفي رواية لمسلم|وفي رواية للبخاري|وفي حديث)[^:]{0,25}:\s*$')


def strict_wrapper(body):
    b = VOW.sub('', body)[:60]
    return bool(re.search(r'(رسول الله|النبي|نبي الله)\s*-?\s*صلى الله عليه وسلم', b)) or bool(re.match(r'\W*(جاء|جاءت|أن|أنه|أنها|كنا|كنت|صلى بنا|رأيت|سمعت)\b', b))


def prophet_spans(t, depth=0):
    spans, prev = [], 0
    last_prophet = False
    for a, e in find_spans(t):
        lead = VOW.sub('', t[max(prev, a - 60):a])
        body = t[a:e]
        direct = bool(DIRECT.search(lead))
        variant = bool(VARIANT.search(lead)) and last_prophet
        ok = direct or variant or speaker_ok(t, a, prev)
        wrap = strict_wrapper(body) if (direct or variant) else is_wrapper(body)
        last_prophet = False
        if ok:
            if wrap and depth < 2:
                inner = prophet_spans(body[1:-1] if len(body) > 2 else body, depth + 1)
                spans += [(a + 1 + x, a + 1 + y) for x, y in inner]
            else:
                spans.append((a, e)); last_prophet = True
        prev = e
    return spans


# The Prophet's words where the source has no quote marks: (first words, last words or 'END'), vowel marks ignored.
MANUAL = {
    '3119': [('اشترى رجل', 'END')], '3120': [('كانت امرأتان', 'END')], '3402': [('هي من عمل الشيطان', 'END')],
    '10891': [('إذا رأيتم', 'END')], '11246': [('السلام على همدان', 'END')], '65249': [('لو علمت', 'END')],
    '65327': [('لما عرج بي', 'END')], '66112': [('كان ينفخ', 'END')],
}


def manual_spans(t, rules):
    b, idx = [], []
    for i, ch in enumerate(t):
        if not VOW.match(ch):
            b.append(ch); idx.append(i)
    b = ''.join(b)
    out = []
    for first, last in rules:
        i = b.find(first)
        assert i >= 0, first
        if last == 'END':
            e = len(t)
            while e > 0 and t[e - 1] in '. \n':
                e -= 1
        else:
            j = b.find(last, i) + len(last)
            e = idx[j - 1] + 1
            while e < len(t) and VOW.match(t[e]):
                e += 1
        out.append((idx[i], e))
    return out


def spans_for(hid, t):
    if hid in MANUAL:
        return manual_spans(t, MANUAL[hid])
    return prophet_spans(t)
