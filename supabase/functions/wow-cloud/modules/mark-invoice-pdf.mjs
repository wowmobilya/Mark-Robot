import invoiceFont from './invoice-font.mjs';

const words={
  ar:['فاتورة مبدئية','المشتري','التاريخ','الصنف','الكمية','سعر الوحدة','الإجمالي','المجموع الفرعي','الخصم','الضريبة','إجمالي الفاتورة','تجدون فاتورتكم المبدئية مرفقة بصيغة PDF.'],
  en:['Pro forma invoice','Buyer','Date','Item','Qty','Unit price','Amount','Subtotal','Discount','Tax','Invoice total','Your pro forma invoice is attached as a PDF.'],
  tr:['Proforma fatura','Alıcı','Tarih','Ürün','Adet','Birim fiyat','Tutar','Ara toplam','İndirim','Vergi','Genel toplam','Proforma faturanız PDF olarak ektedir.'],
  fr:['Facture pro forma','Acheteur','Date','Article','Qté','Prix unitaire','Montant','Sous-total','Remise','Taxe','Total de la facture','Votre facture pro forma est jointe au format PDF.'],
  ru:['Счёт-проформа','Покупатель','Дата','Товар','Кол-во','Цена','Сумма','Подытог','Скидка','Налог','Итого','Ваш счёт-проформа приложен в формате PDF.']
};
const payments={ar:['العربون','إجمالي المدفوع','المتبقي'],en:['Deposit','Total paid','Balance due'],tr:['Kapora','Ödenen toplam','Kalan bakiye'],fr:['Acompte','Total payé','Solde dû'],ru:['Аванс','Всего оплачено','Остаток к оплате']};
const credit={ar:'رصيد لصالح العميل',en:'Customer credit',tr:'Müşteri alacağı',fr:'Crédit client',ru:'В пользу клиента'};
const invalid=()=>{throw new Error('INVALID_INVOICE');};
function clean(value,max){
  if(typeof value!=='string'||value.length>max)return invalid();
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
}
function amount(value){
  if(typeof value!=='number'&&!(typeof value==='string'&&/^-?\d+(?:\.\d+)?$/.test(value)))return invalid();
  const n=Number(value);if(!Number.isFinite(n)||n<0||n>Number.MAX_SAFE_INTEGER)return invalid();return n;
}
export async function renderInvoicePdf(invoice,PDF,encryptPDF){
  const lang=Object.hasOwn(words,invoice.language)?invoice.language:'en',L=words[lang],rtl=lang==='ar';
  const number=clean(invoice.number,120),buyer=clean(invoice.buyer,200),issuer=clean(invoice.issuer,200);
  if(!number||!buyer||!issuer||!['USD','EUR','TRY'].includes(invoice.currency)||!Array.isArray(invoice.lines)||!invoice.lines.length||invoice.lines.length>250)invalid();
  const rate=amount(invoice.rate);if(!rate)invalid();
  const money=new Intl.NumberFormat(lang==='ar'?'en-US':lang,{minimumFractionDigits:2,maximumFractionDigits:2});
  const fmt=value=>money.format(amount(amount(value)*rate));
  const doc=new PDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true});
  const randomHex=size=>Array.from(crypto.getRandomValues(new Uint8Array(size)),n=>n.toString(16).padStart(2,'0')).join('');
  doc.setFileId(randomHex(16));
  doc.setCreationDate(new Date(invoice.issuedAt));doc.setProperties({title:L[0]+' '+number,author:issuer});
  doc.addFileToVFS('Invoice.ttf',invoiceFont);doc.addFont('Invoice.ttf','Invoice','normal');doc.setFont('Invoice');
  const w=doc.internal.pageSize.getWidth(),left=38,right=w-left,content=right-left;
  const marginX=rtl?right:left,align=rtl?'right':'left';
  const text=(value,x,y,size,side=align)=>{
    doc.setFontSize(size);doc.text(String(value),x,y,{align:side});
  };
  const wrapped=(value,maxWidth,size)=>{doc.setFontSize(size);return doc.splitTextToSize(value,maxWidth);};
  // RTL mirrors the column order; numeric strings keep their own direction.
  const columns=rtl?[right,235,162,92]:[left,333,436,right];
  let y;
  function pageHeader(first,table=true){
    doc.setFillColor(21,55,62);doc.rect(0,0,w,first?105:64,'F');doc.setTextColor(255);
    const label=wrapped(issuer,content,12)[0];text(label,marginX,28,12);
    text(L[0],marginX,first?60:48,first?22:13);
    if(first){const title=wrapped(number,content,13);if(title.length>2)invalid();title.forEach((line,i)=>text(line,marginX,81+15*i,13));}
    doc.setTextColor(23,46,51);y=first?130:84;
    if(first){
      const info=(label,value)=>{
        if(!value)return;
        doc.setFontSize(11);const offset=label?doc.getTextWidth(label)+12:0;
        if(label)text(label,marginX,y,11);
        for(const line of wrapped(value,content-offset,11)){text(line,marginX+(rtl?-offset:offset),y,11);y+=15;}
      };
      info(L[1],buyer);info(null,invoice.contact?clean(invoice.contact,200):'');info(L[2],clean(invoice.date,100));
      y+=12;
    }
    if(!table)return;
    doc.setFillColor(234,241,240);doc.rect(left,y-13,content,22,'F');doc.setTextColor(29,80,77);
    text(L[3],columns[0],y+2,10);text(L[4],columns[1],y+2,9,'right');
    text(L[5],columns[2],y+2,9,'right');text(L[6],columns[3],y+2,9,'right');
    y+=29;doc.setTextColor(23,46,51);
  }
  const advance=(table=true)=>{doc.addPage();pageHeader(false,table);};
  pageHeader(true);
  for(const row of invoice.lines){
    const name=clean(row.name,600);if(!name)invalid();
    const details=[row.color,row.dimensions].filter(v=>typeof v==='string'&&v.trim()).map(v=>clean(v,600));
    const lines=[...wrapped(name,235,10),...details.flatMap(value=>wrapped(value,235,10))];
    if(y+Math.min(lines.length*14+10,640)>772)advance();
    const firstY=y;
    const quantity=String(amount(row.qty)),unit=fmt(row.priceUSD),lineTotal=fmt(row.totalUSD);
    if(Number(quantity)<=0)invalid();
    [quantity,unit,lineTotal].forEach((v,i)=>{
      const size=Math.min(10,10*(i===0?49:76)/Math.max(1,doc.getStringUnitWidth(v)*10));if(size<5)invalid();
      text(v,columns[i+1],firstY,size,'right');
    });
    for(const line of lines){if(y>756)advance();text(line,columns[0],y,10);y+=14;}
    y+=11;doc.setDrawColor(218,228,226);doc.line(left,y-11,right,y-11);
  }
  // Older saved invoices clamp remainingUSD to zero even if the customer overpaid.
  // totalPaidUSD includes the deposit. It is never an additional receipt.
  const toCents=value=>{
    const cents=Math.round((amount(value)+Number.EPSILON)*100);
    if(!Number.isSafeInteger(cents))invalid();
    return cents;
  };
  const settled=invoice.paid??(invoice.balance==null?invoice.deposit:null);
  const delta=settled==null?null:toCents(invoice.total)-toCents(settled);
  const balance=delta==null?invoice.balance:Math.abs(delta)/100;
  const totals=[[L[7],invoice.subtotal],[L[8],invoice.discount],[L[9],invoice.tax],[L[10],invoice.total],[payments[lang][0],invoice.deposit],
    [payments[lang][1],invoice.paid],[delta<0?credit[lang]:payments[lang][2],balance]];
  if(y+totals.length*24>780)advance(false);
  for(const [label,value] of totals){
    if(value==null&&label!==L[10])continue;
    y+=6;const last=label===L[10];
    if(last){doc.setFillColor(228,241,239);doc.rect(left,y-15,content,23,'F');}
    text(label,rtl?right-6:left+6,y,last?13:10);
    text(invoice.currency+' '+fmt(value),rtl?left+6:right-6,y,last?13:11,rtl?'left':'right');y+=17;
  }
  const pages=doc.getNumberOfPages();
  for(let n=1;n<=pages;n++){doc.setPage(n);doc.setTextColor(75,95,98);text(n+' / '+pages,w/2,815,9,'center');}
  const draft=new Uint8Array(doc.output('arraybuffer'));if(draft.length>2097152)invalid();
  // Match the existing invoice export's PDF 2.0 AES-256/R6 permissions (-1340).
  // An empty open password permits reading; the random owner password is discarded.
  const bytes=await encryptPDF(draft,'',{algorithm:'AES-256',ownerPassword:randomHex(32),
    allowPrinting:true,allowHighQualityPrint:true,allowExtraction:true,allowModifying:false,allowCopying:false,
    allowAnnotating:false,allowFillingForms:false,allowAssembly:false});
  if(bytes.length>2097152)invalid();
  let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return {language:lang,label:L[0]+' '+number,message:L[11],pdf:btoa(raw)};
}
