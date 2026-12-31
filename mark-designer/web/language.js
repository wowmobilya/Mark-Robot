"use strict";
window.DesignerLanguage = (() => {
  const locales={ar:"ar-SY",en:"en-US",tr:"tr-TR",fr:"fr-FR",ru:"ru-RU"};
  const languageNames={ar:"العربية",en:"English",tr:"Türkçe",fr:"Français",ru:"Русский"};
  let selected;
  function supported(value){
    const code=String(value||"").toLowerCase().split("-")[0];
    return Object.hasOwn(locales,code)?code:null;
  }
  function current(){
    if(parent!==window)try{
      return supported(parent.WFOperations?.locale?.()) || supported(parent.document.documentElement.lang) || "ar";
    }catch{return "ar";}
    if(!selected)try{selected=supported(localStorage.getItem("mark-designer.language"));}catch{}
    return selected||"ar";
  }
  function choose(language){
    if(parent!==window||!supported(language))return;
    selected=supported(language);
    try{localStorage.setItem("mark-designer.language",selected);}catch{}
    document.dispatchEvent(new Event("designer-language-change"));
  }
  const lexicon={
    "برجيه":["armchair","lounge chair","bergère","fauteuil","berjer","tekli koltuk","кресло"],
    "طاولات متداخلة":["tables gigognes","tables gigogne","nesting tables","nested tables","iç içe sehpalar","zigon sehpa","вложенные столики","набор столиков"],
    "طاولة وسط":["coffee table","table basse","orta sehpa","orta sehpası","журнальный столик","журнальный стол"],
    "طاولة جانبية":["side table","end table","table d’appoint","table d'appoint","yan sehpa","yan sehpası","приставной столик"],
    "تلفزيون":["tv stand","tv unit","media console","tv console","meuble télé","meuble tv","tv ünitesi","tv sehpası","televizyon ünitesi","тумба под телевизор","тумба под тв","тв-тумба"],
    "كومود":["bedside table","nightstand","table de chevet","komodin","komodini","прикроватная тумба","тумбочка"],
    "خزانة ملابس":["wardrobe","garde-robe","armoire","gardırop","gardırob","elbise dolabı","gardırobu","платяной шкаф","гардероб","шкаф"],
    "تسريحة":["dresser","chest of drawers","commode","şifonyer","çekmeceli dolap","комод"],
    "سرير":["bed frame","bed","cadre de lit","lit","karyola","yatak","yatağı","кровать","кровати"],
    "كنبة":["sofa","couch","canapé","kanepe","koltuk","диван"],
    "كونسول":["console","konsol","konsolu","консоль"],
    "خزانة":["cabinet","bookcase","bibliothèque","dolap","dolabı","kitaplık","kitaplığı","стеллаж"],
    "طاولة":["table","masa","masası","sehpa","sehpası","стол"],
    "عرض":["width","largeur","genişlik","genişliği","genişliğinde","eni","eninde","ширина","шириной"],
    "طول":["length","longueur","uzunluk","uzunluğu","uzunluğunda","boyu","boyunda","длина","длиной"],
    "عمق":["depth","profondeur","derinlik","derinliği","derinliğinde","глубина","глубиной"],
    "ارتفاع":["height","hauteur","yükseklik","yüksekliği","yüksekliğinde","высота","высотой"],
    "سماكة":["thickness","épaisseur","kalınlık","kalınlığı","kalınlığında","толщина","толщиной"],
    "قطر":["diameter","diamètre","çapı","çapında","диаметр","диаметром"],
    "نصف متر":["half a metre","half a meter","half metre","half meter","un demi-mètre","demi-mètre","yarım metre","полметра"],
    "1.5 m":["one and a half metres","one and a half meters","bir buçuk metre","1 buçuk metre","un mètre et demi","1 mètre et demi","полтора метра"],
    "2.5 m":["two and a half metres","two and a half meters","iki buçuk metre","2 buçuk metre","deux mètres et demi","2 mètres et demi","два с половиной метра"],
    "1 m":["one metre","one meter","bir metre","un mètre","один метр"],"2 m":["two metres","two meters","iki metre","deux mètres","два метра"],
    "زان":["beech","hêtre","kayın","бук"],
    "جوز أمريكي":["american walnut","noyer américain","amerikan cevizi","американский орех"],
    "جوز":["walnut","noyer","ceviz","орех"],"بلوط":["oak","chêne","meşe","дуб"],
    "ترافنتين":["travertine","travertin","traverten","травертин"],
    "بيضاوي":["oval","ovale","овальный","овальная"],
    "مدور":["round","rond","ronde","yuvarlak","круглый","круглая"],
    "مستطيل":["rectangular","rectangulaire","dikdörtgen","прямоугольный"],
    "براغي":["screws","screw","vis","vidalar","vida","шурупы","винты"],
    "أوتاد":["dowels","dowel","tourillons","kavela","шканты"],
    "وصلة 45 درجة":["mitre joint","miter joint","mitred joint","mitered joint","gönye birleştirme","gönye birleşim","gönyeli birleşim","gönyeli birleştirme","assemblage d'onglet","assemblage à onglet","соединение на ус"],
    "minifix":["minifiks","минификс","минификсы"],
    "mm":["millimeters","millimetres","millimètres","millimètre","milimetre","миллиметров","миллиметра","мм"],
    "cm":["centimeters","centimetres","centimètres","santimetre","сантиметров","сантиметра","см"],
    "m":["meters","metres","mètres","mètre","metre","метр","метров","метра","м"]
  };
  const entries=Object.entries(lexicon).flatMap(([to,terms])=>terms.map(term=>[term,to])).sort((a,b)=>b[0].length-a[0].length);
  const replacements=new Map(entries);
  const pattern=new RegExp("(?<![\\p{L}])("+entries.map(([term])=>term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![\\p{L}])","giu");
  function normalize(input){
    const text=input.normalize("NFC").replace(/[’]/g,"'").replace(/[×✕]/g,"x")
      // Turkish "120'ye 60" is 120 x 60.
      .replace(/(\d)\s*(cm|mm|m|santim|metre)?(?:'?y[ea]|'[ea])\s+(?=\d)/gi,(all,n,unit)=>n+(unit?" "+unit:"")+" x ");
    return text.replace(pattern,word=>replacements.get(word.toLocaleLowerCase("tr-TR"))||replacements.get(word.toLowerCase())||word)
      .replace(/(عرض|طول|عمق|ارتفاع|سماكة)\s+(?:of|de|на|в)\s+/gi,"$1 ");
  }
  return {current,choose,languageNames,normalize,voice:()=>locales[current()]};
})();
