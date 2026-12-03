/* Verified references for the Friday sermon view. See docs/friday-sermon-sources.md. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WFFridaySources = api;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';

  const turkiye = 'https://dinhizmetleri.diyanet.gov.tr/kategoriler/yayinlarimiz/hutbeler';
  const entries = {
    SY: {
      name: {ar:'وزارة الأوقاف السورية',en:'Syrian Ministry of Endowments',tr:'Suriye Vakıflar Bakanlığı',fr:'Ministère syrien des Waqfs',ru:'Министерство вакуфов Сирии'},
      url:'https://t.me/s/SyMOfE?q=%23%D8%AE%D8%B7%D8%A8%D8%A9_%D8%A7%D9%84%D8%AC%D9%85%D8%B9%D8%A9',
      agencyUrl:'https://mow.gov.sy/', language:'ar', kind:'guidance', formats:['guidance','video']
    },
    TR: {
      name: {ar:'رئاسة الشؤون الدينية التركية',en:'Türkiye Presidency of Religious Affairs',tr:'Diyanet İşleri Başkanlığı',fr:'Présidence turque des affaires religieuses',ru:'Управление по делам религий Турции'},
      url:'https://www.turkiye.gov.tr/diyanet-isleri-cuma-ve-bayram-hutbeleri',
      agencyUrl:turkiye, language:'tr', kind:'archive', formats:['text','audio'],
      translationLinks:[
        ['ar',turkiye+'/%D8%B9%D8%B1%D8%A8%D9%8A-(arap%C3%A7a)'],
        ['en',turkiye+'/english-(ingilizce)']
      ]
    },
    EG: {
      name: {ar:'وزارة الأوقاف المصرية',en:'Egyptian Ministry of Endowments',tr:'Mısır Vakıflar Bakanlığı',fr:'Ministère égyptien des Waqfs',ru:'Министерство вакуфов Египта'},
      url:'https://awkafonline.gov.eg/friday-sermon',
      agencyUrl:'https://awkafonline.gov.eg/', language:'ar', kind:'archive', formats:['text','audio','sign']
    },
    AE: {
      name: {ar:'الهيئة العامة للشؤون الإسلامية والأوقاف والزكاة',en:'General Authority of Islamic Affairs, Endowments and Zakat',tr:'İslami İşler, Vakıflar ve Zekât Genel Kurumu',fr:'Autorité générale des affaires islamiques, des Waqfs et de la zakat',ru:'Главное управление по делам ислама, вакуфов и закята'},
      url:'https://www.awqaf.gov.ae/khutba-archive',
      agencyUrl:'https://www.awqaf.gov.ae/', language:'ar', kind:'archive', formats:['text','audio','sign'],
      publishedLanguages:['ar','en']
    },
    SA: {
      name: {ar:'رئاسة الشؤون الدينية بالحرمين',en:'Presidency of Religious Affairs at the Two Holy Mosques',tr:'Haremeyn Din İşleri Başkanlığı',fr:'Présidence des affaires religieuses des Deux Saintes Mosquées',ru:'Управление по делам религий двух святынь'},
      url:'https://rafed.prh.gov.sa/pages/'+encodeURIComponent('خطب-')+'/',
      agencyUrl:'https://rafed.prh.gov.sa/', language:'ar', kind:'archive', formats:['video']
    },
    QA: {
      name: {ar:'وزارة الأوقاف القطرية · منبر',en:'Qatari Ministry of Awqaf · Minbar',tr:'Katar Vakıflar Bakanlığı · Minber',fr:'Ministère qatari des Waqfs · Minbar',ru:'Министерство вакуфов Катара · Минбар'},
      url:'https://islam.gov.qa/news/details/c02e4047-4320-4c40-922d-4860bb435a93/'+encodeURIComponent('وزارة_الأوقاف_تدشّن_تطبيق_"منبر"_لتعزيز_أثر_خطبة_الجمعة_وتوسيع_نطاق_الاستفادة_منها'),
      agencyUrl:'https://islam.gov.qa/', language:'ar', kind:'guidance', formats:['app'],
      publishedLanguages:['ar','en']
    },
    MA: {
      name: {ar:'وزارة الأوقاف والشؤون الإسلامية المغربية',en:'Moroccan Ministry of Endowments and Islamic Affairs',tr:'Fas Vakıflar ve İslami İşler Bakanlığı',fr:'Ministère marocain des Habous et des Affaires islamiques',ru:'Министерство вакуфов и исламских дел Марокко'},
      url:'https://www.habous.gov.ma/#khotba',
      agencyUrl:'https://www.habous.gov.ma/', language:'ar', kind:'current', formats:['text']
    }
  };

  const sources = new Map(Object.entries(entries).map(([country, entry]) => {
    const {translationLinks = [], ...details} = entry;
    return [country,Object.freeze({
      ...details, country, name:Object.freeze(entry.name), formats:Object.freeze(entry.formats),
      translations:Object.freeze(Object.fromEntries(translationLinks)),
      publishedLanguages:Object.freeze(entry.publishedLanguages || [entry.language, ...translationLinks.map(([language])=>language)])
    })];
  }));
  // The prayer widget supplies the original IANA ID from its bundled polygon lookup.
  // Do not infer a country from an offset, time-zone abbreviation or language preference.
  const zones = new Map([
    ['Asia/Damascus','SY'], ['Europe/Istanbul','TR'], ['Asia/Istanbul','TR'], ['Africa/Cairo','EG'],
    ['Asia/Dubai','AE'], ['Asia/Riyadh','SA'], ['Asia/Qatar','QA'], ['Africa/Casablanca','MA']
  ]);

  function get(country) {
    return typeof country === 'string' && /^[A-Za-z]{2}$/.test(country)
      ? sources.get(country.toUpperCase()) || null : null;
  }
  function forZone(zone) {
    return zones.get(zone) || null;
  }
  function link(country, language) {
    const source = get(country);
    if (!source) return null;
    const requested = typeof language === 'string' ? language.toLowerCase().split(/[-_]/)[0] : '';
    const translation = Object.hasOwn(source.translations, requested) ? source.translations[requested] : null;
    return {url:translation || source.url, language:translation ? requested : source.language, translated:Boolean(translation)};
  }
  return Object.freeze({get, forZone, link, countries:Object.freeze([...sources.keys()])});
});
