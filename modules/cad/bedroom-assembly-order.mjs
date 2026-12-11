import {hafeleRailSocket,ovalRail} from './bedroom-rail-socket.mjs?v=587';
import {zikon808} from './bedroom-joinery.mjs?v=591';

// English, Arabic, Turkish, French and Russian align with the wardrobe editor.
const copy={
  main:['Main run','الجناح الرئيسي','Ana gövde','Module principal','Основная секция'],
  return:['Return wing','جناح الزاوية','Dönüş gövdesi','Retour','Угловая секция'],
  body:['Assemble the frame','تجميع الهيكل','Gövdeyi kurun','Assembler le caisson','Сборка корпуса'],
  bodyHint:['Match base, sides and top by part ID. Keep the joint seats accessible.','طابق القاعدة والقوائم والسقف حسب رمز القطعة، واترك مواضع الوصلات مكشوفة.','Alt, yan ve üst tablaları parça kodlarıyla eşleştirin. Bağlantı yuvalarını erişilebilir tutun.','Repérer le fond bas, les côtés et le dessus par leur code. Garder les logements accessibles.','Сопоставьте дно, боковины и крышку по кодам деталей. Оставьте доступ к соединениям.'],
  manualBody:['Confirm the frame fixing on the actual board before closing the frame.','تحقّق من وسيلة تثبيت الهيكل على اللوح الفعلي قبل إغلاقه.','Gövdeyi kapatmadan önce bağlantıyı gerçek levhada doğrulayın.','Valider la fixation sur le panneau réel avant de fermer le caisson.','Проверьте крепёж на образце плиты перед сборкой корпуса.'],
  joints:['cam joints','وصلات مينيفكس','minifiks bağlantısı','assemblages à excentrique','эксцентриковые стяжки'],
  sleeveHint:['Fit the plastic sleeves into the mating panel and thread in the matching studs. Turn each cam opening toward its stud and fit the covers after tightening.','ركّب الجلب البلاستيكية في اللوح المقابل واربط فيها المسامير المطابقة. وجّه فتحة كل كامة نحو مسمارها وضع الأغطية بعد الشد.','Plastik dübelleri karşı levhaya yerleştirip uygun milleri takın. Eksantrik ağızlarını millere çevirin ve kapakları sıkma sonrası takın.','Insérer les douilles plastiques dans le panneau opposé et y visser les tiges. Orienter chaque excentrique vers sa tige. Poser les caches après serrage.','Вставьте пластиковые втулки в ответную панель и вверните подходящие штоки. Направьте вход каждого эксцентрика к штоку, после затяжки поставьте заглушки.'],
  camHint:['Use the joint map to pair each cam with its stud. Tighten after checking alignment.','طابق كل كامة مع مسمارها حسب خريطة التجميع، ثم شدّ الوصلات بعد ضبط المحاذاة.','Her eksantriği şemadaki miliyle eşleştirin. Hizalamadan sonra sıkın.','Appairer chaque excentrique et sa tige selon le plan. Serrer après alignement.','Совместите каждый эксцентрик и шток по карте сборки. Затяните после выравнивания.'],
  fixed:['fixed shelves','رفوف ثابتة','sabit raf','tablettes fixes','стационарные полки'],
  fixedHint:['Engage the fixed shelves between the uprights while bringing the frame together.','أدخل الرفوف الثابتة بين القوائم أثناء ضمّ الهيكل.','Gövdeyi toplarken sabit rafları dikmeler arasına yerleştirin.','Engager les tablettes fixes entre les montants pendant la fermeture du caisson.','Установите фиксированные полки между стойками при сборке корпуса.'],
  review:['Confirm the fitting','التحقق من التثبيت','Bağlantıyı doğrulayın','Vérifier la fixation','Проверка крепления'],
  blocked:['Resolve the fitting conflicts in the assembly tab before assembly.','عالج تعارضات العُدّة في تبويب التجميع قبل بدء التركيب.','Montajdan önce donanım sekmesindeki çakışmaları giderin.','Corriger les conflits dans l’onglet de montage avant l’assemblage.','Перед сборкой устраните конфликты во вкладке фурнитуры.'],
  structural:['shelves requiring an approved joint','رفوف تحتاج اعتماد وصلة','bağlantısı doğrulanacak raf','tablettes à fixation à valider','полки с неподтверждённым креплением'],
  structuralHint:['Select the joint and validate its template for these shelves before assembling the frame.','اعتمد الوصلة وقالبها لهذه الرفوف قبل تجميع الهيكل.','Bu rafların bağlantısını ve şablonunu gövdeyi toplamadan doğrulayın.','Valider le raccord et son gabarit avant de monter le caisson.','До сборки корпуса подберите крепёж этих полок и проверьте шаблон.'],
  roof:['Template the sloped ceiling','مطابقة ميل السقف','Eğimli tavan şablonu','Relever la pente','Шаблон ската'],
  roofHint:['Measure the slope and clearances on site. Trial-fit the angled supports and cap. Confirm their fixing before boring.','قِس الميل وفراغ التركيب في الموقع، وجرّب الدعامات والغطاء المائل واعتمد تثبيتها قبل الحفر.','Eğimi ve boşlukları yerinde ölçün. Eğimli takozları ve üst tablayı deneyin. Delmeden sabitlemeyi doğrulayın.','Relever pente et jeux sur place. Présenter les tasseaux et le dessus, puis valider la fixation avant perçage.','Проверьте уклон и зазоры на месте. Примерьте наклонные опоры и крышку, согласуйте крепёж до сверления.'],
  square:['Square and stabilise','تربيع الهيكل وتثبيته','Gönyeye alıp sabitleyin','Mettre d’équerre et stabiliser','Выверка корпуса'],
  back:['Check the diagonals, then fit the back and verify the anchorage for the actual wall.','قارن القطرين، ثم ثبّت الظهر وراجع تثبيت الخزانة بالحائط الفعلي.','Köşegenleri kontrol edin, arkalığı takın ve duvar sabitlemesini yerinde doğrulayın.','Contrôler les diagonales, poser le dos puis vérifier l’ancrage au mur réel.','Проверьте диагонали, установите заднюю стенку и проверьте крепление к фактической стене.'],
  backless:['Check both diagonals and confirm lateral bracing and anchorage on site for this open back.','قارن القطرين واعتمد التدعيم الجانبي والتثبيت في الموقع لهذه الخزانة المفتوحة من الخلف.','Köşegenleri, arkalıksız gövdenin yanal desteğini ve duvar bağlantısını yerinde doğrulayın.','Vérifier diagonales, contreventement et ancrage sur place pour ce caisson sans dos.','Для корпуса без задней стенки проверьте диагонали, боковую жёсткость и крепления на месте.'],
  grooveSquare:['Verify both diagonals with the sheet fully seated in all four grooves. Confirm the wall fixing on site.','قارن القطرين بعد دخول الظهر في المجاري الأربعة. تحقّق من تثبيت الخزانة بالحائط في الموقع.','Arkalık dört kanala da oturduğunda köşegenleri ve yerinde duvar bağlantısını doğrulayın.','Vérifier les diagonales après engagement du dos dans les quatre rainures. Valider la fixation au mur sur place.','Проверьте диагонали, когда стенка вошла во все четыре паза. Уточните крепление к стене на месте.'],
  corner:['Fit the corner','ضبط الزاوية','Köşeyi birleştirin','Ajuster l’angle','Стыковка в углу'],
  cornerHint:['Align both frames at the wall angle. Trial-fit the corner fillers and caps using the return-wing part IDs.','حاذِ الهيكلين مع زاوية الجدار وجرّب حشوات الزاوية وأغطيتها حسب رموز جناح الزاوية.','İki gövdeyi duvar açısına göre hizalayın. Köşe dolgu ve kapama parçalarını dönüş kodlarıyla deneyin.','Aligner les deux caissons sur l’angle du mur. Présenter les fileurs et les caches selon les codes du retour.','Совместите корпуса по углу стен. Примерьте доборы и накладки по кодам угловой секции.'],
  rail:['Seat the hanging rails','تركيب قضبان الملابس','Askı borularını takın','Poser les tringles','Монтаж штанг'],
  rails:['rails','قضبان','askı borusu','tringles','штанги'],
  railHint:['Install the matching socket at each end. Check the seated tube length on the installed pair before final cutting.','ركّب القاعدة المطابقة عند كل طرف، وجرّب طول القضيب داخل القاعدتين قبل القص النهائي.','Her uca uygun flanşı takın. Kesmeden önce boru boyunu takılı flanşlarda kontrol edin.','Poser un support correspondant à chaque extrémité. Vérifier la longueur de la tringle entre les supports avant la coupe.','Установите соответствующие держатели на обоих концах и перед резкой проверьте длину трубы по месту.'],
  lift:['Fit the wardrobe lift','تركيب المصعد','Gardırop asansörünü takın','Poser l’élévateur','Монтаж пантографа'],
  liftHint:['Use the supplied template for both side mechanisms. Test the full forward stroke.','استخدم قالب الطقم للآليتين الجانبيتين وجرّب المشوار الأمامي كاملاً.','İki yan mekanizmada birlikte verilen şablonu kullanın. İleri hareketin tamamını deneyin.','Utiliser le gabarit fourni pour les deux mécanismes. Tester toute la course vers l’avant.','Установите оба боковых механизма по штатному шаблону. Проверьте полный ход вперёд.'],
  liftReview:['Check lift clearance','مراجعة خلوص المصعد','Asansör boşluğunu kontrol edin','Vérifier le dégagement','Проверка свободного хода'],
  liftBlocked:['The requested lift does not fit. Revise this bay before ordering or drilling.','المصعد المطلوب لا يتّسع هنا. عدّل الخانة قبل الطلب أو الحفر.','Seçilen asansör sığmıyor. Sipariş veya delme öncesinde bölmeyi düzeltin.','L’élévateur prévu ne rentre pas. Modifier ce module avant commande ou perçage.','Выбранный пантограф не помещается. Измените секцию до заказа или сверления.'],
  drawers:['Install drawer boxes','تركيب الأدراج','Çekmeceleri takın','Poser les tiroirs','Установка ящиков'],
  boxes:['drawer boxes','صناديق أدراج','çekmece kutusu','caissons de tiroir','ящики'],
  runnerHint:['Mount the cabinet and drawer members as a matched pair following the runner template. Check free travel.','ركّب جزأي السكة على الجسم والدرج حسب قالبها، ثم جرّب حركة الدرج على الجانبين.','Gövde ve çekmece raylarını şablona göre eşleştirip takın. Hareketi deneyin.','Poser les deux éléments de chaque coulisse d’après son gabarit. Vérifier la course.','Установите парные элементы направляющих на корпус и ящик по их шаблону. Проверьте ход.'],
  runnerReview:['Confirm the runner and its clearances for each unassigned drawer before fastening.','اختر سكة كل درج غير محدد وراجع خلوصها قبل تثبيتها.','Rayı atanmamış her çekmecenin rayını ve boşluklarını sabitlemeden doğrulayın.','Pour tout tiroir sans coulisse définie, valider la référence et ses jeux avant fixation.','Для каждого ящика без назначенных направляющих уточните тип и зазоры до монтажа.'],
  movable:['Place the adjustable shelves','تركيب الرفوف المتحركة','Hareketli rafları yerleştirin','Poser les tablettes réglables','Установка переставных полок'],
  shelves:['adjustable shelves','رفوف متحركة','hareketli raf','tablettes réglables','переставные полки'],
  shelfHint:['Fit supports for each shelf at equal height on both sides. Check each shelf sits on every support.','ركّب حوامل كل رف على ارتفاع واحد من الجانبين، وتحقق من استناده إلى كل حامل.','Her rafın pimlerini iki yanda aynı yüksekliğe takın. Rafın tüm pimlere oturduğunu kontrol edin.','Poser les taquets de chaque tablette à hauteur égale sur les deux côtés. Vérifier tous les appuis.','Разместите опоры каждой полки на одной высоте с обеих сторон. Проверьте все точки опоры.'],
  shelfReview:['Confirm the support and its mounting template for unassigned shelves.','اعتمد حوامل الرفوف غير المحددة وقالب تركيبها.','Pimi atanmamış raflar için uygun desteği ve şablonunu doğrulayın.','Valider le support et son gabarit pour les tablettes non équipées.','Для полок без назначенных опор проверьте тип опоры и шаблон.'],
  light:['Fit the lighting','تركيب الإنارة','Aydınlatmayı takın','Poser l’éclairage','Установка подсветки'],
  lightHint:['Plan cable access before closing panels. Fit the channels and diffusers at their listed positions and test the matching driver.','حضّر مسار الأسلاك قبل إغلاق الألواح. ثبّت البروفيلات والناشرات بمواضعها وجرّب وحدة التغذية المطابقة.','Panelleri kapatmadan kablo yolunu hazırlayın. Profil ve difüzörleri belirtilen konumda takıp uygun sürücüyü deneyin.','Prévoir le passage des câbles avant fermeture. Monter profils et diffuseurs aux emplacements prévus et tester le pilote adapté.','Предусмотрите кабельные проходы до закрытия панелей. Установите профили и рассеиватели по плану, проверьте подходящий блок питания.'],
  doors:['Hang and adjust the doors','تركيب الأبواب وضبطها','Kapakları takıp ayarlayın','Poser et régler les portes','Навеска и регулировка дверей'],
  leaves:['door leaves','ضلف أبواب','kapak','vantaux','створки'],
  hinges:['hinges','مفصلات','menteşe','charnières','петли'],
  doorHint:['Fit the selected hinges and plates, then adjust reveals and check the swing of each leaf.','ثبّت المفصلات وقواعدها، ثم اضبط الفواصل وجرّب مسار كل ضلفة.','Menteşe ve tabanları takın, derzleri ayarlayın ve her kapağın hareketini kontrol edin.','Poser charnières et embases, régler les jeux et vérifier le débattement de chaque vantail.','Установите петли и планки, отрегулируйте зазоры и проверьте открывание каждой створки.'],
  doorReview:['Confirm compatible hardware and its supplier template for any unassigned or specialist leaf.','طابق عُدّة الضلف الخاصة أو غير المحددة مع قالب المورّد قبل تركيبها.','Atanmamış veya özel kapaklarda uygun donanım ile tedarikçi şablonunu doğrulayın.','Valider quincaillerie et gabarit fournisseur pour les vantaux spéciaux ou non équipés.','Для специальных створок и створок без фурнитуры проверьте совместимость и шаблон поставщика.']
};

