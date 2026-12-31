"""Arabic workshop brief parsing and orthographic rendering of the actual part outlines."""
import math
import re
from html import escape

DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫،أإآىة", "01234567890123456789.,ااايه")
NUMBER = r"\d+(?:[.,]\d+)?"
UNIT = r"(?:ملليمتر|مليمتر|ميليمتر|سنتيمتر|سانتي|سنتي|ملم|مم|سم|mm|cm|متر|m)"
SCALE = {"متر":1000,"m":1000,"سم":10,"cm":10,"سانتي":10,"سنتي":10,"سنتيمتر":10}
BRIEF_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫أإآىة", "01234567890123456789.ااايه")

# ---- brief parser. web/offline/tools.js holds the same rules; tests/brief_cases.json runs on both.
_W = "a-zß-öø-ÿğışœа-яё\u0621-\u064a"
# Start of a word, also after و ب ل ف and the article.
_B = f"(?:(?<![0-9{_W}])|(?<=[^{_W}][وبلف])|(?<=[^{_W}]ال)|(?<=[^{_W}][وبف]ال)|(?<=[^{_W}]لل))"
_E = f"(?![{_W}])"
_word = lambda t: _B+"(?:"+t+")"+_E
_NUM = "(?<![0-9.,a-zа-я])[0-9]+(?:[.,][0-9]+)?(?![0-9])"
_METRE = "(?:متر|امتار|metres?|meters?|m|م)"+_E
_CM = "(?:سنتيمترات|سنتيمتر|سنتمتر|سانتيمتر|سانتي|سنتي|سانت|سم|centimet(?:er|re)s?|santim|cm)"+_E
_MM = "(?:ملليمتر|ميليمتر|مليمتر|ميلي|ملي|ملم|مم|millimet(?:er|re)s?|mm)"+_E
_INCH = "(?:انشات|انش|بوصه|inches|inch)"+_E
_NUMBER_WORDS = {"ثلاثه":3,"ثلاث":3,"تلاته":3,"تلات":3,"اربعه":4,"اربع":4,"خمسه":5,"خمس":5,"سته":6,"ست":6,"سبعه":7,"سبع":7,"ثمانيه":8,"تمانيه":8,"ثمان":8,"تمان":8,"تسعه":9,"تسع":9,
    "عشره":10,"عشر":10,"احدعش":11,"حدعش":11,"اطنعش":12,"طنعش":12,"اتنعش":12,"تلتعش":13,"تلطعش":13,"اربعتعش":14,"اربعطعش":14,"خمستعش":15,"خمسطعش":15,"ستعش":16,"سطعش":16,"سبعتعش":17,"سبعطعش":17,"تمنتعش":18,"تمنطعش":18,"تسعتعش":19,"تسعطعش":19,
    "عشرين":20,"عشرون":20,"ثلاثين":30,"ثلاثون":30,"تلاتين":30,"اربعين":40,"اربعون":40,"خمسين":50,"خمسون":50,"ستين":60,"ستون":60,"سبعين":70,"سبعون":70,"ثمانين":80,"ثمانون":80,"تمانين":80,"تسعين":90,"تسعون":90,
    "ميه":100,"مئه":100,"مائه":100,"مايه":100,"ميتين":200,"مئتين":200,"مائتين":200}
