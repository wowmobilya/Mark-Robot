'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {convert}=require('../modules/chat/smart-measures.js');

test('WOW measurements use the selected output language and accept either Arabic digit set',()=>{
  for(const [text,lang,answer] of [
    ['المقاس: ١٢٠ × ٦٠ سم؟','ar','120 × 60 سم = 1200 × 600 مم'],
    ['ممكن ۲٫۴۵ متر؟','ar','2.45 م = 2450 مم'],
    ['١٨ ملم','ar','18 مم = 1.8 سم'],
    ['Dimensions 100X60*4 cm.','en','100 × 60 × 4 cm = 1000 × 600 × 40 mm'],
    ['1,25 m × 0,63 m','fr','1.25 × 0.63 m = 1250 × 630 mm'],
    ['Genişlik 81,5 santimetre','tr','81.5 cm = 815 mm'],
    ['Толщина 18,1 миллиметра','ru','18.1 мм = 1.81 см'],
    ['Largeur 1,9 mètres','ar','1.9 م = 1900 مم'],
    ['120cmx60cm','en','120 × 60 cm = 1200 × 600 mm'],
    ['0.125 meters','en','0.125 m = 125 mm'],
    ['10.51 mm','en','10.51 mm = 1.051 cm'],
    ['18.00 mm','en','18 mm = 1.8 cm'],
    ['80 سم × 60 سم','tr','80 × 60 cm = 800 × 600 mm']
  ])assert.equal(convert(text,lang),answer,text);
});
test('ambiguous, invalid, compound or unsafe messages never suggest a conversion',()=>{
  for(const value of [undefined,null,42,{},'','hi','12','100×60','100 cm × 50','2m x 70cm','10cm x 20 x 30cm',
    '100 80cm','120cm 75cm','120-130 cm','١٢٠ إلى ١٤٠ سم','-5 cm','− 5 mm','سالب 5 م','0 mm','0.00m','١٢ م²',
    '6 cm3','5 سم مربع','30 m/s','1.000 m','1,000 M','1٬000 مم','09 cm','1.5555 m','0.0001 m','200 m',
    'SKU: 15 cm','P123cm','ID 30mm','#80mm','€ 1m','2m USD','7:30 م','الساعة ٧ م','http://a/3cm',
    '1x2x3x4cm','1xxx2cm','2××3m','<b>2cm</b>','2mm\u202e','a'.repeat(600)+' 5 mm','1.2.3 cm',
    '1 m cm','موعد 6 م','4m \x00','7 م بتوقيت','12 m ago','1m pounds','10 mm or cm',
    '1 cm ×','22cm2','1.20m ± 4cm','60x30CMX'])assert.equal(convert(value,'ar'),'',String(value));
});
