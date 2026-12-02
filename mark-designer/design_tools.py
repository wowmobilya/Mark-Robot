"""Arabic workshop brief parsing and orthographic rendering of the actual part outlines."""
import math
import re
from html import escape

DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫،أإآىة", "01234567890123456789.,ااايه")
NUMBER = r"\d+(?:[.,]\d+)?"
UNIT = r"(?:ملليمتر|مليمتر|ميليمتر|سنتيمتر|سانتي|سنتي|ملم|مم|سم|mm|cm|متر|m)"
SCALE = {"متر":1000,"m":1000,"سم":10,"cm":10,"سانتي":10,"سنتي":10,"سنتيمتر":10}
LABELS = {"width":"طول|عرض|width|length","depth":"عمق|depth","height":"ارتفاع|علو|height","thickness":"سماكه|سمك|ثخانه|ثخن|thickness"}

def parse_brief(text):
    if not isinstance(text, str) or len(text)>12000:
        raise ValueError("الوصف طويل أو غير صالح")
    s = re.sub(r"[\u064b-\u065fـ]", "", text.lower().translate(DIGITS))
    dims, notes = {}, []
    def set_dim(key, value, unit):
        if unit:
            n = float(value.replace(",", ".")) * SCALE.get(unit,1)
            if 0 < n <= 50000:
                if key in dims and dims[key] != n:
                    notes.append("ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد.")
                dims[key] = round(n,4)
        else:
            notes.append("حدّد وحدة القياس للرقم " + value)
    labels = dict(LABELS)
    # In workshop Arabic, طول × عرض describes the two horizontal axes.
    if re.search(r"طول|length", s) and re.search(r"عرض|width", s) and not re.search(r"عمق|depth",s):
        labels.update(width="طول|length", depth="عرض|width")
    for key, label in labels.items():
        for match in re.finditer(r"(?:" + label + r")(?:ها|ه|و)?\s*[:=]?\s*("+NUMBER+r")\s*("+UNIT+r")?",s):
            set_dim(key,*match.groups())
    component = r"("+NUMBER+r")\s*("+UNIT+r")?"
    sep = r"\s*(?:[x×*]|على|في|ب)\s*"
    triple = re.search(component+sep+component+sep+component,s)
    if triple:
        groups = triple.groups()
        for key,num,unit in zip(("width","depth","height"),groups[::2],groups[1::2]):
            set_dim(key,num,unit or groups[-1])
    elif (pair := re.search(component+sep+component,s)):
        a, au, b, bu = pair.groups()
        set_dim("width", a, au or bu)
        set_dim("depth", b, bu)
    def pick(choices):
        return next((value for regex,value in choices if re.search(regex,s)),None)
    family=pick([("كومود|كومدين|nightstand","nightstand"), ("طاوله (?:ال)?وسط|coffee table","coffee_table"), ("جانبي|side table","side_table"), ("كرسي|برجي|بيرجي|برجر|armchair|berjer","armchair_frame"), ("كنب|sofa","sofa_frame"), ("سرير|تخت|bed frame","bed"), ("دولاب|خزانه ملابس|wardrobe","wardrobe"), ("درسوار|دريسوار|تسريحه|dresser","dresser"), ("تلفزيون|تي في|tv console","tv_console"),("متداخل|تعشيق|زيكون|زيکون|zikon|nested","nested_tables"),("تلفزيون|كونسول|console","console"),("خزانه|دولاب|cabinet","cabinet"),("طاوله|طاولات|table","table")])
    mat=pick([("جوز امريكي","جوز أمريكي"),("جوز","جوز"),("mdf|ام دي اف","MDF"),("ابلكاش|بلايوود","خشب رقائقي")])
    assembly=[v for pattern,v in [("م[يني]+ف[ي]?كس|minifix","Minifix"),("داول|دوبل|dowel","Dowel"),("براغي|مسامير|screw","براغي")] if re.search(pattern,s)]
    qty=re.search(r"(\d+)\s*(?:طاولات|قطع|tables)",s)
    return dict(dimensions_mm=dims, family=family, material=mat, assembly=assembly, notes=list(dict.fromkeys(notes)), quantity=int(qty[1]) if qty else None)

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