_NW = "(?:"+"|".join(sorted(_NUMBER_WORDS, key=lambda w: (-len(w), w)))+")"+_E
_LABELS = [["width","عرض|width|wide"],["length","طول|length|long"],["depth","عمق|depth|deep"],["height","ارتفاع|علو|height|high|tall"],["thickness","سماكه|سماكت|سمك|تخانه|ثخانه|ثخن|تخن|thickness|thick"],["diameter","قطر|diameter|çapı|çap"]]
_LABEL_TAIL = ")(?:ها|هم|ه|و|ا)?"+_E
_LABEL = _B+"(?:"+"|".join("("+t+")" for _, t in _LABELS)+_LABEL_TAIL
_ANY_LABEL = _B+"(?:"+"|".join(t for _, t in _LABELS)+_LABEL_TAIL
_PART_END = "(?:ها|ه|ات)?"+_E
_COMPONENT = "(?!درجه)(?:رجلين|رجل|رجليه|رجلي|ارجل|رجول|درج|دروج|ادراج|رف|رفوف|فتحه|مسافه|حرف|leg|legs|drawer|drawers|shelf|shelves|ayak|ayaklar|raf|raflar|çekmece)"
_FILL = r"^[\s:=,،;()\-]*(?:(?:و|ب|في|يكون|تكون|بيكون|حوالي|تقريبا|بحدود|شي|is|of|about|and|x)(?=[\s:=⟦0-9]|$)[\s:=,،]*)*[وب]?(?:ال)?$"
_SEP = "\\s*(?:[x*/]|ضرب|في|ب|علي|by)\\s*"
_MEAS = "(?:⟦([0-9.]+):(m|cm|mm)⟧|("+_NUM+")(?!\\s*(?:درج|°|deg|derece|degr|град)))"
_TALL = ("cabinet", "wardrobe")
_TV = "(?:تلفزيون|تلفاز|تليفزيون|تي في|tv)"
# The first piece named wins; at one place the first row wins.
_FAMILIES = [
    ["nested_tables","(?:طاول[^\\s]*|طقم طاولات)\\s+(?:ال)?(?:متداخل|تعشيق)|متداخل|تعشيق|زيكون|zikon|zigon|nested|nesting"],
    ["tv_console","(?:طاوله|طربيزه|خزانه|وحده|كونسول|مكتبه|ستاند)\\s+(?:تحت\\s+|تبع\\s+)?(?:ال|لل|ل)?"+_TV+"|"+_TV+"|tv console"],
    ["nightstand","طاول(?:ه|ات)\\s+(?:جنب\\s+|جانب\\s+)?(?:ال|لل)?(?:سرير|تخت)|كومودين|كومدين|كمدين|كومود|nightstand|bedside"],
    ["coffee_table","طاول(?:ه|ات)\\s+(?:ال)?وسط|طربيزه\\s+(?:ال)?وسط|coffee table"],
    ["side_table","طاول(?:ه|ات)\\s+(?:ال)?(?:جانبي|جنب)|side table"],
    ["wardrobe","خزان(?:ه|ات)\\s+(?:ال)?(?:ملابس|تياب|ثياب|اواعي|غرفه نوم)|دولاب|دواليب|wardrobe"],
    ["dresser","(?:خزانه|وحده)\\s+(?:ب|ال|فيها\\s+)?(?:[0-9]+\\s+|[\u0621-\u064a]+\\s+)?(?:ادراج|دروج)|تسريحه|دريسوار|درسوار|شيفونير|شوفينير|dresser"],
    ["bed","سرير|تخت|bed"],
    ["armchair_frame","كرسي|برجيه|برجير|برجي|بيرجي|برجر|armchair|berjer"],
    ["sofa_frame","كنب|صوفا|اريكه|sofa|couch"],
    ["console","كونسول|console"],
    ["cabinet","خزان(?:ه|ات)|خزاين|خزائن|مكتبه|cabinet|bookcase"],
    ["table","طاول(?:ه|ات)|طربيز|ترابيز|سفره|مكتب(?!ه)|desk|table"]
]
_MATERIALS = [["جوز أمريكي","جوز امريكي"],["جوز","جوز"],["ترافنتين","ترافنتينو|ترافنتين|ترافنت"],["بلوط","بلوط|سنديان"],["زان","زان"],["صنوبر","صنوبر|سويد"],["MDFLAM","mdf ?lam|ام دي اف لام"],["Suntalam","suntalam|سونتالام|سنتالام"],
    ["Sunta","sunta|سونتا|سنتا|شيبورد|chipboard"],["MDF","mdf|ام دي اف"],["كونتربلاك (kontrplak)","كونتربلاك|كونترا بلاك|كونتر|كونترا|ابلكاش|بلايوود|معاكس|kontrplak|plywood"]]
