/* Device-only reference. The last column, when present, contains common
   search variants, never company records or user-entered translations. */
(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const names=['العربية','English','Türkçe','Français','Русский'];
  const labels={
    find:['البحث في المصطلحات','Find a term','Terim ara','Chercher un terme','Найти термин'],
    example:['مثلاً فاتورة أو طاولة','Invoice or table','Fatura veya masa','Facture ou table','Счёт или стол'],
    target:['ترجمة إلى','Translate into','Hedef dil','Traduire en','Перевести на'],
    empty:['لا توجد مصطلحات مطابقة','No matching terms','Eşleşen terim yok','Aucun terme trouvé','Совпадений нет']
  };
  const terms=[
    ['فاتورة','Invoice','Fatura','Facture','Счёт на оплату','فواتير'],
    ['فاتورة أولية','Pro forma invoice','Proforma fatura','Facture pro forma','Счёт-проформа','بروفورما بروفورمة proforma'],
    ['عرض سعر','Quotation','Fiyat teklifi','Devis','Коммерческое предложение','عروض أسعار quote'],
    ['طلب بيع','Sales order','Satış siparişi','Commande client','Заказ клиента','طلبية'],
    ['أمر شراء','Purchase order','Satın alma siparişi','Bon de commande','Заказ поставщику'],
    ['صالة العرض','Showroom','Teşhir salonu','Salle d’exposition','Выставочный зал','معرض mağaza'],
    ['بطاقة السعر','Price tag','Fiyat etiketi','Étiquette de prix','Ценник','إتيكيت العرض'],
    ['عميل','Customer','Müşteri','Client','Клиент','زبون عملاء زبائن client'],
    ['مورّد','Supplier','Tedarikçi','Fournisseur','Поставщик','موردون موردين'],
    ['سعر المفرّق','Retail price','Perakende fiyatı','Prix de détail','Розничная цена','سعر التجزئة'],
    ['سعر الجملة','Wholesale price','Toptan fiyat','Prix de gros','Оптовая цена'],
    ['سعر الوحدة','Unit price','Birim fiyat','Prix unitaire','Цена за единицу'],
    ['خصم','Discount','İndirim','Remise','Скидка','حسم تخفيض iskonto'],
    ['الكمية','Quantity','Miktar','Quantité','Количество','adet'],
    ['رمز شريطي','Barcode','Barkod','Code-barres','Штрихкод','باركود'],
    ['موعد التسليم','Delivery date','Teslim tarihi','Date de livraison','Дата доставки'],
    ['إشعار تسليم','Delivery note','Sevk irsaliyesi','Bon de livraison','Товарная накладная'],
    ['كشف حساب','Account statement','Hesap ekstresi','Relevé de compte','Выписка по счёту'],
    ['الرصيد','Balance','Bakiye','Solde','Остаток по счёту'],
    ['دفعة مقدّمة','Advance payment','Ön ödeme','Acompte','Аванс','عربون down payment peşinat'],
    ['المبلغ المتبقي','Outstanding balance','Kalan bakiye','Solde restant dû','Остаток задолженности'],
    ['تاريخ الاستحقاق','Due date','Vade tarihi','Date d’échéance','Срок оплаты'],
    ['إيصال قبض','Payment receipt','Tahsilat makbuzu','Reçu de paiement','Квитанция об оплате','سند قبض وصل'],
    ['تحويل مصرفي','Bank transfer','Banka transferi','Virement bancaire','Банковский перевод','حوالة بنكية havale'],
    ['صندوق النقد','Cashbox','Kasa','Caisse','Касса','الصناديق cash box'],
    ['سعر الصرف','Exchange rate','Döviz kuru','Taux de change','Валютный курс','عملة'],
    ['ضريبة القيمة المضافة','Value added tax','Katma değer vergisi','Taxe sur la valeur ajoutée','Налог на добавленную стоимость','VAT KDV TVA НДС'],
    ['المجموع الفرعي','Subtotal','Ara toplam','Sous-total','Промежуточный итог'],
    ['الإجمالي','Grand total','Genel toplam','Total général','Итого','المجموع الكلي'],
    ['مدين','Debit','Borç','Débit','Дебет'],
    ['دائن','Credit','Alacak','Crédit','Кредит'],
    ['الذمم المدينة','Accounts receivable','Ticari alacaklar','Créances clients','Дебиторская задолженность'],
    ['الذمم الدائنة','Accounts payable','Ticari borçlar','Dettes fournisseurs','Кредиторская задолженность'],
    ['المصروفات','Expenses','Giderler','Charges','Расходы','مصاريف'],
    ['صافي الربح','Net profit','Net kâr','Bénéfice net','Чистая прибыль'],
    ['هامش الربح','Profit margin','Kâr marjı','Marge bénéficiaire','Маржа прибыли'],
    ['المخزون','Inventory','Stok','Stock','Товарные запасы','جرد stock'],
    ['المستودع','Warehouse','Depo','Entrepôt','Склад','مخزن'],
    ['تكلفة الإنتاج','Production cost','Üretim maliyeti','Coût de production','Себестоимость производства','كلفة التصنيع'],
    ['أمر تصنيع','Production order','Üretim emri','Ordre de fabrication','Производственный заказ'],
    ['المواد الأولية','Raw materials','Hammaddeler','Matières premières','Сырьё','خامات مواد خام'],
    ['قائمة القطع','Cutting list','Kesim listesi','Fiche de débit','Карта раскроя','cut list قائمة القص'],
    ['أثاث','Furniture','Mobilya','Mobilier','Мебель','مفروشات meubles'],
    ['طاولة طعام','Dining table','Yemek masası','Table à manger','Обеденный стол','طاولة سفرة'],
    ['طاولة قهوة','Coffee table','Orta sehpa','Table basse','Журнальный столик','طاولة وسط'],
    ['طاولة جانبية','Side table','Yan sehpa','Table d’appoint','Приставной столик'],
    ['طاولة تلفاز','TV stand','TV ünitesi','Meuble TV','Тумба под телевизор','تلفزيون تلفاز televizyon'],
    ['طاولة كونسول','Console table','Konsol','Table console','Консольный стол'],
    ['خزانة ملابس','Wardrobe','Gardırop','Armoire','Шкаф для одежды','دولاب elbise dolabı'],
    ['أريكة','Sofa','Kanepe','Canapé','Диван','كنبة صوفا koltuk'],
    ['درج','Drawer','Çekmece','Tiroir','Выдвижной ящик'],
    ['مفصّلة','Hinge','Menteşe','Charnière','Петля','مفصلات'],
    ['سكّة درج','Drawer slide','Çekmece rayı','Coulisse de tiroir','Направляющая для ящика','سكة جرار'],
    ['لوح خشب حبيبي','Particleboard','Sunta','Panneau de particules','Древесно-стружечная плита','chipboard ДСП'],
    ['لوح ألياف متوسط الكثافة','Medium-density fibreboard','Orta yoğunluklu lif levha','Panneau de fibres à densité moyenne','Древесноволокнистая плита средней плотности','MDF МДФ'],
    ['شريط الحواف','Edge banding','Kenar bandı','Bande de chant','Кромочная лента','تلبيس الحواف'],
    ['قشرة خشب','Wood veneer','Ahşap kaplama','Placage de bois','Древесный шпон']
  ];
  function normalize(value){
    return value.toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'')
      .replace(/ı/g,'i').replace(/œ/g,'oe').replace(/ٱ/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
      .replace(/[\s\p{P}]+/gu,' ').trim();
  }
  const index=terms.map(row=>row.map(normalize));

  function mount(parent,lang){
    const source=Math.max(0,languages.indexOf(lang));
    const fallback=source===1?0:1;
    const text=key=>labels[key][source];
    const create=(tag,value)=>{
      const el=parent.ownerDocument.createElement(tag);
      if(value!==undefined)el.textContent=value;
      return el;
    };
    const row=create('div'),field=create('label'),language=create('label');
    row.className='wll-row';
    const search=create('input'),select=create('select'),list=create('ul'),empty=create('p',text('empty'));
    search.type='search';search.dir='auto';search.placeholder=text('example');
    search.autocomplete='off';search.spellcheck=false;search.maxLength=100;
    search.style.minHeight=select.style.minHeight='44px';
    languages.forEach((code,i)=>{
      const option=create('option',names[i]);
      option.value=code;option.lang=code;option.dir='auto';select.append(option);
    });
    field.append(create('span',text('find')),search);
    language.append(create('span',text('target')),select);
    row.append(field,language);
    empty.setAttribute('role','status');
    parent.append(row,list,empty);

    function draw(){
      const target=languages.indexOf(select.value);
      const from=target===source?fallback:source;
      const query=normalize(search.value);
      const matches=[];
      terms.forEach((entry,i)=>{
        const words=index[i];
        if(query&&!words.some(word=>word.includes(query)))return;
        const item=create('li');
        for(const col of [from,target]){
          const cell=create('bdi',entry[col]);
          cell.lang=languages[col];item.append(cell);
        }
        matches.push(item);
      });
      list.replaceChildren(...matches);
      list.hidden=!matches.length;
      empty.hidden=!!matches.length;
      list.scrollTop=0;
    }
    function reset(){
      search.value='';
      select.value=languages[fallback];
      draw();
    }
    search.addEventListener('input',draw);
    select.addEventListener('change',draw);
    reset();
    return reset;
  }
  root.WFLocalGlossary=Object.freeze({mount});
})(window);