/** Counts describe the generated parts and accepted fitting plan of this exact configuration. */
export function wardrobeAssemblyOrder(parts,spec,plan,lang='en'){
  const index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(String(lang).toLowerCase().split('-')[0]));
  const tr=key=>copy[key][index],rows=[];
  if(plan.issues?.length)return [{key:'review',title:tr('review'),body:tr('blocked')}];
  if(!parts.length)return rows;
  const runs=spec.returnWing?['main','return']:['main'];
  function row(order,key,run,counts,...instructions){
    const totals=counts.map(([n,description])=>n+' × '+(copy[description]?tr(description):description));
    rows.push({order,key:key+(run==='return'?'-return':''),title:tr(key)+(run&&runs.length>1?' · '+tr(run):''),
      body:[totals.length&&totals.join(' · ')+'.',...instructions.filter(Boolean).map(tr)].filter(Boolean).join(' ')});
  }
  for(const run of runs){
    const belongs=id=>Boolean(id?.startsWith('wing-'))===(run==='return');
    const group=parts.filter(p=>belongs(p.id)),baySpec=run==='return'?spec.returnWing:spec;
    const rowsFor=ops=>(ops??[]).filter(op=>belongs(op.partId));
    const ops=rowsFor(plan.operations),joints=(plan.joints??[]).filter(j=>j.run===run);
    const fixed=group.filter(p=>p.shelfRole==='fixed'),structural=group.filter(p=>p.shelfRole==='review');
    if(baySpec.atticRoof)row(0,'roof',run,[],'roofHint');
    if(structural.length)row(1,'review',run,[[structural.length,'structural']],'structuralHint');
    const lights=group.flatMap(p=>p.previewLedFixtures??[]);
    if(lights.length){
      const temperatures=new Map();
      for(const f of lights){const k=(f.temperature??3000)+' K';temperatures.set(k,(temperatures.get(k)??0)+1);}
      row(2,'light',run,[...temperatures].map(([k,n])=>[n,k]),'lightHint');
    }
    const bodyCounts=[];
    if(joints.length)bodyCounts.push([joints.length,'joints']);
    if(fixed.length)bodyCounts.push([fixed.length,'fixed']);
    const ownerJoint=joints.some(j=>j.cam.hardware===zikon808.housing);
    const sheets=group.filter(p=>p.backSegment||/^(?:wing-)?back$/.test(p.id)),hasBack=sheets.length>0;
    const thickness=sheets[0]?.thickness;
    const localizedThickness=String(thickness).replace('.',',');
    const groove=hasBack&&spec.backPanel?.type==='melamine-groove-4.5'?spec.backPanel:null;
    row(3,'body',run,bodyCounts,'bodyHint',ownerJoint&&'sleeveHint',fixed.length&&'fixedHint',joints.length?'camHint':'manualBody');
    if(groove){
      const {grooveWidthMm:w,grooveDepthMm:d,rearLandMm:r}=groove;
      const entry=[
        `Before closing the frame, slide the ${thickness} mm back into the grooves. Check groove width ${w} mm, depth into stock ${d} mm and wood behind the groove ${r} mm.`,
        `قبل إغلاق الهيكل أدخل ظهر الميلامين ${thickness} مم في المجاري. تحقّق من عرض المجرى ${w} مم وعمقه داخل اللوح ${d} مم وبعد بدايته عن الحافة الخلفية ${r} مم.`,
        `Gövdeyi kapatmadan önce ${localizedThickness} mm arkalığı kanallara sürün. Kanal genişliği ${w} mm, levhaya giriş derinliği ${d} mm ve arka kenar payı ${r} mm olmalıdır.`,
        `Avant de fermer le caisson, glisser le dos de ${localizedThickness} mm dans les rainures. Vérifier largeur ${w} mm, profondeur dans le panneau ${d} mm et bois derrière la rainure ${r} mm.`,
        `Перед замыканием корпуса введите стенку ${localizedThickness} мм в пазы. Проверьте ширину паза ${w} мм, глубину в плите ${d} мм и отступ от задней кромки ${r} мм.`
      ];
      rows.at(-1).body=entry[index]+' '+rows.at(-1).body;
    }
    row(4,'square',run,[],groove?'grooveSquare':hasBack?'back':'backless');
    if(hasBack&&spec.backPanel?.type==='melamine-rebate-4.5'){
      const {recessMm,overlapMm}=spec.backPanel;
      const rebateText=[
        `Seat the ${thickness} mm melamine back from the rear. Check the ${recessMm} mm recess and ${overlapMm} mm bearing width.`,
        `ركّب ظهر الميلامين ${thickness} مم من الخلف. تحقّق من عمق التفريز ${recessMm} مم وعرض الاستناد ${overlapMm} مم.`,
        `${localizedThickness} mm melamin arkalığı arkadan oturtun. Lamba derinliğini (${recessMm} mm) ve oturma payını (${overlapMm} mm) kontrol edin.`,
        `Insérer le dos mélaminé de ${localizedThickness} mm par l’arrière. Vérifier la profondeur de ${recessMm} mm et l’appui de ${overlapMm} mm.`,
        `Установите меламиновую стенку ${localizedThickness} мм сзади. Проверьте глубину четверти ${recessMm} мм и ширину опоры ${overlapMm} мм.`
      ];
      rows.at(-1).body+=' '+rebateText[index];
      if(sheets.length>1){
        const seam=['Align sheet joints on their marked uprights','حاذِ وصلات الألواح مع القوائم المحددة','Ekleri işaretli dikmelere hizalayın','Centrer les joints sur les montants repérés','Совместите стыки листов с указанными стойками'][index];
        rows.at(-1).body+=' '+seam+' · '+sheets.map(p=>p.id+' ('+p.width.toFixed(1)+' × '+p.height.toFixed(1)+' mm)').join(' / ')+'.';
        const count=plan.rearSeamMounts?.filter(m=>m.run===run).length;
        if(count){
          const fix=[
            'Drive the marked screws from the rear into the uprights, with each wide head bearing on both sheets.',
            'ركّب البراغي المعلَّمة من الخلف في القوائم، بحيث يضغط الرأس العريض على طرفَي لوحَي الظهر.',
            'İşaretli vidaları arkadan dikmelere takın. Geniş baş her iki levhaya da basmalıdır.',
            'Visser par l’arrière dans les montants aux repères. Chaque tête large doit porter sur les deux panneaux.',
            'Заверните шурупы сзади в стойки по разметке. Широкая головка должна прижимать оба листа.'
          ][index];
          rows.at(-1).body+=' '+fix+' ('+count+' × Mesan 110-42-25).';
        }
      }
    }
    const rails=group.filter(p=>/^(?:wing-)?bay-\d+-(?:upper-)?rail$/.test(p.id));
    if(rails.length){
      const sockets=new Map();
      for(const p of rails){
        const code=p.railSocket===hafeleRailSocket.id?hafeleRailSocket.socket:ovalRail.socket;
        sockets.set(code,(sockets.get(code)??0)+2*p.quantity);
      }
      row(6,'rail',run,[[rails.reduce((sum,p)=>sum+p.quantity,0),'rails'],...[...sockets].map(([k,n])=>[n,k])],'railHint');
    }
    const lifts=group.filter(p=>p.id.endsWith('-starax-lift')).length;
    if(lifts)row(7,'lift',run,[[lifts,'S-6014-G']],'liftHint');
    if((baySpec.bays??[]).filter(b=>b.rail&&b.railAccessory==='starax-6014-g').length>lifts)row(1,'liftReview',run,[],'liftBlocked');
    const boxes=group.filter(p=>/-drawer-\d+-bottom$/.test(p.id));
    if(boxes.length){
      const runners=new Map(),mounted=rowsFor(plan.runnerMounts);
      for(const m of mounted)runners.set(m.hardware??m.sku,(runners.get(m.hardware??m.sku)??0)+1);
      const blum=boxes.filter(p=>{
        const bay=Number(p.id.match(/bay-(\d+)-/)[1])-1;
        return baySpec.bays[bay]?.hardware?.runner==='blum-230m4500';
      }).length;
      if(blum)runners.set('230M4500',blum);
      row(8,'drawers',run,[[boxes.length,'boxes'],...[...runners].map(([k,n])=>[n,k])],
        runners.size&&'runnerHint',mounted.length+blum<boxes.length&&'runnerReview');
    }
    const movable=group.filter(p=>p.shelfRole==='movable');
    if(movable.length){
      const pins=[...ops,...rowsFor(plan.manualFasteners)].filter(p=>p.role==='shelf-pin');
      const codes=new Map();
      for(const p of pins)codes.set(p.hardware,(codes.get(p.hardware)??0)+1);
      const equipped=new Set(pins.map(p=>p.shelfPartId));
      row(9,'movable',run,[[movable.length,'shelves'],...[...codes].map(([k,n])=>[n,k])],
        pins.length&&'shelfHint',movable.some(p=>!equipped.has(p.id))&&'shelfReview');
    }
    const doors=group.filter(p=>/-door-\d+$/.test(p.id));
    if(doors.length){
      const hinges=[...ops.filter(p=>p.role==='hinge-cup'),...rowsFor(plan.frameMounts)];
      const equipped=new Set(hinges.map(p=>p.partId));
      const counts=[[doors.length,'leaves']];
      if(hinges.length)counts.push([hinges.length,'hinges']);
      row(10,'doors',run,counts,hinges.length&&'doorHint',doors.some(p=>!equipped.has(p.id))&&'doorReview');
    }
  }
  if(spec.returnWing)row(5,'corner',null,[],'cornerHint');
  return rows.sort((a,b)=>a.order-b.order).map(({order,...step})=>step);
}

export function assemblyOrderText(steps){
  return steps.map(({title,body},i)=>(i+1)+'. '+title+'\r\n'+body).join('\r\n\r\n')+'\r\n';
}