_JOINT_WORD = "(?:وصل|توصيل|تجميع|ربط|قص|شطف|زاوي|زوايا|غوني|جوني|كوني|joint|join|mit(?:er|re)|assembl|coupe|onglet|birle[sş]|kesim|g[oö]nye|соедин|стык|запил|срез)"
_DEGREE = "\\s*(?:درج|°|deg|derece|degr|град)"
_F45 = r"(?<![0-9.,])45(?![0-9.,:]|\s*(?:"+_CM+"|"+_MM+"|"+_METRE+"|x))"
_JOINTS = [
    ["insert_m6",_word("لبوس|لبوسه|لبوسات")+"|(?:threaded|nut|m ?6|м ?6|ام 6)[- ]?(?:insert|zamak|dübel|dubel|دوبل|اوتاد)|insert[- ]?(?:nut|m ?6|ام 6|filet)|inserts? filet|انسيرت|(?:دوبل|اوتاد|وتد|لاقط|zamak|metal|زمك|معدن[^\\s]*)[^\\n.،,]{0,10}(?:m ?6|ام 6)|(?:برغي|براغي|bolt|screw|civata|cıvata|vida|boulon|vis|болт|винт)\\s*(?:m ?6|м ?6|ام 6)|(?:m ?6|м ?6)\\s*(?:bolt|screw|civata|cıvata|vida|bağlant|براغي|болт|винт|втулк)|metal dübel|zamak dübel|(?:rampa|gömme|insert)\\s+somun|футорк|резьбов[а-я]*\\s+(?:втулк|вставк)|втулк[а-я]*\\s*[mм] ?6"],
    ["miter45",_JOINT_WORD+"[^\\n.،,]{0,24}?"+_F45+"|"+_F45+"(?:"+_DEGREE+"[^\\s]*)?\\s*(?:-\\s*)?(?:"+_JOINT_WORD+")|"+_word("mit(?:er|re)(?:e?d)?|gönyeli|gönyeburun|gonyeburun|onglet|غونيه|جونيه")+"|на ус(?!["+_W+"])"],
    ["minifix","م[ين]{1,4} ?في?ك[يس]?س|minifi[xk]|samfix|كامات|كامه|eksantrik|excentrique|эксцентрик|минификс"],
    ["screws",_word("براغي|برغي|مسامير|screws?|vida|vidalı|vis|шуруп[а-я]*|саморез[а-я]*")],
    ["dowels",_word("اوتاد|وتد|دوبل|داول|كافيلا|كافيلات|dowels?|kavela|kavelalı|tourillons?|шкант[а-я]*")]
]
_ASSEMBLY = {"insert_m6":"Insert M6","miter45":"45°","minifix":"Minifix","screws":"براغي","dowels":"Dowel"}
_AXES = ("width", "depth", "height", "thickness")
_TWICE = "ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد."


def _show(n):
    n = math.floor(n*1e4+0.5)/1e4
    return str(int(n)) if n == int(n) else str(n)


def _digits(s):
    s = s.lower().translate(BRIEF_DIGITS).replace("½", "1/2").replace("×", "x")
    return re.sub("[\u064b-\u065fـ\u0307]", "", s)


