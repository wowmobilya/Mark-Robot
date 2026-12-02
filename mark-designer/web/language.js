"use strict";
window.DesignerLanguage = (() => {
  const locales={ar:"ar-SY",en:"en-US",tr:"tr-TR",fr:"fr-FR",ru:"ru-RU"};
  function current(){
    try {
      const host=parent!==window && (parent.WFOperations?.locale?.() || parent.document.documentElement.lang);
      return Object.hasOwn(locales,host)?host:"ar";
    }catch{return "ar";}
  }
  const lexicon={
    "طاولات متداخلة":["tables gigognes","tables gigogne","nesting tables","nested tables","iç içe sehpalar","zigon sehpa","вложенные столики","набор столиков"],
    "طاولة وسط":["coffee table","table basse","orta sehpa","журнальный столик","журнальный стол"],
    "طاولة جانبية":["side table","end table","table d’appoint","table d'appoint","yan sehpa","приставной столик"],
    "تلفزيون":["tv stand","tv unit","media console","tv console","meuble télé","meuble tv","tv ünitesi","televizyon ünitesi","тумба под телевизор","тумба под тв","тв-тумба"],
    "كومود":["bedside table","nightstand","table de chevet","komodin","прикроватная тумба","тумбочка"],
    "خزانة ملابس":["wardrobe","garde-robe","armoire","gardırop","gardırob","elbise dolabı","платяной шкаф","гардероб","шкаф"],
    "تسريحة":["dresser","chest of drawers","commode","şifonyer","комод"],
    "سرير":["bed frame","bed","cadre de lit","lit","karyola","yatak","кровать","кровати"],
    "كنبة":["sofa","couch","canapé","kanepe","koltuk","диван"],
    "كونسول":["console","konsol","консоль"],
    "خزانة":["cabinet","bookcase","bibliothèque","dolap","kitaplık","стеллаж"],
    "طاولة":["table","masa","стол"],
    "عرض":["width","largeur","genişlik","genişliği","eninde","ширина","шириной"],
    "طول":["length","longueur","uzunluk","uzunluğu","длина","длиной"],
    "عمق":["depth","profondeur","derinlik","derinliği","глубина","глубиной"],
    "ارتفاع":["height","hauteur","yükseklik","yüksekliği","высота","высотой"],
    "سماكة":["thickness","épaisseur","kalınlık","kalınlığı","толщина","толщиной"],
    "جوز أمريكي":["american walnut","noyer américain","amerikan cevizi","американский орех"],
    "جوز":["walnut","noyer","ceviz","орех"],"بلوط":["oak","chêne","meşe","дуб"],
    "ترافنتين":["travertine","travertin","traverten","травертин"],
    "بيضاوي":["oval","ovale","овальный","овальная"],
    "مدور":["round","rond","ronde","yuvarlak","круглый","круглая"],
    "مستطيل":["rectangular","rectangulaire","dikdörtgen","прямоугольный"],
    "براغي":["screws","screw","vis","vidalar","vida","шурупы","винты"],
    "أوتاد":["dowels","dowel","tourillons","kavela","шканты"],
    "minifix":["minifiks","минификс","минификсы"],
    "mm":["millimeters","millimetres","millimètres","millimètre","milimetre","миллиметров","миллиметра","мм"],
    "cm":["centimeters","centimetres","centimètres","santimetre","сантиметров","сантиметра","см"],
    "m":["meters","metres","mètres","metre","метров","метра","м"]
  };
  const entries=Object.entries(lexicon).flatMap(([to,terms])=>terms.map(term=>[term,to])).sort((a,b)=>b[0].length-a[0].length);
  const replacements=new Map(entries);
  const pattern=new RegExp("(?<![\\p{L}])("+entries.map(([term])=>term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![\\p{L}])","giu");
  function normalize(input){
    const text=input.normalize("NFC").replace(/[’]/g,"'").replace(/[×✕]/g,"x");
    return text.replace(pattern,word=>replacements.get(word.toLocaleLowerCase("tr-TR"))||replacements.get(word.toLowerCase())||word)
      .replace(/(عرض|طول|عمق|ارتفاع|سماكة)\s+(?:of|de|на|в)\s+/gi,"$1 ");
  }
  return {current,normalize,voice:()=>locales[current()]};
})();
