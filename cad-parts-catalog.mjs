// Profiles are normalized to a ten-unit drafting grid and scaled independently in millimetres.
export const groups = {
  seating:{ar:'هياكل الجلوس',en:'Seating frames'}, tables:{ar:'طاولات',en:'Tables'},
  storage:{ar:'خزائن وتخزين',en:'Cabinetry'}, beds:{ar:'أسرّة',en:'Beds'},
  office:{ar:'مكاتب',en:'Desks'}, kitchen:{ar:'مطابخ',en:'Kitchen'},
  display:{ar:'أثاث العرض',en:'Display furniture'}, entry:{ar:'أثاث المدخل',en:'Entry furniture'},
  workshop:{ar:'تجهيزات الورشة',en:'Workshop fixtures'}, upholstery:{ar:'تنجيد',en:'Upholstery'}
};
const profiles={
  rect:'0,0 10,0 10,10 0,10',
  trap:'1,0 9,0 10,10 0,10',
  wedge:'0,0 10,3 10,10 0,10',
  triangle:'0,0 10,10 0,10',
  clip:'1,0 9,0 10,1 10,9 9,10 1,10 0,9 0,1',
  corner:'0,0 10,0 10,5 5,10 0,10',
  l:'0,0 10,0 10,4 4,4 4,10 0,10',
  u:'0,0 2,0 2,7 8,7 8,0 10,0 10,10 0,10',
  arch:'0,3 1,1.5 3,0.4 5,0 7,0.4 9,1.5 10,3 10,10 0,10',
  crown:'0,2 2,2 4,0 6,0 8,2 10,2 10,10 0,10',
  apron:'0,0 10,0 10,10 8,10 7,6 5,5 3,6 2,10 0,10',
  t:'0,0 10,0 10,3 6,3 6,10 4,10 4,3 0,3',
  dog:'0,0 10,0 10,3 8,3 8,7 10,7 10,10 0,10 0,7 2,7 2,3 0,3',
  cleat:'0,0 10,0 10,7 8,10 2,10 0,7',
  heel:'0,0 8,0 10,10 6,10 5,4 0,4',
  notch:'0,0 7,0 7,2 10,2 10,10 0,10',
  toe:'0,0 10,0 10,8 8,8 8,10 0,10',
  stepped:'0,0 4,0 4,3 7,3 7,6 10,6 10,10 0,10',
  taper:'0,0 10,0 7,10 3,10',
  brace:'0,7 8,0 10,2 2,10 0,10',
  butterfly:'0,0 5,3 10,0 10,10 5,7 0,10',
  key:'2,0 8,0 8,3 6,3 6,10 4,10 4,3 2,3',
  saddle:'0,0 2,0 3,2 5,3 7,2 8,0 10,0 10,10 0,10',
  rocker:'0,4 2,6 5,7 8,6 10,4 10,7 8,9 5,10 2,9 0,7',
  wing:'0,0 5,0.4 8,2 10,5 8,7 6,7 5,10 0,10',
  scallop:'0,0 10,0 10,7 8,10 6,7 4,10 2,7 0,10'
};
// Each row is a different workshop component with its own stock dimensions and cutting profile.
const rows=`
seating
seat-deck|قاعدة المقعد|Seat deck|590 550 15|clip
front-seat-rail|عارضة المقعد الأمامية|Front seat rail|610 95 30|rect
back-post|قائم الظهر المائل|Raked back post|120 805 32|wedge
arm-cheek|جانب مسند الذراع|Arm cheek|740 390 18|wing
rocker-runner|زلاجة الكرسي الهزاز|Rocker runner|860 105 35|rocker
corner-gusset|مثلث تقوية المقعد|Seat corner gusset|165 165 18|triangle
seat-leg|رجل الكرسي المخروطية|Tapered chair leg|64 430 38|taper
back-splat|لوح وسط ظهر الكرسي|Chair back splat|205 390 18|dog
webbing-rail|حامل أحزمة المقعد|Webbing anchor rail|550 58 32|rect
wing-panel|جناح البرجير|Bergère wing|320 560 18|wing
back-crest|تاج ظهر الكرسي|Chair crest rail|495 105 24|crown
tables
dining-top|سطح طاولة الطعام|Dining tabletop|1600 850 32|clip
corner-tabletop|سطح طاولة زاوية|Corner tabletop|690 690 25|corner
table-apron|مئزر طاولة مقوس|Arched table apron|920 130 24|apron
trestle-foot|قدم طاولة حاملة|Trestle foot|675 110 48|cleat
pedestal-web|دعامة قاعدة الطاولة|Pedestal web|470 650 36|taper
end-table-leg|رجل طاولة جانبية|End table leg|85 550 35|wedge
drop-leaf|جناح طاولة قابل للطي|Drop leaf|750 310 25|clip
leaf-support|دعامة الجناح المفصلي|Swing leaf bracket|300 240 25|triangle
stretcher-key|مفتاح عارضة الربط|Trestle stretcher key|70 135 15|wedge
console-skirt|حزام طاولة الكونسول|Console skirt|1040 125 22|scallop
table-crossfoot|قدم متقاطعة|Cross-lap base foot|680 100 36|notch
storage
cabinet-gable|جنب خزانة بسحبة قاعدة|Cabinet gable with toe recess|580 805 18|toe
shelf-board|رف قابل للضبط|Adjustable shelf|760 440 18|rect
face-stile|قائم إطار الواجهة|Face frame stile|65 760 19|rect
door-panel|حشوة باب الخزانة|Cabinet door infill|355 610 12|rect
drawer-front|واجهة درج مشطوفة الزوايا|Clipped drawer front|540 185 19|clip
drawer-bottom|قاع الدرج|Drawer bottom|465 420 6|rect
hanger-cleat|شريحة تعليق الخزانة|Cabinet hanging strip|700 70 19|cleat
shelf-corbel|كتيفة رف زخرفية|Shelf corbel|200 250 26|heel
corner-shelf|رف ركن خماسي|Pentagonal corner shelf|440 440 18|corner
bin-divider|فاصل صندوق مائل|Sloping bin divider|390 285 12|wedge
plinth-return|جانب وزرة القاعدة|Plinth return|480 100 18|notch
beds
headboard|لوح رأس السرير|Arched headboard|1550 860 25|arch
footboard|لوح قدم السرير|Footboard|1530 490 24|crown
bed-rail|عارضة جانب السرير|Bed side rail|1960 180 28|rect
mattress-slat|شريحة حمل المرتبة|Mattress slat|1450 75 16|rect
slat-ledger|شريحة إسناد الشرائح|Slat support ledger|1890 35 35|rect
bed-centre-leg|رجل العارضة الوسطى|Centre beam foot|80 240 38|t
bunk-guard|حاجز سرير طابقي|Bunk safety rail blank|1020 200 25|clip
ladder-stringer|جنب سلم السرير|Bed ladder stringer|125 1310 28|wedge
ladder-tread|درجة سلم السرير|Ladder tread|350 95 26|clip
trundle-side|جنب سرير سحّاب|Trundle side|1770 210 18|toe
pillow-stop|حاجز الوسادة|Pillow stop|780 140 18|arch
office
desk-return|رجعة مكتب زاوية|L-shaped desk return|1450 1050 28|l
keyboard-tray|رف لوحة المفاتيح|Keyboard tray|690 325 18|clip
monitor-riser|جنب رافع الشاشة|Monitor riser cheek|260 135 18|apron
privacy-panel|لوح حجب أمام المكتب|Desk modesty panel|1080 450 18|cleat
cpu-shelf|رف وحدة الحاسوب|Computer tower shelf|320 520 18|rect
cable-comb|حامل مجرى الأسلاك|Cable channel bracket|150 110 15|u
lectern-side|جانب منصة محاضرة|Lectern cheek|430 1060 24|wedge
book-rest|حاجز كتاب المنصة|Lectern book lip|475 42 16|rect
file-cradle|طرف حامل الملفات|File cradle end|320 300 15|saddle
desk-pedestal|جنب وحدة أدراج مكتب|Desk pedestal side|515 670 18|toe
writing-slope|جنب لوح الكتابة المائل|Writing slope cheek|360 110 18|triangle
kitchen
sink-rail|عارضة حوض الغسيل|Sink base front rail|765 105 19|rect
sink-shelf|رف مع فتحة السيفون|Trap clearance shelf|745 510 18|u
spice-rack-end|طرف رف التوابل|Spice rack end|145 385 15|stepped
bottle-cradle|حامل عنق الزجاجة|Bottle neck cradle|130 155 18|saddle
tray-divider|فاصل صواني الخبز|Baking tray divider|485 390 12|corner
plate-rack-base|قاع حامل الأطباق|Plate rack base|545 225 18|rect
island-bracket|كتيفة سطح الجزيرة|Island worktop bracket|365 300 32|heel
range-valance|شريط زخرفي للشفاط|Range hood valance|870 165 22|apron
breakfast-bar|سطح بار الإفطار|Breakfast bar top|1300 460 32|clip
pantry-step|جنب درجة خزانة المؤن|Pantry step side|480 425 22|stepped
pot-lid-stop|حاجز أغطية القدور|Pot lid retaining rail|420 78 15|cleat
display
easel-back-leg|رجل خلفية لحامل عرض|Display easel rear leg|70 1230 24|taper
book-display-cheek|جنب عرض الكتب|Book display stair cheek|520 620 18|stepped
sign-pediment|تاج لافتة عرض|Sign pediment|640 155 18|crown
stand-base|قاعدة حامل العرض|Display stand base|515 425 25|clip
brochure-side|جانب حامل الكتيبات|Brochure pocket side|200 270 12|wedge
platter-rest|دعامة طبق عرض|Display platter rest|280 160 18|saddle
shop-riser|جنب منصة المتجر|Shop riser side|520 290 19|apron
display-lintel|عتبة خزانة عرض|Showcase lintel|820 125 22|arch
poster-clamp|شريحة تثبيت الملصق|Poster clamping bar|620 50 18|rect
jewellery-bust|لوح عرض القلائد|Necklace display bust|220 330 15|dog
bookend|مسند كتب|Bookend cheek|175 205 18|corner
entry
coat-back|لوح علاقة المعاطف|Coat rack backboard|880 195 20|crown
shoe-rack-side|جنب رف الأحذية|Shoe rack cheek|320 475 18|wedge
boot-scraper|كتيفة ممسحة الحذاء|Boot scraper bracket|170 130 25|saddle
hall-bench-end|جانب مقعد المدخل|Hall bench end|380 430 25|apron
umbrella-base|قاعدة حامل المظلات|Umbrella stand base|270 270 24|clip
mirror-crest|تاج مرآة المدخل|Hall mirror crest|545 135 18|arch
key-shelf|رف المفاتيح|Key ledge|360 110 18|cleat
mail-sorter|فاصل حامل البريد|Mail sorter divider|285 170 12|corner
hall-tree-foot|قدم مشجب الملابس|Hall tree foot|445 95 32|heel
bootjack|لوح خلع الأحذية|Boot jack blank|150 345 22|u
doorstop|إسفين تثبيت الباب|Doorstop wedge|155 55 42|triangle
workshop
push-stick|عصا دفع المنشار|Saw push stick|375 85 15|heel
sanding-block|قبضة صنفرة|Sanding block blank|155 72 32|clip
bench-hook|ظهر خطاف المنضدة|Bench hook fence|265 50 25|rect
mitre-fence|سياج دليل الزاوية|Mitre jig fence|510 90 20|wedge
assembly-square|زاوية تثبيت التجميع|Assembly clamping square|240 240 18|l
sawhorse-leg|رجل حصان النشر|Sawhorse leg blank|120 720 28|taper
sawhorse-gusset|لوح تقوية حصان النشر|Sawhorse gusset|455 230 18|trap
clamp-rack|دعامة حامل الملازم|Clamp rack bracket|235 185 22|triangle
router-base|قاعدة دليل الفريزة|Router guide base blank|290 225 12|clip
contour-gauge|قالب فحص التقوس|Curvature checking gauge|315 90 12|rocker
joint-key|مفتاح تعشيق فراشة|Butterfly joint key|90 55 12|butterfly
upholstery
seat-foam|إسفنج مقعد مقصوص الزوايا|Clipped seat foam|570 525 110|clip
arm-foam|إسفنج جانب الذراع|Arm profile foam|675 245 50|wing
back-foam|إسفنج مسند الظهر|Back cushion foam|565 415 85|trap
lumbar-pad|وسادة دعم أسفل الظهر|Lumbar pad core|420 185 75|arch
shell-batting|حشوة قشرة الظهر|Back shell batting|535 470 15|crown
arm-cap|بطانة أعلى المسند|Arm cap pad|665 155 45|clip
seat-boxing|شريط جوانب وسادة المقعد|Seat cushion boxing strip|570 120 5|rect
wing-liner|بطانة جناح البرجير|Wing chair liner|285 485 12|wing
kick-pleat|قالب ثنية الستارة السفلية|Kick pleat cutting blank|185 210 4|rect
bolster-end|طرف وسادة أسطوانية|Bolster end pad|170 170 20|ellipse
headrest-pad|نواة مسند الرأس|Headrest foam core|370 180 65|saddle
`.trim().split('\n');
export const catalog=[];
let currentGroup;
for(const row of rows){
  if(!row.includes('|')){currentGroup=row;continue;}
  const [id,ar,en,dimensions,profile]=row.split('|');
  const [width,height,thickness]=dimensions.split(' ').map(Number);
  catalog.push({id,group:currentGroup,name:{ar,en},width,height,thickness,profile});
}
const byId=new Map(catalog.map(part=>[part.id,part]));
const fold=text=>String(text).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/ـ/g,'').replace(/ى/g,'ي');
const index=catalog.map(entry=>fold([entry.id,entry.name.ar,entry.name.en,groups[entry.group].ar,groups[entry.group].en].join(' ')));
export function searchParts(query='',group=''){
  const tokens=fold(query).trim().split(/\s+/).filter(Boolean);
  return catalog.filter((part,i)=>(!group||part.group===group)&&tokens.every(token=>index[i].includes(token)));
}
export function createCatalogPart(id,dimensions={},language='ar'){
  const entry=byId.get(id);if(!entry)throw new RangeError('Unknown part');
  const {width=entry.width,height=entry.height,thickness=entry.thickness}=dimensions;
  if(![width,height,thickness].every(value=>Number.isFinite(value)&&value>0&&value<=100000))throw new RangeError('Invalid dimensions');
  const part={id:globalThis.crypto.randomUUID(),name:entry.name[language]||entry.name.en,x:0,y:0,quantity:1,material:'',thickness};
  if(entry.profile==='rect')return {...part,type:'panel',width,height};
  const raw=entry.profile==='ellipse'?Array.from({length:64},(_,i)=>[Math.cos(i*Math.PI/32),Math.sin(i*Math.PI/32)]):
    profiles[entry.profile].split(' ').map(pair=>pair.split(',').map(Number));
  const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys);
  const sx=width/(Math.max(...xs)-minX),sy=height/(Math.max(...ys)-minY);
  return {...part,type:'outline',points:raw.map(([x,y])=>[(x-minX)*sx,(y-minY)*sy])};
}