def parse_brief(text):
    if not isinstance(text, str) or len(text)>12000:
        raise ValueError("الوصف طويل أو غير صالح")
    dims, notes = {}, []
    def note(t):
        if t not in notes: notes.append(t)
    s = " "+re.sub(r"\s+", " ", _digits(text))+" "
    s = re.sub("([0-9])٬(?=[0-9]{3})", r"\1", s)
    s = re.sub("([0-9])،(?=[0-9])", r"\1,", s)
    s = re.sub(r"([0-9]|[cm]m|m|[سم]م|متر)\s*[x*]\s*(?=[0-9])", r"\1 x ", s)

    # ---- number words, then one token for every measurement with a unit
    def words(m):
        numbers = [_NUMBER_WORDS[w.strip()] for w in re.split(r"\s+و\s*", m[0])]
        total, left = 0, 1000
        for n in sorted(numbers, reverse=True):
            size = 100 if n >= 100 else 10 if n >= 20 else 1
            if size >= left: return m[0]
            left, total = size, total+n
        follows = re.match(r"\s*(?:"+"|".join((_METRE,_CM,_MM,_INCH))+")", m.string[m.end():])
        after = re.search(r"(?:متر|مترين)\s*و$", m.string[:m.start()])
        return str(total) if total >= 10 or follows or after else m[0]
    s = re.sub(_B+_NW+r"(?:\s+و\s*"+_NW+")*", words, s)

    def mm(value, unit):
        # 1.250 mm is written with a thousands point; nobody gives a thousandth of a millimetre.
        if unit == "mm" and re.search("[.,][0-9]{3}$", value): v = float(re.sub("[.,]", "", value))
        else: v = float(value.replace(",", "."))*{"m":1000,"cm":10,"mm":1,"inch":25.4}[unit]
        return "⟦"+_show(v)+":"+("cm" if unit == "inch" else unit)+"⟧"
    s = re.sub(r"1\s*/\s*2\s*(?="+_METRE+")", "0.5 ", s)
    s = re.sub(_B+r"(?:(?:ثلاث|تلات|3)\s*(?:ارباع|تربع)\s*(?:ال)?متر|(نصف|نص|ربع)\s*(?:ال)?متر)"+_E,
               lambda m: "⟦"+("750" if not m[1] else "250" if m[1] == "ربع" else "500")+":m⟧", s)
    fraction = "(نصف|نص|ربع)"+_E
    tail = (r"(?:\s*(?:و|ve|and|et|и)\s*(?:"+fraction+"|("+_NUM+r")(?:\s*("+_CM+r")|\s*("+_MM+r")|(?!\s*(?:"+_METRE+"|[0-9])))))"
            r"|(?:\s+("+_NUM+r")\s*"+_CM+")")
    def metres(m):
        n, name, part, more, _, small, bare = m.groups()
        base = float(n.replace(",", "."))*1000 if n else 2000 if name == "مترين" else 1000
        one = "⟦"+_show(base)+":m⟧"
        if part: return "⟦"+_show(base+(250 if part == "ربع" else 500))+":m⟧"
        value = more or bare
        if not value: return one
        add = float(value.replace(",", "."))*(1 if small else 10)
        rest = re.search(r"\s*(?:و|ve|and|et|и)?\s*"+re.escape(value)+r"(?:\s*(?:"+_CM+"|"+_MM+r"))?\s*$", m[0])[0]
        if add >= 1000 or (bare and not n): return one+rest
        # "width 1 m and 60 cm depth" is two sizes, not 1.6 m.
        if more and re.search(_ANY_LABEL+r"[\s:=]*$", m.string[:m.start()]) and \
           re.match(r"\s*"+_ANY_LABEL+r"(?!\s*[:=]?\s*(?:[0-9]|مترين|متر|نص|ربع))", m.string[m.end():]):
            return one+rest
        return "⟦"+_show(base+add)+":m⟧"
    s = re.sub("(?:("+_NUM+r")\s*"+_METRE+"|(?<!بال)"+_B+"(مترين|متر)"+_E+")(?:"+tail+")?", metres, s)
    for unit, t in (("cm",_CM),("mm",_MM),("inch",_INCH),("m",_METRE)):
        s = re.sub("("+_NUM+r")\s*"+t, lambda m, unit=unit: mm(m[1], unit), s)

    # ---- what is being built
    hits = []
    for i, (name, t) in enumerate(_FAMILIES):
        if m := re.search(_B+"(?:"+t+")", s): hits.append((m.start(), i, m.end(), name))
    hits.sort()
    family = hits[0][3] if hits else "dresser" if re.search(_word("ادراج"), s) else None
    second = next((h for h in hits if h[0] >= hits[0][2] and h[3] != family and re.search(r"(?:مع|و|\+|and|ve|et|и)\s*(?:ال)?$", s[:h[0]])), None)
    if second: note("ذكرت أكثر من قطعة. رسمت الأولى فقط، واطلب الثانية بوصف منفصل.")
    if family == "table" and re.search(_B+"(?:مكتب(?!ه)|desk)", s): note("رسمت المكتب كطاولة بلا أدراج.")
    rounded = re.search(r"(?:حواف|زوايا|اطراف|حافه|حرف|corners?|edges?|köşe[^\s]*)\s+(?:ال)?(?:مدور|مستدير|دائري)|(?:rounded|مدور[^\s]*)\s+(?:corners?|rectangle|köşe)|coins arrondis|yuvarlatılmış|закругл", s)
    square = re.search(r"مربع|square|kare(?![a-zçğışöü])", s)
    shape = ("oval" if re.search("بيضاوي|بيضوي|oval", s) else "rounded_rectangle" if rounded else
             "round" if re.search(_word("دائري|دائريه|مدوره|مدور|مستديره|مستدير|round"), s) else "rectangular" if square or re.search("مستطيل|rectang", s) else None)
    found_materials = [(m.start(), i) for i, (_, t) in enumerate(_MATERIALS) if (m := re.search(_word(t), s))]
    material = _MATERIALS[min(found_materials)[1]][0] if found_materials else None

    # ---- how it is joined
    denied = re.sub("(?:بدون|بلا|من دون|دون|without|no|sans|без)\\s+(?:اي\\s+)?(?:ال)?(?:براغي|برغي|مسامير|اوتاد|دوبل|لبوس|screws?|dowels?|vis|tourillons|шурупов|vida)"+_E, " ", s)
    joints = [name for name, t in _JOINTS if re.search(t, denied)]
    main = [name for name in joints if name in ("insert_m6", "miter45", "minifix")]
    if "insert_m6" in joints:
        wood = re.search(_word("اوتاد خشب|kavela|шкант[а-я]*"), denied)
        joints = [name for name in joints if name not in ("screws", "dowels") or (wood and name == "dowels")]
    joint = None if len(main) > 1 else main[0] if main else joints[0] if joints else None
    if len(main) > 1: note("ذكرت أكثر من طريقة ربط. اختر واحدة من خانة التجميع.")
    elif not main and re.search("(?<![0-9.,])45"+_DEGREE, s) and not re.search("ما[يئ]ل|ميل|tilt|slop|eğim|наклон", s):
        note("هل تقصد وصلة بزاوية 45؟ اكتب: وصلة 45 درجة.")
    if joint == "insert_m6" and not re.search("لبوس|insert|دوبل|اوتاد|وتد|لاقط|d[uü]bel|somun|zamak|زمك|انسيرت|втулк|вставк|футорк|threaded", denied):
        note("برغي M6 يحتاج لبوساً في اللوح، فاخترت وصلة لبوس M6.")
    if joint == "screws" and "dowels" in joints: note("اخترت البراغي. لوصلة أوتاد وغراء فقط اخترها من خانة التجميع.")
    assembly = [_ASSEMBLY[name] for name in joints]

    # ---- which size is which
    qty = re.search(r"([0-9]+)\s*(?:طاولات|قطع|tables)", s)
    # The name of the piece is not one of its parts: "chest of drawers, width 90".
    if hits: s = s[:hits[0][0]]+" "*(hits[0][2]-hits[0][0])+s[hits[0][2]:]
    found, loose, items = {}, [], []
    of_part = lambda v: note("القياس "+_show(v)+" مم يخص جزءاً من القطعة. عدّله من محرّر القطع.")
    which = lambda v: note("القياس "+_show(v)+" مم: هل هو العرض أم العمق أم الارتفاع؟ اكتب اسمه قبله.")
    def put(key, v):
        if key == "diameter": put("width", v); put("depth", v); return
        if v <= 0 or v > 50000:
            note("القياس "+_show(v)+" مم غير منطقي. راجع الرقم والوحدة."); return
        if key != "thickness" and v > 6000: note("القياس "+_show(v)+" مم كبير جداً. تأكد من الوحدة.")
        if key in found and found[key] != v: note(_TWICE); return
        found[key] = v
    ask = lambda n: note("حدّد وحدة القياس للعدد "+_show(n))
    measure = lambda value, unit, bare: [float(value), unit] if value is not None else [float(bare.replace(",", ".")), None]
    # 120 x 60 x 75: a missing unit follows the last one given.
    chain = []
    def sizes(m):
        g = m.groups()
        got = [measure(*g[i:i+3]) for i in range(0, 12, 3) if g[i] is not None or g[i+2] is not None]
        if chain: note(_TWICE); return " | "
        unit = next((u for _, u in reversed(got) if u), None)
        if not unit:
            for v, _ in got: ask(v)
            return " | "
        if len(got) > 3: note("ورد أكثر من ثلاثة قياسات. استعملت أول ثلاثة: عرض وعمق وارتفاع.")
        for v, u in got[:3]:
            if u: chain.append(v)
            elif unit == "m" and v >= 10: note("اعتبرت "+_show(v)+" بالسم. صحّح القياس إذا قصدت غير ذلك."); chain.append(v*10)
            elif unit == "cm" and v < 5: note("اعتبرت "+_show(v)+" بالمتر. صحّح القياس إذا قصدت غير ذلك."); chain.append(v*1000)
            else: chain.append(v*{"m":1000,"cm":10,"mm":1}[unit])
        return " | "
    s = re.sub(_MEAS+"(?:"+_SEP+_MEAS+")(?:"+_SEP+_MEAS+")?(?:"+_SEP+_MEAS+")?", sizes, s)
    for m in re.finditer(_LABEL+"|"+_MEAS, s):
        g = m.groups()
        label = next((i for i, v in enumerate(g[:len(_LABELS)]) if v), None)
        of = re.match(r"\s*(?:ال)?"+_COMPONENT+_PART_END, s[m.end():]) if label is not None else None
        part = bool(of) or bool(re.search(_B+_COMPONENT+_PART_END+r"[\s:]*(?:و|ب|كل|علي)?\s*$", s[max(0,m.start()-24):m.start()]))
        value = [None, None] if label is not None else measure(*g[len(_LABELS):])
        items.append(dict(at=m.start(), end=m.end()+(of.end() if of else 0), part=part, key=_LABELS[label][0] if label is not None else None, v=value[0], unit=value[1]))
    groups = []
    for it in items:
        if groups and re.search(_FILL, s[groups[-1][-1]["end"]:it["at"]]): groups[-1].append(it)
        else: groups.append([it])
    named = []
    def size_first(g):
        for it, after in zip(g, [*g[1:], None]):
            if it["key"]: continue
            if after and after["key"]: named.append({**it, "key":after["key"]})
            else: loose.append(it)
    for g in groups:
        labels = sum(1 for i in g if i["key"])
        if not labels: loose += g; continue
        if not g[0]["key"] and not g[-1]["key"] and labels < len(g)-labels: loose.append(g[0]); g = g[1:]
        if not g[0]["key"]: size_first(g); continue
        wait = []
        for i, it in enumerate(g):
            if it["key"]: wait.append(it); continue
            # "width 1 m and 60 cm depth": from here on the name comes after its size.
            if not wait and g[-1]["key"]: size_first(g[i:]); break
            if not wait: loose.append(it)
            named += [{**it, "key":l["key"], "part":l["part"]} for l in wait]
            wait = []
    units = {m["unit"] for m in named+loose if m["unit"]}
    for m in named:
        if not m["unit"]:
            same = next(iter(units)) if len(units) == 1 else None
            if same and (same != "m" or m["v"] >= 10) and m["key"] != "thickness":
                note("اعتبرت "+_show(m["v"])+(" بالمم" if same == "mm" else " بالسم")+". صحّح القياس إذا قصدت غير ذلك.")
                m["v"] *= 1 if same == "mm" else 10
            else: ask(m["v"]); continue
        if m["part"]: of_part(m["v"]); continue
        put(m["key"], m["v"])
    free = []
    for m in loose:
        if not m["unit"]: continue
        if m["part"]: of_part(m["v"])
        elif m["unit"] == "mm" and 3 <= m["v"] <= 50:
            if "thickness" not in found: found["thickness"] = m["v"]
            elif found["thickness"] != m["v"]: note(_TWICE)
        else: free.append(m["v"])
    tall = family in _TALL
    if chain:
        w, d, h = (chain+[None, None])[:3]
        if family == "bed" and d is not None and w >= 1800 and d < 1800:
            w, d = d, w; note("اعتبرت "+_show(w)+" مم عرض السرير و"+_show(d)+" مم طوله.")
        if tall and d > 1000 and (h is None or h <= 1000):
            d, h = h, d; note("اعتبرت "+_show(h)+" مم ارتفاع الخزانة لأنه كبير على العمق.")
        for key, v in (("width",w),("depth",d),("height",h)):
            if v is not None: put(key, v)
    # طول is the long horizontal side, except for a bed (its depth) and a wardrobe (often its height).
    if "length" in found:
        v = found.pop("length")
        if family == "bed": found.setdefault("depth", v)
        elif tall and "height" not in found:
            if "width" in found and "depth" in found: found["height"] = v; note("اعتبرت الطول "+_show(v)+" مم ارتفاع الخزانة.")
            else: note("هل طول الخزانة ارتفاعها أم عرضها؟ اكتب العرض والعمق والارتفاع بأسمائها.")
        elif "width" in found and "depth" not in found and not chain: found["depth"] = found["width"]; found["width"] = v
        elif "width" in found and found["width"] != v: note(_TWICE)
        else: found["width"] = v
    if len(free) == 1 and family and not chain:
        v = free[0]
        if (square or shape == "round") and "width" not in found and "depth" not in found: put("width", v); put("depth", v)
        elif tall or ("width" in found and "depth" in found): which(v)
        elif "width" in found and found["width"] < v:
            found["depth"] = found.pop("width"); put("width", v)
            note("اعتبرت "+_show(v)+" مم طول القطعة و"+_show(found["depth"])+" مم عمقها.")
        elif "width" in found: which(v)
        else: put("width", v); note("اعتبرت "+_show(v)+" مم عرض القطعة. صحّحه إذا قصدت غير ذلك.")
    else:
        for v in free: which(v)
    if (square or shape == "round") and "width" in found and "depth" not in found and not chain: found["depth"] = found["width"]
    for key in _AXES:
        if key in found:
            v = round(found[key], 4); dims[key] = int(v) if v == int(v) else v
    return dict(dimensions_mm=dims, family=family, shape=shape, material=material, assembly=assembly, joint=joint, notes=notes, quantity=int(qty[1]) if qty else None)


