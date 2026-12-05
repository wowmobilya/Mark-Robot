const locales=['ar','en','tr','fr','ru'];
const labels={
  guide:['دليل تصنيع الطقم','Set production guide','Takım üretim kılavuzu','Gamme de fabrication du salon','Маршрут изготовления комплекта'],
  selected:['القطع في المشروع','Project components','Projedeki parçalar','Pièces du projet','Детали проекта'],
  operation:['عملية ورشة','Workshop operation','Atölye işlemi','Opération en atelier','Операция в мастерской'],
  glue:['كتلة اللاصق المحسوبة','Calculated adhesive mass','Hesaplanan yapıştırıcı kütlesi','Masse de colle calculée','Расчётная масса клея'],
  noGlue:['تُستكمل مواصفة اللاصق عند تحديد الوصلة.','Specify the adhesive when detailing the joint.','Bağlantı belirlenirken yapıştırıcıyı tanımlayın.','Précisez la colle lors de la définition de l’assemblage.','Укажите клей при проектировании соединения.'],
  source:['مرجع فني','Technical reference','Teknik kaynak','Référence technique','Технический источник']
};
const langIndex=lang=>Math.max(0,locales.indexOf(lang));
export const guideLabel=(key,lang)=>labels[key][langIndex(lang)];
const rows=[
 ['design',
 ['اعتماد التصميم والقياسات','Design and dimensions','Tasarım ve ölçüler','Conception et cotes','Проект и размеры'],
 ['راجع أبعاد كل وحدة وعدد المقاعد واتجاهها، ثم ثبّت اتجاه التركيب وقياسات العينة.','Confirm unit sizes, seat counts, orientation and reference dimensions on the sample.','Her modülün ölçüsünü, oturum sayısını, yönünü ve numune ölçülerini doğrulayın.','Validez les cotes, le nombre de places et le sens de chaque module sur le prototype.','Сверьте размеры, число мест и ориентацию каждого модуля по образцу.']],
 ['cut',
 ['فرز الخشب وقص القطع','Stock selection and cutting','Malzeme ayırma ve kesim','Débit du bois','Подбор материала и раскрой'],
 ['طابق نوع الخشب والسماكة واتجاه الألياف مع قائمة القص. رقّم القطع وافحص أول محيط مقصوص بالقالب.','Match stock species, thickness and grain to the cut list. Label pieces and check the first cut against the template.','Ağaç türünü, kalınlığı ve lif yönünü kesim listesiyle eşleştirin. Parçaları işaretleyip ilk kesimi şablonla ölçün.','Vérifiez essence, épaisseur et fil selon la fiche de débit. Repérez les pièces et contrôlez la première coupe au gabarit.','Сверьте породу, толщину и направление волокон с картой раскроя. Маркируйте детали и проверьте первый контур по шаблону.']],
 ['drill',
 ['تشغيل الثقوب والوصلات','Drilling and joint machining','Delme ve bağlantı işleme','Perçage et usinage des assemblages','Сверление и обработка соединений'],
 ['انقل مراكز الثقوب من مرجع القطعة. افحص القطر والتعشيقات على عينة وثبّت اتجاه القطعتين قبل سلسلة القص.','Reference bore centres to the part datum. Check diameter, notches and mating orientation on a sample pair.','Delik merkezlerini parça referansından alın. Çapı, çentikleri ve eşleşme yönünü numune çiftinde deneyin.','Reportez les centres depuis la référence de la pièce. Vérifiez diamètres, encoches et orientation sur une paire témoin.','Размечайте центры от базы детали. Проверьте диаметр, вырезы и ориентацию на пробной паре.']],
 ['frame',
 ['التجميع التجريبي ولصق الهيكل','Dry-fit and bond the frame','Kuru montaj ve iskelet yapıştırma','Montage à blanc et collage','Пробная сборка и склейка каркаса'],
 ['جمّع الشاسيه جافًا وافحص الأقطار والتلامس. حدّد اللاصق المناسب للسطحين وطبّق كمية الفرد ومدة الكبس الواردتين في نشرته.','Dry-fit the frame and check diagonals and joint contact. Select an adhesive compatible with both surfaces and follow its spread and clamping instructions.','İskeleti kuru kurup köşegenleri ve temas yüzeylerini kontrol edin. İki yüzeye uygun yapıştırıcının sarfiyat ve pres talimatlarını uygulayın.','Montez à blanc et contrôlez diagonales et contact des joints. Suivez le grammage et le serrage prescrits pour la colle adaptée aux deux surfaces.','Соберите раму насухо, проверьте диагонали и прилегание. Подберите клей для обеих поверхностей и соблюдайте указания по расходу и зажиму.']],
 ['support',
 ['قاعدة الجلوس والتعليق','Seat deck and suspension','Oturum altı ve süspansiyon','Support et suspension de l’assise','Основание и подвеска сиденья'],
 ['اتبع نظام الوحدة المختار. افحص تثبيت اللوح أو تباعد الأحزمة وشدها حسب مواصفة المورّد. عند تصميم نسخة بزنبركات، حدّد المشابك والاتجاه والمسافات قبل التنفيذ.','Fit the selected deck or check webbing spacing and tension against the supplier specification. A spring variant needs its own clip positions, orientation and spacing.','Seçili tablayı takın veya kolon aralığı ve gerginliğini tedarikçi verisiyle doğrulayın. Yaylı sürüm için klips yerlerini, yönü ve aralıkları ayrıca belirleyin.','Posez le panneau choisi ou vérifiez entraxe et tension des sangles selon le fournisseur. Une variante à ressorts exige son propre plan de clips, de sens et d’entraxe.','Установите настил либо проверьте шаг и натяжение лент по инструкции поставщика. Для пружинного варианта отдельно определите места скоб, направление и шаг.']],
 ['foam',
 ['قص الإسفنج وتركيب الطبقات','Foam cutting and layering','Sünger kesimi ve katmanlama','Découpe et superposition des mousses','Раскрой и укладка пены'],
 ['افصل إسفنج المقعد عن الظهر والذراع. سجّل السماكة والكثافة والصلابة لكل طبقة بالترتيب، ثم اختبر الراحة والرجوع على العينة.','Separate seat, back and arm foam. Record thickness, density and firmness for each layer in order; test feel and recovery on the sample.','Oturum, sırt ve kol süngerlerini ayırın. Katmanların kalınlığını, yoğunluğunu ve sertliğini sırayla kaydedip numunede deneyin.','Distinguez mousses d’assise, dossier et accoudoir. Consignez épaisseur, densité et fermeté de chaque couche puis testez le confort et la reprise.','Разделите пену сиденья, спинки и подлокотников. Запишите толщину, плотность и жёсткость слоёв по порядку; проверьте посадку и восстановление образца.']],
 ['padding',
 ['التبطين وعزل الحواف','Padding and edge protection','Vatka ve kenar koruma','Ouate et protection des arêtes','Обёртка и защита кромок'],
 ['غطّ نقاط الاحتكاك والحواف المناسبة باللباد أو الحشوة المحددة. راجع الانتقالات باللمس قبل شد القماش.','Cover specified edges and rubbing points with felt or batting. Check transitions by hand before fitting the cover.','Belirlenen kenar ve sürtünme noktalarına keçe veya elyaf koyun. Kılıftan önce geçişleri elle kontrol edin.','Protégez les arêtes et frottements prévus avec feutre ou ouate. Contrôlez les raccords au toucher avant la pose de la housse.','Защитите предусмотренные кромки и места трения войлоком или ватином. Проверьте переходы рукой перед обтяжкой.']],
 ['cover',
 ['الباترون والقص والخياطة','Patterns, fabric cutting and sewing','Kalıp, kumaş kesimi ve dikiş','Patrons, coupe et couture','Лекала, раскрой ткани и шитьё'],
 ['خذ الباترون من العينة المبطّنة. طابق اتجاه الوبرة وتكرار النقشة، وحدّد سماح الخياطة بعد تجربة درزة من القماش الفعلي.','Pattern from the padded sample. Match nap and repeats, and confirm seam allowance on a test seam in the actual fabric.','Kalıbı dolgulu numuneden alın. Hav yönü ve desen tekrarını eşleyin; dikiş payını gerçek kumaşta deneyin.','Levez le patron sur la pièce garnie. Alignez poil et raccords puis validez la marge sur une couture d’essai du tissu choisi.','Снимите лекало с обёрнутого образца. Совместите ворс и раппорт, припуск проверьте на пробном шве той же ткани.']],
 ['finish',
 ['الكسوة والتشطيب والتجميع النهائي','Upholstery and final assembly','Döşeme ve son montaj','Habillage et assemblage final','Обивка и окончательная сборка'],
 ['وسّط الدرزات وشدّ الكسوة بالتدرّج. ركّب الوسائد والأرجل والوصلات بين الوحدات حسب المخطط ثم سوِّ القواعد.','Centre the seams and tension the cover progressively. Fit cushions, feet and specified module connectors, then level the units.','Dikişleri ortalayıp kumaşı kademeli gerin. Minderleri, ayakları ve belirtilen modül bağlantılarını takıp terazileyin.','Centrez les coutures et tendez la housse progressivement. Posez coussins, pieds et raccords prévus puis mettez les modules de niveau.','Центрируйте швы и постепенно натягивайте чехол. Установите подушки, опоры и предусмотренные соединители, затем выровняйте модули.']],
 ['inspect',
 ['فحص العينة وتسليم الطقم','Sample inspection and release','Numune kontrolü ve teslim','Contrôle du prototype et réception','Контроль образца и приёмка'],
 ['افحص الأبعاد والتمايل والأصوات واستواء الدرزات وثبات الوحدات. سجّل نتائج الاختبار الفيزيائي ومتطلبات سوق الاستخدام قبل اعتماد الدفعة.','Inspect dimensions, rocking, noise, seam alignment and module stability. Record physical test results and intended-market requirements before releasing the batch.','Ölçüleri, sallanmayı, sesi, dikişleri ve modül dengesini kontrol edin. Parti onayından önce fiziksel testleri ve hedef pazar koşullarını kaydedin.','Contrôlez cotes, basculement, bruits, coutures et stabilité. Consignez essais physiques et exigences du marché visé avant validation du lot.','Проверьте размеры, качание, шум, швы и устойчивость модулей. До приёмки партии зафиксируйте результаты физических испытаний и требования рынка.']]
];
const sources={frame:['Titebond','https://www.titebond.com/print/product/d4d28015-603f-4dfc-a7d9-f684acc71207'],foam:['Polyurethane Foam Association','https://pfa.org/foam-performance/'],cover:['Coats','https://www.coats.com/pl/industries/household-and-recreation/applications/furniture-upholstery']};
export function sofaPartStage(p){
  if(p.finish==='webbing'||p.webbing||/(?:^|-)(?:seatDeck|elasticWebbing)(?:-|$)/.test(p.id))return 'support';
  if(p.finish==='foam')return 'foam';
  if(p.fabrication===false)return 'finish';
  if(['oak','walnut','plywood','turkish-walnut','american-walnut'].includes(p.finish))return 'frame';
  return null;
}
export function sofaProductionGuide(parts,lang='ar',joints=[]){
  const i=langIndex(lang),stages=new Map(parts.map(p=>[p,sofaPartStage(p)]));
  const grouped=id=>parts.filter(p=>stages.get(p)===id);
  const jointIds=new Set(joints.filter(j=>j.type!=='adhesive').flatMap(j=>j.ends.map(e=>e.partId)));
  const drilling=parts.filter(p=>p.holes?.length||jointIds.has(p.id)||p.sofaCatalog?.settings?.profile==='notch');
  return rows.map(([id,title,copy])=>({
    id,title:title[i],description:copy[i],source:sources[id],
    parts:id==='design'||id==='inspect'?parts:id==='cut'?parts.filter(p=>stages.get(p)==='frame'||stages.get(p)==='support'&&p.finish==='plywood'):
      id==='drill'?drilling:grouped(id),
    ...(id==='frame'?{glueGrams:joints.filter(j=>j.adhesive).reduce((g,{adhesive:a})=>g+a.areaCm2*a.spreadGm2*a.sides/10000,0)}:{})
  }));
}
export function renderSofaProductionGuide(host,parts,lang,core,joints=[]){
  const list=document.createElement('ol'),formatter=new Intl.NumberFormat(locales.includes(lang)?lang:'ar',{maximumFractionDigits:2});
  for(const stage of sofaProductionGuide(parts,lang,joints)){
    const item=document.createElement('li'),details=document.createElement('details'),caption=document.createElement('summary');
    const text=document.createElement('p');caption.textContent=stage.title;text.textContent=stage.description;
    details.append(caption,text);
    if(stage.parts.length&&stage.id!=='design'&&stage.id!=='inspect'){
      const sub=document.createElement('details'),head=document.createElement('summary'),pieces=document.createElement('ul');
      head.textContent=guideLabel('selected',lang)+' ('+formatter.format(stage.parts.length)+')';
      for(const p of stage.parts){
        const row=document.createElement('li'),s=core.size(p),dim=document.createElement('bdi');
        dim.textContent=[s.width,s.height,p.thickness].filter(Number.isFinite).map(v=>formatter.format(v)).join(' × ')+' mm';
        row.append(p.name+' · ',dim,' · ×'+formatter.format(p.quantity)+(p.material?' · '+p.material:''));pieces.append(row);
      }
      sub.append(head,pieces);details.append(sub);
    }else if(!stage.parts.length){
      const tag=document.createElement('small');tag.textContent=guideLabel('operation',lang);details.append(tag);
    }
    if(stage.id==='frame'){
      const glue=document.createElement('p');glue.textContent=stage.glueGrams?guideLabel('glue',lang)+' · '+formatter.format(stage.glueGrams)+' g':guideLabel('noGlue',lang);details.append(glue);
    }
    if(stage.source){
      const link=document.createElement('a');link.href=stage.source[1];link.textContent=guideLabel('source',lang)+' · '+stage.source[0];link.target='_blank';link.rel='noopener noreferrer';details.append(link);
    }
    item.append(details);list.append(item);
  }
  host.replaceChildren(list);
}
