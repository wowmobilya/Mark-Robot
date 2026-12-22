/* Owner pro forma export. Reuse the gallery's PDF writer and the normal WOW Chat file action. */
(function(root){
  'use strict';
  const MIME='application/pdf',limit=8*1024*1024,issued=new WeakMap(),catalogs=new WeakMap();
  const uuid=value=>typeof value==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
  const colors={paper:'#ffffff',ink:'#152d47',muted:'#435f79',line:'#cfdeea',accent:'#185382',soft:'#edf5fb'};
  const words={
    ar:['بروفرما','الزبون','الصنف','الكمية','سعر القطعة','المجموع','الإجمالي','ملاحظة','عرض سعر غير مُلزم بالدفع','صفحة'],
    en:['Pro forma','Customer','Item','Quantity','Unit price','Amount','Total','Note','For quotation only','Page'],
    tr:['Proforma','Müşteri','Ürün','Adet','Birim fiyat','Tutar','Toplam','Not','Fiyat teklifidir','Sayfa'],
    fr:['Pro forma','Client','Article','Quantité','Prix unitaire','Montant','Total','Note','Devis uniquement','Page'],
    ru:['Проформа','Клиент','Товар','Кол-во','Цена за ед.','Сумма','Итого','Примечание','Ценовое предложение','Страница']
  };
  const guard=fn=>{if(typeof fn!=='function'||fn()===false)throw Error('STALE_QUOTE');};
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
  function authority(client){
    const access=root.WFAccountAccess,s=client?.getSnapshot?.(),actor=s?.currentAccount;
    if(!client||client!==root.WFCloud||!access||access.service!==client||access.isRevalidating?.()!==false||
       !s?.authenticated||s.mode!=='remote'||s.offlineVerified||!s.workspaceId||!s.userId||
       actor?.role!=='owner'||actor.id!==s.userId||actor.status!=='active'||
       ['second','none'].includes(actor.bookAccess)||root.document.documentElement.dataset.wfBooks||
       !access.appAllowed?.('management')||!access.appAllowed?.('showroom')||
       !client.can?.('gallery.view')||!client.can?.('gallery.export'))return '';
    return JSON.stringify([s.workspaceId,s.userId,s.authGeneration,s.sessionVersion,actor.bookAccess]);
  }
  const norm=value=>String(value||'').normalize('NFC').replace(/[\u064b-\u0652ـ]/gu,'').trim().toLowerCase().replace(/\s+/g,' ');
  async function readBytes(response){
    // Signed image data must never be written into the document unverified.
    const size=Number(response.headers.get('content-length'));
    if(!response.ok||size>limit||!/^image\/(?:jpeg|png|webp)(?:;|$)/i.test(response.headers.get('content-type')||''))return;
    const reader=response.body?.getReader?.();
    if(!reader)return;
    const chunks=[];let total=0;
    try{
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if((total+=value.byteLength)>limit){await reader.cancel();return;}
        chunks.push(value);
      }
    }finally{reader.releaseLock();}
    if(!total)return;
    return new Blob(chunks,{type:response.headers.get('content-type').split(';')[0]});
  }
  async function decode(source){
    const image=new Image();
    const url=typeof source==='string'?source:URL.createObjectURL(source);
    try{
      image.src=url;
      await image.decode();
      if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>24000000)throw Error('INVALID_IMAGE');
      return image;
    }finally{if(typeof source!=='string')URL.revokeObjectURL(url);}
  }
  function fit(ctx,image,x,y,w,h){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const rw=image.naturalWidth*scale,rh=image.naturalHeight*scale;
    ctx.drawImage(image,x+(w-rw)/2,y+(h-rh)/2,rw,rh);
  }
  async function photo(product,read,signal,check){
    const digest=product.imageDigest;
    if(!product.hasImage||!/^[\da-f]{64}$/.test(digest||''))return '';
    const signed=await read('gallery.image',{productId:product.productId});
    if(!signed?.url||signed.digest!==digest)return '';
    const url=new URL(signed.url),ref=root.WOW_CLOUD_CONFIG?.projectRef;
    if(!ref||url.origin!=='https://'+ref+'.supabase.co'||!url.pathname.startsWith('/storage/v1/object/sign/')||
       !url.pathname.includes('/'+digest+'.')||url.username||url.password)return '';
    const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
    check();
    const data=await readBytes(response);if(!data)return '';
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await data.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
    if(actual!==digest)return '';
    check();
    const image=await decode(data);
    check();
    const canvas=document.createElement('canvas');canvas.width=300;canvas.height=220;
    try{
      const ctx=canvas.getContext('2d');ctx.fillStyle=colors.paper;ctx.fillRect(0,0,300,220);
      fit(ctx,image,0,0,300,220);
      return canvas.toDataURL('image/jpeg',.87);
    }finally{canvas.width=canvas.height=1;}
  }
  // Only the active owner's authorized gallery can bind a photo to a name.
  // Refuse partial catalogs and ambiguous names instead of guessing a product.
  async function photos(quote,assertLive){
    guard(assertLive);
    const rows=quote.rows||[],empty=()=>rows.map(()=>''),client=root.WFCloud,key=authority(client);
    if(!key||!rows.length||rows.length>100||document.hidden||navigator.onLine===false)return empty();
    const controller=new AbortController(),signal=controller.signal;
    const timer=setTimeout(()=>controller.abort(),6500);
    const check=()=>{
      guard(assertLive);
      if(signal.aborted||document.hidden||authority(client)!==key)throw Error('ACCESS_DENIED');
    };
    const read=async(action,params)=>{
      check();
      const data=await client.request(action,params,{assertAuthorized:check,signal});
      check();
      if(!data||data.queued||data.cached||data.ok===false)throw Error('INCOMPLETE_GALLERY');
      return data;
    };
    try{
      const names=new Set(rows.map(r=>norm(r[0])).filter(Boolean)),found=new Map();
      if(!names.size)return empty();
      for(let offset=0;offset<1000;offset+=100){
        const page=await read('gallery.snapshot',{offset,limit:100,manage:client.can('gallery.edit')===true});
        if(!Array.isArray(page.items)||typeof page.hasMore!=='boolean')return empty();
        for(const p of page.items){
          const name=norm(p?.name);
          if(names.has(name))found.set(name,found.has(name)?null:p);
        }
        if(!page.hasMore)break;
        if(offset===900||page.items.length!==100)return empty();
      }
      const jobs=[...found].filter(([,p])=>p?.hasImage),images=new Map();
      async function worker(){
        while(jobs.length){
          check();const [name,p]=jobs.shift();
          try{images.set(name,await photo(p,read,signal,check));}
          catch{check();} // Unsupported or missing image, keep that row text-only.
        }
      }
      await Promise.all([worker(),worker()]);check();
      const result=Object.freeze(rows.map(r=>images.get(norm(r[0]))||''));
      catalogs.set(result,{scope:key,names:rows.map(r=>norm(r[0]))});
      return result;
    }catch{
      guard(assertLive);return empty();
    }finally{clearTimeout(timer);controller.abort();}
  }
  function wrap(ctx,value,max){
    const out=[];
    for(const para of value.split(/\r?\n/)){
      let line='';
      for(const part of para.split(/\s+/)){
        const next=line?line+' '+part:part;
        if(ctx.measureText(next).width<=max){line=next;continue;}
        if(line)out.push(line);
        line='';
        for(const ch of part){
          if(line&&ctx.measureText(line+ch).width>max){out.push(line);line='';}
          line+=ch;
        }
      }
      if(line)out.push(line);
    }
    return out;
  }
  function verifiedFile(file,assertLive){
    guard(assertLive);
    const meta=issued.get(file);
    if(!meta||file.type!==MIME||!file.size||file.size>limit)throw Error('INVALID_DOCUMENT');
    if(meta.scope&&authority(root.WFCloud)!==meta.scope)throw Error('STALE_GALLERY');
    return meta;
  }
  async function create({quote,photos=[],language='ar',assertLive}){
    guard(assertLive);
    if(quote?.missing||!quote?.who||!quote.unit||!quote.text||!quote.total||!Array.isArray(quote.rows)||
       !quote.rows.length||quote.rows.length>100||!root.WFGalleryExports?.pdfBlob)throw Error('INVALID_DOCUMENT');
    const {who,total,unit,note,text}=quote;
    const rows=quote.rows.map(row=>row.slice()),images=photos.slice(0,rows.length);
    const scope=images.some(Boolean)?authority(root.WFCloud):'';
    const catalog=catalogs.get(photos);
    if(images.some(Boolean)&&(!scope||scope!==catalog?.scope||
       images.some((src,i)=>src&&catalog.names[i]!==norm(rows[i][0]))))throw Error('STALE_GALLERY');
    const check=()=>{guard(assertLive);if(scope&&authority(root.WFCloud)!==scope)throw Error('STALE_GALLERY');};
    const W=1240,H=1754,margin=65,content=W-2*margin,rtl=language==='ar';
    const [title,customer,item,qty,price,amount,totalLabel,noteLabel,notice,pageLabel]=words[language]||words.en;
    const flip=x=>rtl?W-x:x;
    const pages=[];let canvas,ctx,y;
    const font=(size,bold)=>ctx.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';
    function label(str,x,baseline,size,max,ink=colors.ink,bold=false,align='start'){
      font(size,bold);ctx.fillStyle=ink;
      ctx.direction=align==='number'||align==='money'?'ltr':rtl?'rtl':'ltr';
      ctx.textAlign=align==='number'?'center':align==='money'?(rtl?'left':'right'):align;
      ctx.fillText(str,flip(x),baseline,max);
    }
    function fill(x,top,w,h,color,radius=0){
      ctx.fillStyle=color;
      const left=rtl?W-x-w:x;
      if(radius&&ctx.roundRect){ctx.beginPath();ctx.roundRect(left,top,w,h,radius);ctx.fill();}
      else ctx.fillRect(left,top,w,h);
    }
    function begin(){
      canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
      ctx=canvas.getContext('2d',{alpha:false});
      fill(0,0,W,H,colors.paper);
      label(title,margin,115,54,840,colors.ink,true);
      fill(1020,61,155,62,colors.soft,19);
      label(unit,1097,103,31,133,colors.accent,true,'number');
      label(customer,margin,186,27,content,colors.muted);
      font(34,true);y=237;
      for(const name of wrap(ctx,who,content)){label(name,margin,y,34,content,colors.ink,true);y+=44;}
      y+=14;
      fill(margin,y,content,67,colors.accent,14);
      label(item,margin+23,y+44,27,468,colors.paper,true);
      for(const [str,x,w] of [[qty,636,122],[price,831,242],[amount,1061,208]]){
        label(str,x,y+44,25,w,colors.paper,true,'center');
      }
      y+=73;
    }
    async function finish(){
      check();
      fill(margin,H-119,content,2,colors.line);
      label(notice,margin,H-65,24,823,colors.muted);
      label(pageLabel+' '+(pages.length+1),W-margin,H-65,24,246,colors.muted,true,'end');
      const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.91));
      check();
      if(!jpg||jpg.type!=='image/jpeg')throw Error('PDF_RENDER_FAILED');
      pages.push({jpeg:new Uint8Array(await jpg.arrayBuffer()),width:W,height:H});
      canvas.width=canvas.height=1;
      if(pages.reduce((n,p)=>n+p.jpeg.length,0)>limit)throw Error('PDF_TOO_LARGE');
    }
    begin();
    try{
      for(const [i,[name,q,p,a]] of rows.entries()){
        check();
        const src=images[i];
        const image=src&&/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(src)&&src.length<=200000?await decode(src):null;
        if(src&&!image)throw Error('INVALID_IMAGE');
        check();
        const shift=image?196:77;
        font(30,true);const names=wrap(ctx,name,495-shift);
        const height=Math.max(image?162:109,names.length*39+40);
        if(y+height+(i===rows.length-1?139:0)>H-146){await finish();begin();}
        const mid=y+height/2;
        if(image)fit(ctx,image,rtl?W-margin-179:margin+9,mid-63,170,126);
        else {
          fill(margin+7,mid-25,51,50,colors.soft,14);
          label(String(i+1),margin+32,mid+9,23,44,colors.accent,true,'number');
        }
        names.forEach((part,n)=>label(part,margin+shift,mid+11+(n-(names.length-1)/2)*39,30,495-shift,colors.ink,true));
        label(q,636,mid+10,28,125,colors.muted,false,'number');
        label(p,831,mid+10,28,217,colors.ink,false,'number');
        label(a,1061,mid+10,28,215,colors.ink,true,'number');
        y+=height;fill(margin,y-1,content,2,colors.line);
        if(i%4===3)await pause();
      }
      y+=18;
      fill(margin,y,content,98,colors.soft,21);
      label(totalLabel,margin+26,y+63,34,480,colors.accent,true);
      label(total,W-margin-28,y+64,38,531,colors.ink,true,'money');
      y+=126;
      if(note){
        font(27,false);
        const lines=wrap(ctx,note,content);
        for(const [i,part] of lines.entries()){
          if(y+(!i?100:47)>H-140){await finish();begin();}
          if(!i){label(noteLabel,margin,y+34,28,content,colors.muted,true);y+=49;}
          label(part,margin,y+31,27,content);y+=40;
        }
      }
      await finish();check();
      const blob=root.WFGalleryExports.pdfBlob(pages);
      const file=new File([blob],'Proforma.pdf',{type:MIME,lastModified:0});
      issued.set(file,{text,scope});verifiedFile(file,assertLive);return file;
    }finally{canvas.width=canvas.height=1;}
  }
  function download(file,assertLive){
    verifiedFile(file,assertLive);
    root.WFGalleryExports.linkDownload(file,file.name);
  }
  async function send({file,roomId,text,requestId,delivery,assertLive}){
    const check=()=>{
      const meta=verifiedFile(file,assertLive);
      if(document.hidden||!document.hasFocus()||delivery?.allowed?.()!==true||!uuid(roomId)||!uuid(requestId)||
         !text||text!==meta.text||text.length>8000)throw Error('INVALID_DELIVERY');
    };
    check();
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=reader.onabort=()=>reject(Error('FILE_READ_FAILED'));
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(file);
    });
    check();
    const result=await delivery.request('chat.sendFile',{roomId,text,requestId,draftRevision:null,
      name:file.name,mime:MIME,data},check);
    check();
    if(result?.queued||result?.ok===false||typeof result?.id!=='string'||!/^[1-9]\d*$/.test(result.id))throw Error('NO_RECEIPT');
    return result;
  }
  function current(photos){
    const album=catalogs.get(photos);
    return !!album?.scope&&authority(root.WFCloud)===album.scope;
  }
  root.WOWRobotPDF=Object.freeze({photos,create,download,send,current});
})(window);