def render_svg(spec):
    """Parallel projection with depth-sorted shaded faces; dimensions in millimetres."""
    faces=[]
    for part in spec.get("parts",[]):
        outline=part["outline"]
        if not 3<=len(outline)<=4096: raise ValueError("محيط غير صالح")
        ox,oy,oz=part.get("origin",(0,0,0))
        plane=part.get("plane","xy")
        def vertex(u,v,t):
            a,b,c={"xy":(u,v,t),"xz":(u,t,v),"yz":(t,u,v)}[plane]
            return ox+a,oy+b,oz+c
        rings=[[vertex(u,v,t) for u,v in outline] for t in (0,part["thickness"])]
        polys=[rings[0],rings[1]]+[[rings[0][i-1],rings[0][i],rings[1][i],rings[1][i-1]] for i in range(len(outline))]
        for poly in polys:
            points=[((x+y)*0.8660254,(x-y)*0.5-z) for x,y,z in poly]
            if not all(math.isfinite(k) for point in points for k in point): raise ValueError("إحداثيات غير صالحة")
            color="#c99865" if len(set(p[2] for p in poly))==1 else "#936342" if len(set(p[1] for p in poly))==1 else "#ac7950"
            faces.append((sum(x-y+z for x,y,z in poly)/len(poly),points,color))
    if not faces: raise ValueError("أضف قطعة للعرض")
    pts=[p for _,points,_ in faces for p in points]; xs,ys=zip(*pts)
    x,y=min(xs),min(ys); w,h=max(xs)-x,max(ys)-y; pad=max(w,h,1)*0.08
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x-pad} {y-pad} {w+2*pad} {h+2*pad}" role="img"><title>{escape(str(spec.get("name","Mark Designer")))}</title>']
    for _,points,color in sorted(faces,key=lambda row:row[0]):
        coords=" ".join(f"{a:.3f},{b:.3f}" for a,b in points)
        svg.append(f'<polygon points="{coords}" fill="{color}" stroke="#553c2b" stroke-width="{pad*.015:.3f}" stroke-linejoin="round"/>')
    return "".join(svg+["</svg>"]).encode()

