/* Local record search. Only user-pinned filters and queries are stored, per account and workspace. */
(function(root){
 'use strict';
 const accounting=root.WFBusinessApp==='accounting';
 const string=value=>typeof value==='string'||typeof value==='number'?String(value):'';
 function normalizeSearch(value){
  const normalized=string(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ı/g,'i').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ـ/g,'')
   .replace(/[٠-٩]/g,value=>String(value.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,value=>String(value.charCodeAt(0)-0x6f0))
   .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
  return accounting?normalized.replace(/[یې]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه'):normalized;
 }
 const kinds=['companies','products','invoices'];
 const searchFields=['any','name','reference','contact','location'];
 const archiveStates=['any','active','archived'];
 const compact=value=>value.replace(/ /g,'');
 const normalizedValues=values=>[...new Set(values.map(normalizeSearch).filter(Boolean))].map(text=>({text,compact:compact(text)}));
 // Only the phone field can supply dialling aliases. Never strip zeroes from document numbers.
 function phoneAliases(phone){
  const digits=compact(normalizeSearch(phone));
  if(!/^\d{7,16}$/.test(digits))return [];
  const canonical=digits.replace(/^00/,'');
  const aliases=[canonical];
  if(string(phone).trim().startsWith('+'))aliases.push('00'+canonical);
  if(/^90\d{10}$/.test(canonical))aliases.push('0'+canonical.slice(2));
  if(/^0[2-5]\d{9}$/.test(digits))aliases.push('90'+digits.slice(1),'0090'+digits.slice(1));
  return aliases;
 }
 function buildSearchIndex(state){
  const index=[];
  const companies=new Map((Array.isArray(state?.companies)?state.companies:[]).filter(c=>c?.id!=null).map(c=>[String(c.id),c]));
  for(const kind of kinds)for(const row of Array.isArray(state?.[kind])?state[kind]:[]){
   if(!row||row.id==null)continue;
   const title=string(kind==='invoices'?row.invNo||row.name:row.name||row.buyerName);
   const details=kind==='companies'?[row.buyerName,row.phone,row.email,row.city,row.country]:kind==='products'?[row.barcode,row.hsCode,row.color]:[row.companyName,row.buyerName,row.regDate||row.date];
   const category=kind==='products'?'':root.wfCategoryLabel?.(kind==='invoices'?root.wfInvoiceCategory?.(row,companies):root.wfCompanyCategory?.(row));
   if(category)details.splice(1,0,category);
   const name=normalizedValues(kind==='invoices'?[row.companyName,row.buyerName,row.name]:[title,row.buyerName]);
   const reference=normalizedValues([accounting?null:row.id,kind==='invoices'?row.invNo:row.barcode,row.hsCode]);
   const contact=normalizedValues(kind==='companies'?[row.phone,row.email,...(accounting?phoneAliases(row.phone):[])]:[]);
   const location=normalizedValues(kind==='companies'?[row.city,row.country]:[]);
   const any=[...name,...reference,...contact,...location,...normalizedValues([category,row.type,kind==='invoices'?row.regDate||row.date:row.color])];
   if(accounting){
    // Rank public names and document numbers above metadata and incidental internal ID hits.
    for(const value of any)value.priority=1;
    for(const group of [name,reference,contact])for(const value of group)value.priority=0;
    for(const id of normalizedValues([row.id])){
     id.priority=2;reference.push(id);any.push(id);
    }
   }
   const referenceValue=string(kind==='products'?row.barcode:kind==='invoices'?row.invNo:'').trim();
   index.push(Object.freeze({kind,id:row.id,title,details:details.map(string).filter(Boolean),archived:kind==='invoices'&&!!row.archived,
    fields:{any,name,reference,contact,location},nameWords:[...new Set(name.flatMap(value=>value.text.split(' ')))],referenceValue}));
  }
  return Object.freeze(index);
 }
 function oneEdit(query,word){
  if(Math.abs(query.length-word.length)>1||query===word)return false;
  if(query.length<word.length)return oneEdit(word,query);
  let mismatch=0;while(query[mismatch]===word[mismatch])mismatch++;
  if(query.length!==word.length)return query.slice(mismatch+1)===word.slice(mismatch);
  return query.slice(mismatch+1)===word.slice(mismatch+1)||
   (query[mismatch]===word[mismatch+1]&&query[mismatch+1]===word[mismatch]&&query.slice(mismatch+2)===word.slice(mismatch+2));
 }
 const includesToken=(fields,token)=>fields.some(value=>value.text.includes(token)||value.compact.includes(token));
 function rankMatch(fields,normalized,unbroken,tokens){
  if(!tokens.length)return 0;
  if(fields.some(value=>value.text===normalized||value.compact===unbroken))return 0;
  if(fields.some(value=>value.text.startsWith(normalized)))return 1;
  if(fields.some(value=>value.text.includes(normalized)||value.compact.includes(unbroken)))return 2;
  return tokens.length>1&&tokens.every(token=>includesToken(fields,token))?3:-1;
 }
 function accountingRank(fields,unbroken,tokens){
  if(!tokens.length)return 0;
  let best=Infinity;
  for(const value of fields){
   const offset=value.priority===2?8:value.priority;
   if(value.compact===unbroken){
    if(!offset)return 0;
    best=Math.min(best,offset);
   }else if(value.compact.startsWith(unbroken))best=Math.min(best,offset+2);
   else if(value.text.includes(' '+tokens[0])&&tokens.length===1)best=Math.min(best,offset+4);
   else if(value.compact.includes(unbroken))best=Math.min(best,offset+6);
  }
  if(tokens.length>1&&best>=6&&tokens.every(token=>fields.some(value=>value.priority!==2&&
   (value.text.startsWith(token)||value.text.includes(' '+token)))))return 4;
  if(best!==Infinity)return best;
  return tokens.length>1&&tokens.every(token=>includesToken(fields,token))?7:-1;
 }
 function typoMatch(entry,tokens,field){
  let corrected=false;
  for(const token of tokens){
   if(includesToken(entry.fields[field],token))continue;
   if(corrected||!/^\p{L}{4,32}$/u.test(token)||!entry.nameWords.some(word=>oneEdit(token,word)))return false;
   corrected=true;
  }
  return corrected;
 }
 function searchEntries(index,query,{kind='all',offset=0,size=30,field='any',archive='any'}={}){
  field=searchFields.includes(field)?field:'any';archive=archiveStates.includes(archive)?archive:'any';
  const normalized=normalizeSearch(string(query).slice(0,160)),unbroken=compact(normalized);
  // A formatted phone or numeric reference is one ordered digit run, even in a mixed query.
  const tokens=(accounting?normalized.replace(/(\d) (?=\d)/g,'$1'):normalized).split(' ').filter(Boolean);
  const start=Math.max(0,Math.trunc(Number(offset)||0)),pageSize=Math.max(1,Math.min(50,Math.trunc(Number(size)||30)));
  const counts={all:0,companies:0,products:0,invoices:0},ranked=Array.from({length:accounting?16:5},()=>[]);
  const matchesArchive=entry=>archive==='any'||entry.kind!=='invoices'||entry.archived===(archive==='archived');
  for(const entry of index){
   if(!matchesArchive(entry))continue;
   const fields=entry.fields[field];
   const rank=accounting?accountingRank(fields,unbroken,tokens):rankMatch(fields,normalized,unbroken,tokens);
   if(rank<0)continue;
   counts.all++;counts[entry.kind]++;
   if(tokens.length&&(kind==='all'||entry.kind===kind))ranked[rank].push(entry);
  }
  let approximate=false;
  // A fuzzy result must correct one eligible word. Numeric references
  // and short names can never qualify, even in a very large register.
  if(normalized&&!counts[kind]&&(field==='any'||field==='name')&&tokens.length<=5&&tokens.some(token=>/^\p{L}{4,32}$/u.test(token))){
   for(const entry of index){
    if((kind!=='all'&&entry.kind!==kind)||!matchesArchive(entry)||!typoMatch(entry,tokens,field))continue;
    ranked[ranked.length-1].push(entry);counts.all++;counts[entry.kind]++;approximate=true;
   }
  }
  const rows=[];
  let skip=start;
  for(const bucket of ranked){
   if(skip>=bucket.length){skip-=bucket.length;continue;}
   rows.push(...bucket.slice(skip,skip+pageSize-rows.length));skip=0;
   if(rows.length===pageSize)break;
  }
  return {rows,total:counts[kind]||0,counts,query:normalized,offset:start,size:pageSize,approximate};
 }
 const helpers=Object.freeze({normalizeSearch,buildSearchIndex,searchEntries});
 if(typeof module==='object'&&module.exports){module.exports=helpers;return;}
 const ops=root.WFOperations;if(!ops||root.WFGlobalSearch)return;
 const locales=['ar','en','tr','fr','ru'];
 const copy={
  pages:['الصفحات والأدوات','Pages and tools','Sayfalar ve araçlar','Pages et outils','Страницы и инструменты'],
  close:['إغلاق البحث','Close search','Aramayı kapat','Fermer la recherche','Закрыть поиск'],
  unified:['عميل، منتج، فاتورة أو أداة','Client, product, invoice or tool','Müşteri, ürün, fatura veya araç','Client, produit, facture ou outil','Клиент, товар, счёт или инструмент'],
  unifiedHint:['ابحث بالاسم أو الرقم أو الباركود أو اسم أداة.','Search by name, number, barcode or tool.','Ad, numara, barkod veya araç ile arayın.','Recherchez par nom, numéro, code-barres ou outil.','Поиск по имени, номеру, штрихкоду или инструменту.'],
  title:['البحث الشامل','Global search','Genel arama','Recherche globale','Общий поиск'],
  subtitle:['ابحث في العملاء والمنتجات والفواتير المحفوظة','Search saved clients, products and invoices','Kayıtlı müşteri, ürün ve faturaları arayın','Rechercher les clients, produits et factures enregistrés','Поиск сохранённых клиентов, товаров и счетов'],
  search:['بحث','Search','Ara','Rechercher','Поиск'],
  placeholder:['الاسم أو رقم الفاتورة أو الباركود أو الهاتف','Name, invoice number, barcode or phone','Ad, fatura numarası, barkod veya telefon','Nom, numéro de facture, code-barres ou téléphone','Имя, номер счёта, штрихкод или телефон'],
  all:['الكل','All','Tümü','Tout','Все'],companies:['العملاء','Clients','Müşteriler','Clients','Клиенты'],products:['المنتجات','Products','Ürünler','Produits','Товары'],invoices:['الفواتير','Invoices','Faturalar','Factures','Счета'],
  prompt:['اكتب كلمة أو رقمًا للبحث في السجلات المحفوظة.','Type a name or number to search your saved records.','Kayıtlı verilerde aramak için bir ad veya numara yazın.','Saisissez un nom ou un numéro pour chercher dans les données enregistrées.','Введите имя или номер для поиска в сохранённых записях.'],
  empty:['لا توجد نتائج مطابقة.','No matching records.','Eşleşen kayıt yok.','Aucun résultat correspondant.','Подходящих записей нет.'],
  count:['عرض {from}–{to} من {total}','Showing {from}–{to} of {total}','{total} kayıttan {from}–{to} gösteriliyor','{from}–{to} sur {total} affichés','Показано {from}–{to} из {total}'],
  previous:['السابق','Previous','Önceki','Précédent','Назад'],next:['التالي','Next','Sonraki','Suivant','Далее'],
  refresh:['تحديث السجلات','Refresh records','Kayıtları yenile','Actualiser les données','Обновить записи'],clear:['مسح البحث','Clear search','Aramayı temizle','Effacer la recherche','Очистить поиск'],
  editClient:['فتح بيانات العميل','Open client details','Müşteri bilgilerini aç','Ouvrir les coordonnées du client','Открыть данные клиента'],
  editProduct:['فتح بيانات المنتج','Open product details','Ürün bilgilerini aç','Ouvrir les données du produit','Открыть данные товара'],
  statement:['كشف الحساب','Account statement','Hesap ekstresi','Relevé de compte','Выписка по счёту'],
  card:['بطاقة المعرض','Showroom card','Mağaza etiketi','Fiche d’exposition','Карточка для выставки'],
  preview:['معاينة الفاتورة','Preview invoice','Faturayı önizle','Aperçu de la facture','Просмотр счёта'],
  labels:['إتيكيت الطرود','Package labels','Koli etiketleri','Étiquettes de colis','Этикетки упаковок'],
  field:['البحث حسب','Search by','Arama alanı','Rechercher par','Поле поиска'],
  anyField:['كل الحقول','All fields','Tüm alanlar','Tous les champs','Все поля'],
  nameField:['الأسماء','Names','Adlar','Noms','Имена'],
  referenceField:['الأرقام والباركود','References and barcodes','Numara ve barkodlar','Références et codes-barres','Номера и штрихкоды'],
  contactField:['الهاتف والبريد','Phone and email','Telefon ve e-posta','Téléphone et e-mail','Телефон и почта'],
  locationField:['المدينة والبلد','City and country','Şehir ve ülke','Ville et pays','Город и страна'],
  invoiceStatus:['حالة الفاتورة','Invoice status','Fatura durumu','État de la facture','Статус счёта'],
  allInvoices:['كل الحالات','All statuses','Tüm durumlar','Tous les états','Все статусы'],
  activeInvoices:['الجارية','Current','Aktif','En cours','Текущие'],
  archivedInvoices:['المؤرشفة','Archived','Arşivlenmiş','Archivées','Архивные'],
  closeMatches:['نتائج لأسماء متقاربة مع كلمات بحثك.','Results for names close to your search terms.','Arama terimlerinize yakın adların sonuçları.','Résultats pour les noms proches de vos termes.','Результаты для похожих имён.'],
  saveSearch:['حفظ البحث','Save search','Aramayı kaydet','Enregistrer la recherche','Сохранить поиск'],
  savedSearches:['عمليات البحث المحفوظة','Saved searches','Kayıtlı aramalar','Recherches enregistrées','Сохранённые поиски'],
  removeSearch:['حذف البحث المحفوظ {query}','Remove saved search {query}','Kayıtlı aramayı kaldır {query}','Supprimer la recherche {query}','Удалить сохранённый поиск {query}'],
  searchSaved:['حُفظ البحث على هذا الجهاز.','Search saved on this device.','Arama bu cihaza kaydedildi.','Recherche enregistrée sur cet appareil.','Поиск сохранён на этом устройстве.'],
  alreadySaved:['هذا البحث محفوظ على الجهاز.','This search is already saved on the device.','Bu arama cihaza zaten kaydedildi.','Cette recherche est déjà enregistrée.','Этот поиск уже сохранён на устройстве.'],
  savedLimit:['يمكن حفظ ثماني عمليات بحث. احذف بحثًا قديمًا لإضافة آخر.','You can save eight searches. Remove an older one to add another.','Sekiz arama kaydedebilirsiniz. Yeni bir arama için eskilerden birini kaldırın.','Vous pouvez enregistrer huit recherches. Supprimez-en une pour en ajouter une autre.','Можно сохранить восемь поисков. Удалите один из них, чтобы добавить новый.'],
  saveFailed:['تعذّر تحديث عمليات البحث المحفوظة على الجهاز.','Could not update saved searches on this device.','Cihazdaki kayıtlı aramalar güncellenemedi.','Impossible de mettre à jour les recherches sur cet appareil.','Не удалось обновить сохранённые поиски на устройстве.'],
  copyBarcode:['نسخ الباركود','Copy barcode','Barkodu kopyala','Copier le code-barres','Копировать штрихкод'],
  copyInvoice:['نسخ رقم الفاتورة','Copy invoice number','Fatura numarasını kopyala','Copier le numéro de facture','Копировать номер счёта'],
  copied:['نُسخ الرقم.','Number copied.','Numara kopyalandı.','Numéro copié.','Номер скопирован.'],
  copyFailed:['تعذّر نسخ الرقم.','Could not copy the number.','Numara kopyalanamadı.','Impossible de copier le numéro.','Не удалось скопировать номер.'],
  archived:['مؤرشفة','Archived','Arşivlenmiş','Archivée','В архиве'],unnamed:['بدون اسم','Unnamed','Adsız','Sans nom','Без названия'],
  missing:['السجل لم يعد متاحًا. حُدّثت نتائج البحث.','This record is no longer available. Search results were refreshed.','Kayıt artık yok. Arama sonuçları yenilendi.','Cet enregistrement n’est plus disponible. Les résultats ont été actualisés.','Запись больше недоступна. Результаты обновлены.']
 };
 const text=(key,values={})=>copy[key][Math.max(0,locales.indexOf(ops.locale()))].replace(/\{(\w+)\}/g,(_,name)=>values[name]??'');
 const titles=key=>Object.fromEntries(locales.map((lang,i)=>[lang,copy[key][i]]));
 const make=ops.make,route='global-search',bound=[],filters=new Map();
 const recordPermissions={companies:'customers.view',products:'products.view',invoices:'invoices.view'};
 const visibleActions={companies:['editClient','statement'],products:['editProduct','card'],invoices:['preview','labels']};
 const fieldLabels={any:'anyField',name:'nameField',reference:'referenceField',contact:'contactField',location:'locationField'};
 const archiveLabels={any:'allInvoices',active:'activeInvoices',archived:'archivedInvoices'};
 let shell,input,list,total,destinations,closeButton,previous,next,filterBar,pager,fieldControl,archiveControl,correction,savedPanel,savedList,saveControl;
 let index=[],kind='all',offset=0,queued=false,indexScope='',keyboardRows=[],lastAccess='';
 const fixed=(tag,cls,key)=>{const node=make(tag,cls,text(key));bound.push([node,key]);return node;};
 let counterLocale,counter;
 function format(value){
  const locale=ops.locale()||'en';
  if(!counter||counterLocale!==locale){
   counter=new Intl.NumberFormat(locale,{numberingSystem:'latn'});counterLocale=locale;
  }
  return counter.format(value);
 }
 const actions={editClient:()=>root.editCo,editProduct:()=>root.editPr,statement:()=>root.wfOpenStatement,preview:()=>root.previewSaved,card:()=>root.WFProductLabels?.open,labels:()=>root.WFPackageLabels?.open};
 const actionPermissions={editClient:'customers.edit',editProduct:'products.edit',statement:'payments.view',preview:'invoices.view',card:'products.print',labels:'labels.view',copyBarcode:'products.view',copyInvoice:'invoices.view'};
 const revalidating=()=>root.WFAccountAccess?.isRevalidating?.()===true;
 const can=key=>!root.WFAccountAccess||(!revalidating()&&root.WFAccountAccess.can?.(key)===true);
 const canRecord=entry=>can(recordPermissions[entry.kind])&&(!entry.archived||can('archives.view'));
 const dataPermissions=()=>({archives:can('archives.view'),...Object.fromEntries(kinds.map(kind=>[kind,can(recordPermissions[kind])]))});
 const accessStamp=()=>[...Object.values(dataPermissions()),...[...new Set(Object.values(actionPermissions))].map(can)].join(',');
 function identity(checkAccess=true){
  if(checkAccess&&!can('search.view'))return null;
  const actor=root.WFAccountAccess?.actor?.(),cloud=root.WFCloud?.getSnapshot?.();
  const accountWorkspace=string(root.WFAccountAccess?.service?.getSnapshot?.()?.workspaceId),cloudWorkspace=string(cloud?.workspaceId);
  if(accountWorkspace&&cloudWorkspace&&accountWorkspace!==cloudWorkspace)return null;
  const company=accountWorkspace||cloudWorkspace;
  const remote=cloud?.mode==='remote'||root.WFAccountAccess?.isRemote?.();
  if(remote&&(!actor?.id||!company||(cloud?.userId&&String(cloud.userId)!==String(actor.id))))return null;
  return {actor:string(actor?.id),workspace:company||'local'};
 }
 const scope=(checkAccess=true)=>{const user=identity(checkAccess);return user?JSON.stringify([user.workspace,user.actor]):'';};
 const storageKey=()=>{const user=identity();return user?.actor?'wf.global-search.pins.v1.'+JSON.stringify([user.workspace,user.actor]):'';};
 function getCurrent(entry,key){
  if(!indexScope||indexScope!==scope()||!canRecord(entry)||!can(actionPermissions[key]))return null;
  const rows=ops.state()?.[entry.kind]||[];
  const current=rows.find(row=>row?.id===entry.id)||rows.find(row=>row?.id!=null&&String(row.id)===String(entry.id));
  if(!current){ops.notify?.(text('missing'),'in');refresh();return null;}
  return canRecord({...entry,archived:entry.kind==='invoices'&&!!current.archived})?current:null;
 }
 function activate(entry,key){
  const current=getCurrent(entry,key),handler=actions[key]?.();
  if(!current||typeof handler!=='function')return false;
  root.WFTouchKeyboard?.close?.('navigation',false);
  handler(current.id);
  return true;
 }
 async function copyReference(entry,key){
  const current=getCurrent(entry,key),clipboard=root.navigator?.clipboard;
  const reference=string(entry.kind==='products'?current?.barcode:current?.invNo).trim();
  if(!reference||typeof clipboard?.writeText!=='function')return;
  const owner=indexScope;
  try{await clipboard.writeText(reference);if(owner===scope())ops.notify?.(text('copied'));}
  catch(_){if(owner===scope())ops.notify?.(text('copyFailed'),'er');}
 }
 function button(key,handler,persistent=false){const node=make('button','btn btn-s');node.type='button';if(actionPermissions[key])node.dataset.wfPermission=actionPermissions[key];node.append(persistent?fixed('span','',key):make('span','',text(key)));node.addEventListener('click',handler);return node;}
 function selectField(id,label,choices,handler){
  const group=make('label','wf-global-option'),control=make('select','fi');control.id=id;
  group.htmlFor=id;
  for(const [value,key]of Object.entries(choices)){const option=fixed('option','',key);option.value=value;control.append(option);}
  control.value='any';control.addEventListener('change',handler);group.append(fixed('span','',label),control);
  return {group,control};
 }
 function readSaved(key){
  try{
   const rows=JSON.parse(root.localStorage.getItem(key)||'[]');
   return Array.isArray(rows)?rows.filter(row=>row&&typeof row.query==='string'&&row.query.length<=160&&
    normalizeSearch(row.query)&&['all',...kinds].includes(row.kind)&&searchFields.includes(row.field)&&archiveStates.includes(row.archive)).slice(0,8)
    .map(({query,kind,field,archive})=>({query,kind,field,archive})):[];
  }catch(_){return [];}
 }
 function writeSaved(key,rows){
  if(!key||key!==storageKey())return false;
  try{root.localStorage.setItem(key,JSON.stringify(rows));return true;}
  catch(_){ops.notify?.(text('saveFailed'),'er');return false;}
 }
 const options=()=>({kind,offset,field:fieldControl.control.value,archive:kind==='invoices'&&can('archives.view')?archiveControl.control.value:'any'});
 const sameSearch=(a,b)=>normalizeSearch(a.query)===normalizeSearch(b.query)&&a.kind===b.kind&&a.field===b.field&&a.archive===b.archive;
 function saveSearch(){
  const key=storageKey(),query=input.value.trim().slice(0,160);
  if(!key||!indexScope||indexScope!==scope()||!normalizeSearch(query))return;
  const {kind,field,archive}=options(),pin={query,kind,field,archive};
  const items=readSaved(key);
  if(items.some(item=>sameSearch(item,pin))){ops.notify?.(text('alreadySaved'),'in');return;}
  if(items.length>=8){ops.notify?.(text('savedLimit'),'in');return;}
  if(writeSaved(key,[pin,...items])){renderSaved();ops.notify?.(text('searchSaved'));}
 }
 function renderSaved(){
  const key=storageKey(),mounted=!!indexScope&&indexScope===scope();
  saveControl.hidden=!key||!mounted;
  const pins=key&&mounted?readSaved(key):[];
  savedPanel.hidden=!pins.length;
  savedList.replaceChildren();
  for(const pin of pins){
   const row=make('div','wf-global-saved-item');
   const open=make('button','btn btn-s wf-global-saved-query',pin.query);open.type='button';open.dir='auto';
   open.addEventListener('click',()=>{
    if(key!==storageKey()||!indexScope||indexScope!==scope())return;
    input.value=pin.query;kind=pin.kind;offset=0;fieldControl.control.value=pin.field;archiveControl.control.value=pin.archive;
    render();input.focus({preventScroll:true});
   });
   const remove=make('button','btn btn-s wf-global-saved-remove','×');remove.type='button';remove.setAttribute('aria-label',text('removeSearch',{query:pin.query}));
   remove.addEventListener('click',()=>{
    if(!indexScope||indexScope!==scope()||key!==storageKey())return;
    if(writeSaved(key,readSaved(key).filter(item=>!sameSearch(item,pin)))){renderSaved();input.focus({preventScroll:true});}
   });
   row.append(open,remove);savedList.append(row);
  }
 }
 function scopeChanged(){
  const nextScope=scope(!revalidating());if(indexScope===nextScope)return false;
  index=[];indexScope='';lastAccess='';input.value='';kind='all';offset=0;
  fieldControl.control.value='any';archiveControl.control.value='any';renderSaved();
  return true;
 }
 function renderDestinations(result){
  if(!destinations)return 0;
  destinations.replaceChildren();destinations.hidden=true;
  if(!result.query||offset||kind!=='all'||fieldControl.control.value!=='any'||!indexScope||indexScope!==scope()||
     !shell.page.classList.contains('active'))return 0;
  const owner=indexScope,links=root.WFAccountingSearchPages?.(input.value.slice(0,160))||[];
  if(!links.length)return 0;
  const group=make('div','wf-global-tools');
  for(const link of links){
   const node=make('button','wf-global-tool');
   node.type='button';node.setAttribute('aria-label',link.caption+' · '+link.section);
   const icon=make('span','wf-global-icon');
   icon.setAttribute('aria-hidden','true');
   icon.innerHTML=root.WFMarkSectionIcons?.svg(link.key)||ops.icon('search');
   node.append(icon,make('span','',link.caption));
   node.addEventListener('click',()=>{
    if(queued||!node.isConnected||!shell.page.classList.contains('active')||owner!==scope()||owner!==indexScope)return;
    root.WFTouchKeyboard?.close?.('navigation',false);
    link.open();
   });
   group.append(node);
  }
  destinations.append(make('h2','',text('pages')),group);
  destinations.hidden=false;
  return links.length;
 }
 function render(){
  queued=false;
  if(indexScope)scopeChanged();
  const waiting=revalidating(),access=dataPermissions(),searchable=index.filter(entry=>access[entry.kind]&&(!entry.archived||access.archives));
  if(waiting){lastAccess='';renderSaved();}
  if(!waiting&&kind!=='all'&&!access[kind]){kind='all';offset=0;}
  let result=searchEntries(searchable,input.value,options());
  if(!waiting&&offset&&offset>=result.total){offset=0;result=searchEntries(searchable,input.value,options());}
  archiveControl.group.hidden=kind!=='invoices'||!access.archives;
  saveControl.disabled=waiting||!result.query;
  for(const [key,{button:control,count}]of filters){
   control.hidden=key!=='all'&&!access[key];control.disabled=waiting;control.setAttribute('aria-pressed',String(key===kind));
   count.textContent=format(result.counts[key]);control.setAttribute('aria-label',text(key)+': '+count.textContent);
  }
  correction.hidden=!result.approximate;
  keyboardRows=[];
  const linkCount=renderDestinations(result);
  const rows=root.document.createDocumentFragment();
  for(const entry of result.rows){
   const item=make('article','wf-ops-card wf-global-result');item.dataset.kind=entry.kind;
   const heading=make('div','wf-global-result-heading');heading.append(make('span','wf-global-kind',text(entry.kind)),make('h2','',entry.title||text('unnamed')));
   if(entry.archived)heading.append(make('span','wf-global-archived',text('archived')));
   item.append(heading);
   if(entry.details.length){
    const detail=make('p','wf-global-details');
    for(const [i,part]of entry.details.slice(0,4).entries()){
     if(i)detail.append(make('span','',' · '));
     detail.append(make('bdi','',part));
    }
    item.append(detail);
   }
   const bar=make('div','wf-ops-row wf-global-actions');
   let primary;
   for(const key of visibleActions[entry.kind]){
    if(!can(actionPermissions[key])||typeof actions[key]?.()!=='function')continue;
    const action=button(key,()=>{if(!queued&&item.isConnected)activate(entry,key);});primary||=action;bar.append(action);
   }
   if(entry.referenceValue&&root.navigator?.clipboard?.writeText){
    const key=entry.kind==='products'?'copyBarcode':'copyInvoice',action=button(key,()=>{if(!queued&&item.isConnected)copyReference(entry,key);});
    primary||=action;bar.append(action);
   }
   if(primary){keyboardRows.push({item,primary});item.append(bar);}
   rows.append(item);
  }
  list.replaceChildren(rows);
  list.inert=false;
  if(destinations)destinations.inert=false;
  if(!result.rows.length&&!linkCount)list.append(make('p','wf-ops-card wf-ops-empty',text(result.query?'empty':accounting?'unifiedHint':'prompt')));
  total.textContent=result.query?text('count',{from:format(result.rows.length?offset+1:0),to:format(offset+result.rows.length),total:format(result.total)}):'';
  previous.disabled=!result.query||offset===0;next.disabled=!result.query||offset+result.size>=result.total;
  total.hidden=!result.query||!result.total;pager.hidden=!result.query||result.total<=result.size;
 }
 function schedule(){
  if(queued)return;
  queued=true;
  root.requestAnimationFrame(()=>{if(queued)render();});
 }
 function refresh(){
  if(indexScope)scopeChanged();
  if(revalidating()){render();return;}
  indexScope=scope();
  const access=dataPermissions(),state=ops.state();
  const permitted=Object.fromEntries(kinds.filter(kind=>access[kind]).map(kind=>[kind,state?.[kind]]));
  if(!access.archives&&Array.isArray(permitted.invoices))permitted.invoices=permitted.invoices.filter(row=>!row?.archived);
  index=indexScope?buildSearchIndex(permitted):[];lastAccess=accessStamp();
  renderSaved();render();
 }
 function translate(){for(const [node,key]of bound)node.textContent=text(key);input.placeholder=text(accounting?'unified':'placeholder');
  if(closeButton){closeButton.title=text('close');closeButton.setAttribute('aria-label',text('close'));}
  filterBar.setAttribute('aria-label',text('search'));if(indexScope)refresh();else{renderSaved();render();}}
 shell=ops.register({id:route,parent:'dashboard',title:titles('title'),subtitle:titles(accounting?'unifiedHint':'subtitle'),onEnter:refresh,onLanguage:translate});
 const reload=button('refresh',refresh,true);
 if(!accounting)shell.actions.append(reload);
 const search=make('section','wf-ops-card wf-global-search-box'),field=make('label','wf-global-search-field');
 input=make('input','fi');input.id='wfGlobalSearchInput';input.type='search';input.autocomplete='off';input.enterKeyHint='search';input.spellcheck=false;input.maxLength=160;input.dir='auto';input.setAttribute('aria-controls','wfGlobalSearchResults');
 field.htmlFor=input.id;field.append(fixed('span','','search'),input);
 const clear=button('clear',()=>{input.value='';offset=0;render();input.focus({preventScroll:true});},true);
 saveControl=button('saveSearch',saveSearch,true);
 const searchActions=make('div','wf-global-search-actions');
 searchActions.append(clear,saveControl);
 function closeSearch(){
  if(!accounting||!shell.page.classList.contains('active'))return false;
  root.WFTouchKeyboard?.close?.('navigation',false);
  shell.back.click();
  return true;
 }
 if(accounting){
  const row=make('div','wf-global-entry');
  closeButton=make('button','wf-global-close');closeButton.type='button';
  closeButton.innerHTML=ops.icon('close');closeButton.addEventListener('click',closeSearch);
  row.append(field,closeButton);
  searchActions.prepend(reload);
  destinations=make('section','wf-global-destinations');destinations.hidden=true;
  search.append(row,searchActions);
 }else search.append(field,searchActions);
 const optionsBar=make('div','wf-global-options');
 const applyFilter=()=>{offset=0;render();};
 fieldControl=selectField('wfGlobalSearchField','field',fieldLabels,applyFilter);
 archiveControl=selectField('wfGlobalSearchArchive','invoiceStatus',archiveLabels,applyFilter);optionsBar.append(fieldControl.group,archiveControl.group);
 savedPanel=make('section','wf-global-saved wf-ops-card');const savedHeading=fixed('h2','', 'savedSearches');savedHeading.id='wfGlobalSavedTitle';savedPanel.setAttribute('aria-labelledby',savedHeading.id);
 savedList=make('div','wf-global-saved-list');savedPanel.append(savedHeading,savedList);
 function queryChanged(){
  // The query has changed but the next frame has not painted yet.
  // Do not let a second tap open a record from the previous search.
  list.inert=true;if(destinations)destinations.inert=true;
  offset=0;schedule();
 }
 input.addEventListener('input',queryChanged);input.addEventListener('search',queryChanged);
 input.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(accounting&&event.key==='Escape'){
   event.preventDefault();event.stopPropagation();
   if(input.value)clear.click();else closeSearch();
   return;
  }
  if(event.key!=='ArrowDown'&&event.key!=='Enter')return;
  if(event.key==='Enter'&&(event.repeat||event.keyCode===229||!input.value.trim()))return;
  if(queued)render();
  const primary=destinations?.querySelector('button')||keyboardRows[0]?.primary;if(!primary)return;
  event.preventDefault();primary.focus();
 });
 filterBar=make('div','wf-global-filters');filterBar.setAttribute('role','group');
 for(const key of ['all',...kinds]){const control=make('button','wf-global-filter');control.type='button';control.dataset.filter=key;const count=make('span','wf-global-count');control.append(fixed('span','',key),count);control.addEventListener('click',()=>{kind=key;offset=0;render();});filters.set(key,{button:control,count});filterBar.append(control);}
 total=make('p','wf-ops-muted wf-global-total');total.setAttribute('role','status');
 correction=fixed('p','wf-global-correction','closeMatches');correction.setAttribute('aria-live','polite');
 list=make('div','wf-global-results');list.id='wfGlobalSearchResults';
 list.addEventListener('keydown',event=>{
  if(event.isComposing||!['ArrowDown','ArrowUp','Escape'].includes(event.key))return;
  const selected=keyboardRows.findIndex(row=>row.item===event.target.closest?.('.wf-global-result'));if(selected<0)return;
  event.preventDefault();
  if(event.key==='Escape'||(event.key==='ArrowUp'&&selected===0)){input.focus({preventScroll:true});return;}
  keyboardRows[selected+(event.key==='ArrowDown'?1:-1)]?.primary.focus();
 });
 pager=make('div','wf-global-pager');previous=button('previous',()=>{offset=Math.max(0,offset-30);render();},true);next=button('next',()=>{offset+=30;render();},true);pager.append(previous,next);
 shell.body.append(search,filterBar,optionsBar,savedPanel);
 if(destinations){
  shell.body.append(destinations);
  destinations.addEventListener('keydown',event=>{
   if(event.isComposing||!['ArrowUp','ArrowDown','Escape'].includes(event.key))return;
   const next=event.key==='Escape'?input:event.key==='ArrowUp'?(event.target.previousElementSibling||input):
     (event.target.nextElementSibling||keyboardRows[0]?.primary);
   if(!next)return;
   event.preventDefault();event.stopPropagation();next.focus();
  });
 }
 shell.body.append(total,correction,list,pager);
 for(const event of ['wf-account-access-change','wf-cloud-session-change'])root.addEventListener?.(event,()=>{
  if(indexScope&&scopeChanged()){render();return;}
  if(indexScope&&revalidating()){render();return;}
  if(indexScope&&lastAccess!==accessStamp())refresh();
  else if(destinations&&shell.page.classList.contains('active'))schedule();
 });
 root.addEventListener?.('storage',event=>{if(event.key&&event.key===storageKey())renderSaved();});
 const registerKeyboard=()=>root.WFTouchKeyboard?.register?.(input.id,{action:'search',onSubmit:()=>{offset=0;render();}});
 registerKeyboard();root.document.addEventListener('DOMContentLoaded',registerKeyboard,{once:true});
 function open(query){
  if(root.WFAccountAccess&&!root.WFAccountAccess.allow('search.view'))return false;
  if(!ops.open(route))return false;
  if(accounting&&shell.page.classList.contains('active')&&indexScope&&indexScope===scope()){
   if(typeof query==='string'){
    kind='all';offset=0;fieldControl.control.value=archiveControl.control.value='any';
    input.value=query.slice(0,160);render();
   }
   input.focus({preventScroll:true});
  }
  return true;
 }
 if(accounting){
  let refreshQueued=false;
  root.addEventListener('wf-cloud-data-change',event=>{
   const stores=event.detail?.stores;
   if(refreshQueued||!indexScope||!shell.page.classList.contains('active')||
      Array.isArray(stores)&&stores.length&&!stores.some(name=>kinds.includes(name)))return;
   const owner=indexScope;
   refreshQueued=true;
   root.requestAnimationFrame(()=>{
    refreshQueued=false;
    if(shell.page.classList.contains('active')&&owner===indexScope&&owner===scope())refresh();
   });
  });
  root.document.addEventListener('keydown',event=>{
   if(event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.shiftKey||
      !(event.ctrlKey||event.metaKey)||event.code!=='KeyK'||root.document.documentElement.dataset.wfAccountState!=='ready'||
      root.document.querySelector('dialog[open],.modal-ov.open,.delete-modal-ov.open,#sidebar.open')||revalidating())return;
   const active=shell.page.classList.contains('active');
   if(!active&&(!root.WFAccountAccess?.canRoute(route)||!can('search.view')||
      !['dashboard','invoices','companies','products','reports','finance'].includes(root.getCurrentPage())||
      event.target.closest?.('input,textarea,select,[contenteditable]')))return;
   event.preventDefault();if(active)closeSearch();else open();
  });
 }
 root.WFGlobalSearch=Object.freeze({open,refresh,normalize:normalizeSearch});
 translate();
})(typeof window==='object'?window:globalThis);
