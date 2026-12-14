/* Founder Calls panel. Read only from the authenticated founder plans endpoint. */
(()=>{
  'use strict';
  const labels={
    live:['تلاوة لايف · البث المباشر','Tilawa Live · Streaming','Tilawa Live · Canlı yayın','Tilawa Live · Diffusion en direct','Tilawa Live · Трансляции'],
    portal:['تنزيل تلاوة لايف','Get Tilawa Live','Tilawa Live indir','Télécharger Tilawa Live','Скачать Tilawa Live'],
    channels:['قنوات منشورة','Listed channels','Yayımlanan kanallar','Chaînes publiées','Опубликованные каналы'],
    recent:['جلسات أبلغت خلال آخر ٩٠ ثانية','Sessions reporting in the last 90 s','Son 90 sn içinde bildiren oturumlar','Sessions signalées ces 90 dernières s','Сеансы с отчётом за 90 с'],
    sessions:['جلسات أرسلت تقارير هذا الشهر','Sessions reporting this month','Bu ay bildiren oturumlar','Sessions signalées ce mois','Сеансы с отчётом за месяц'],
    elapsed:['مدة البث المرصودة','Observed duration','İzlenen süre','Durée observée','Наблюдаемое время'],
    videoTime:['مدة الفيديو المرصودة','Observed video time','İzlenen video süresi','Durée vidéo observée','Время видео'],
    audioSent:['صوت مُرسَل','Audio sent','Gönderilen ses','Audio envoyé','Отправлено аудио'],
    audioReceived:['صوت مُستقبَل','Audio received','Alınan ses','Audio reçu','Принято аудио'],
    videoSent:['فيديو مُرسَل','Video sent','Gönderilen video','Vidéo envoyée','Отправлено видео'],
    videoReceived:['فيديو مُستقبَل','Video received','Alınan video','Vidéo reçue','Принято видео'],
    last:['آخر تقرير','Last report','Son rapor','Dernier rapport','Последний отчёт'],
    noLive:['استهلاك البث غير متاح. لا توجد تقارير صالحة لهذا الشهر.','Streaming usage unavailable. No valid reports for this month.','Yayın kullanımı alınamadı. Bu ay için geçerli rapor yok.','Consommation indisponible. Aucun rapport valide ce mois-ci.','Расход недоступен. За этот месяц нет достоверных отчётов.'],
    liveScope:[
      'تقارير اختيارية مجهولة من أجهزة المضيفين منذ تفعيل القياس. الأرقام غير موثّقة وقد لا تشمل كل الجلسات. حجم الصوت والفيديو منفصل عن فاتورة المزوّد.',
      'Anonymous, opt-in host reports since metering began. These unverified media counts may omit sessions. Provider billing is separate.',
      'Ölçüm başladığından beri yayıncıların isteğe bağlı anonim raporları. Doğrulanmamış medya verileri tüm oturumları kapsamayabilir. Sağlayıcı faturası ayrıdır.',
      'Rapports anonymes et volontaires des hôtes depuis le début du suivi. Les volumes média non vérifiés peuvent omettre des sessions. Facturation du fournisseur distincte.',
      'Добровольные анонимные отчёты ведущих с начала учёта. Данные об аудио и видео не проверены и могут охватывать не все сеансы. Счёт провайдера учитывается отдельно.'
    ],
    title:['دقائق المكالمات الشهرية','Monthly call minutes','Aylık arama dakikaları','Minutes d’appel du mois','Минуты звонков за месяц'],
    voice:['صوت','Voice','Ses','Audio','Аудио'],
    video:['فيديو','Video','Görüntü','Vidéo','Видео'],
    min:['د','min','dk','min','мин'],
    sec:['ث','s','sn','s','с'],
    connected:['مكالمات متصلة','Connected calls','Bağlanan aramalar','Appels connectés','Состоявшиеся звонки'],
    unanswered:['انتهت دون إجابة','Ended unanswered','Yanıtsız sona eren','Terminés sans réponse','Завершены без ответа'],
    reading:['القراءة','As of','Ölçüm','Relevé','Данные на'],
    previous:['قراءة سابقة','Earlier reading','Önceki ölçüm','Relevé précédent','Предыдущие данные'],
    scope:['يشمل الإجمالي كل الشركات. الدقائق من سجل المكالمات. فاتورة المزوّد منفصلة.','Totals cover all companies. Minutes come from call records. Provider billing is separate.','Toplamlar tüm şirketleri kapsar. Dakikalar arama kayıtlarından alınır. Sağlayıcı faturası ayrıdır.','Les totaux couvrent toutes les sociétés. Les minutes proviennent du journal d’appels. La facturation du fournisseur est distincte.','Итоги по всем компаниям. Минуты взяты из журнала звонков. Счёт провайдера учитывается отдельно.'],
    unavailable:['دقائق الاشتراكات غير متاحة. حدّث المكالمات للمحاولة مجددًا.','Subscription minutes unavailable. Refresh Calls to try again.','Abonelik dakikaları alınamadı. Aramaları yenileyin.','Minutes des abonnements indisponibles. Actualisez les appels.','Минуты подписок недоступны. Обновите данные звонков.'],
    detail:['استهلاك الشركات وحدودها','Company usage and limits','Şirket kullanımı ve sınırları','Consommation et plafonds par société','Расход и лимиты компаний'],
    top:['تظهر الشركات الأعلى استهلاكًا فقط','Only the highest-usage companies are listed','Yalnızca en yüksek kullanıma sahip şirketler listelendi','Seules les sociétés les plus consommatrices figurent ici','Показаны только компании с наибольшим расходом'],
    search:['ابحث ضمن الشركات المعروضة','Search listed companies','Listedeki şirketleri ara','Rechercher dans la liste','Поиск по списку компаний'],
    adjust:['إدارة الدقائق','Manage minutes','Dakikaları yönet','Gérer les minutes','Настроить лимиты'],
    none:['لا توجد شركات مطابقة','No matching companies','Eşleşen şirket yok','Aucune société correspondante','Нет подходящих компаний'],
    noPlan:['دون اشتراك','No subscription','Abonelik yok','Sans abonnement','Без подписки'],
    expired:['اشتراك منتهٍ','Expired','Süresi dolmuş','Abonnement expiré','Подписка истекла'],
    off:['المكالمات متوقفة','Calls off','Aramalar kapalı','Appels désactivés','Звонки отключены'],
    unlimited:['دون حدّ محدد','No cap set','Sınır yok','Sans plafond','Без лимита'],
    closePlans:['شركات قاربت حدّ الصوت أو الفيديو (من ٨٠٪)','Companies approaching voice or video limits (from 80%)','Ses veya video sınırına yaklaşan şirketler (%80’den itibaren)','Sociétés proches du plafond audio ou vidéo (dès 80 %)','Компании, близкие к лимиту аудио или видео (от 80 %)'],
    fullPlans:['شركات بلغت حدّ الصوت أو الفيديو','Companies at their voice or video limit','Ses veya video kotasına ulaşan şirketler','Sociétés au plafond audio ou vidéo','Компании, исчерпавшие лимит аудио или видео'],
    near:['قارب الحدّ','Near limit','Sınıra yakın','Proche du plafond','Почти исчерпано'],
    reached:['بلغ الحدّ','Limit reached','Sınıra ulaşıldı','Plafond atteint','Лимит исчерпан']
  };
  const languages=['ar','en','tr','fr','ru'];
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const timestamp=s=>typeof s==='string'&&s.length<=40&&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
  function summary(s,language){
    if(!s||![s.capturedAt,s.periodStart,s.periodEnd].every(timestamp)||
       ![s.voiceSeconds,s.videoSeconds,s.connectedCount,s.unconnectedCount,s.companyCount].every(count))return null;
    const at=Date.parse(s.capturedAt),age=Date.now()-at;
    if(age< -60000||age>120000||Date.parse(s.periodStart)>at||Date.parse(s.periodEnd)<=at||Date.now()>=Date.parse(s.periodEnd))return null;
    const lang=languages.includes(language)?language:'en',t=k=>labels[k][languages.indexOf(lang)];
    const n=new Intl.NumberFormat(lang).format;
    const duration=v=>n(Math.floor(v/60))+' '+t('min')+(v%60?' '+n(v%60)+' '+t('sec'):'');
    const alerts=[];
    if([s.nearCount,s.reachedCount].every(count)&&s.nearCount+s.reachedCount<=s.companyCount){
      if(s.reachedCount)alerts.push({priority:0,text:t('fullPlans')+' · '+n(s.reachedCount)});
      if(s.nearCount)alerts.push({priority:2,text:t('closePlans')+' · '+n(s.nearCount)});
    }
    return {title:t('title'),scope:[t('scope'),...alerts.map(x=>x.text)].join(' · '),alerts,at,fields:[
      [t('voice'),duration(s.voiceSeconds)],[t('video'),duration(s.videoSeconds)],
      [t('connected'),n(s.connectedCount)],[t('unanswered'),n(s.unconnectedCount)]
    ]};
  }
  function valid(s){
    if(!s||![s.capturedAt,s.periodStart,s.periodEnd].every(timestamp)||Date.parse(s.capturedAt)>Date.now()+60000||
       !(Date.parse(s.periodStart)<=Date.parse(s.capturedAt)&&Date.parse(s.capturedAt)<Date.parse(s.periodEnd))||
       ![s.voiceSeconds,s.videoSeconds,s.connectedCount,s.unconnectedCount,s.companyCount].every(count)||
       !Array.isArray(s.rows)||s.rows.length>100||s.rows.length>s.companyCount||
       s.truncated!==(s.companyCount>s.rows.length))return false;
    const ids=new Set();
    for(const row of s.rows){
      if(!row||typeof row.workspaceId!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(row.workspaceId)||
         ids.has(row.workspaceId.toLowerCase())||typeof row.name!=='string'||!row.name.trim()||row.name.length>200||
         ![row.voiceSeconds,row.videoSeconds].every(count)||![row.voiceLimit,row.videoLimit].every(n=>n===null||count(n))||
         ![row.enabled,row.expired,row.subscribed].every(b=>typeof b==='boolean'))return false;
      ids.add(row.workspaceId.toLowerCase());
    }
    return true;
  }
  function el(tag,cls,text,icon){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    if(icon)window.WFAdminEmoji?.mark(node,icon);
    return node;
  }
  // Public channel listings and voluntary host observations are independent.
  // Never infer traffic or session counts from the number of published channels.
  function tilawaSummary(s,language){
    const lang=languages.includes(language)?language:'en',t=k=>labels[k][languages.indexOf(lang)];
    const num=new Intl.NumberFormat(lang).format,decimal=new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format;
    const bytes=n=>{
      const power=n>=1e9?3:n>=1e6?2:n>=1e3?1:0;
      return decimal(n/1000**power)+' '+['B','KB','MB','GB'][power];
    };
    const duration=n=>num(Math.floor(n/60))+' '+t('min')+(n%60?' '+num(n%60)+' '+t('sec'):'');
    const result={title:t('live'),portal:t('portal'),note:t('liveScope'),missing:t('noLive'),fields:[],meta:''};
    if(!s||![s.capturedAt,s.periodStart,s.periodEnd].every(timestamp))return result;
    const at=Date.parse(s.capturedAt),start=Date.parse(s.periodStart),end=Date.parse(s.periodEnd),age=Date.now()-at;
    if(age< -60000||age>120000||start>at||at>=end||Date.now()>=end)return result;
    const clock=new Intl.DateTimeFormat(lang,{timeZone:'UTC',dateStyle:'short',timeStyle:'medium'}).format;
    const month=new Intl.DateTimeFormat(lang,{timeZone:'UTC',month:'long',year:'numeric'}).format;
    result.meta=month(start)+' · '+t('reading')+' '+clock(at)+' UTC';
    if(count(s.listedChannels))result.meta+=' · '+t('channels')+' '+num(s.listedChannels);
    const payload=['audioSent','audioReceived','videoSent','videoReceived'];
    if(!timestamp(s.lastReportAt)||Date.parse(s.lastReportAt)<start||Date.parse(s.lastReportAt)>at||
       ![s.sessions,s.liveSessions,s.seconds,s.videoSeconds,...payload.map(k=>s[k])].every(count)||
       !s.sessions||s.liveSessions>s.sessions)return result;
    result.meta+=' · '+t('last')+' '+clock(Date.parse(s.lastReportAt))+' UTC';
    result.fields=[
      [t('sessions'),num(s.sessions)],[t('recent'),num(s.liveSessions)],
      [t('elapsed'),duration(s.seconds)],[t('videoTime'),duration(s.videoSeconds)],
      ...payload.map(key=>[t(key),bytes(s[key])])
    ];
    return result;
  }
  function mountTilawa({host,lang}){
    const intro=tilawaSummary(null,lang),heading=el('div','su-head'),meta=el('small'),totals=el('div','su-totals');
    const unavailable=el('p','',intro.missing),portal=el('a','su-adjust',intro.portal,'download');
    portal.href='https://tilawa.wowfurniture.com.tr/';portal.rel='noopener noreferrer';
    portal.target='_blank';portal.referrerPolicy='no-referrer';
    heading.append(el('h3','',intro.title,'screen'),portal);
    unavailable.setAttribute('role','status');
    host.classList.add('su-tilawa');host.dataset.markMotion='card';host.hidden=true;
    host.append(heading,meta,unavailable,totals,el('small','',intro.note));
    return {update(sample){
      const report=tilawaSummary(sample,lang);
      host.hidden=false;meta.textContent=report.meta;meta.hidden=!report.meta;
      host.dataset.sample=report.fields.length?'reported':'missing';
      unavailable.hidden=!!report.fields.length;totals.hidden=!report.fields.length;
      totals.replaceChildren(...report.fields.map(([label,value])=>{
        const cell=el('div'),reading=el('strong','',value);reading.dir='auto';
        cell.append(el('span','',label),reading);return cell;
      }));
    }};
  }
  function mount({host,lang}){
    const locale=languages.includes(lang)?lang:'en',index=languages.indexOf(locale);
    const t=key=>labels[key][index],num=new Intl.NumberFormat(locale).format;
    const day=new Intl.DateTimeFormat(locale,{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format;
    const clock=new Intl.DateTimeFormat(locale,{timeZone:'UTC',dateStyle:'short',timeStyle:'medium'}).format;
    const duration=n=>num(Math.floor(n/60))+' '+t('min')+(n%60?' '+num(n%60)+' '+t('sec'):'');
    const normalize=s=>s.toLocaleLowerCase(locale).normalize('NFKD').replace(/[\p{M}ـ]/gu,'').trim();
    const head=el('div','su-head'),stamp=el('small'),status=el('p'),totals=el('div','su-totals');
    const details=el('details','su-detail'),toggle=el('summary','',null,'companies'),panel=el('div','su-panel');
    const note=el('small','su-note',t('scope')),search=el('input','su-search'),list=el('ul','su-list');
    const notice=el('small','su-cut'),empty=el('small','',t('none'));
    status.setAttribute('role','status');
    search.type='search';search.dir='auto';search.maxLength=100;search.autocomplete='off';
    search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    head.append(el('h3','',t('title'),'phone'),stamp);
    panel.append(notice,search,list,empty);details.append(toggle,panel);
    host.classList.add('sub-usage');host.dataset.markMotion='card';host.hidden=true;
    host.append(head,status,totals,note,details);
    let disposed=false,sample=null,signature='';
    const cells=new Map();
    for(const key of ['voice','video','connected','unanswered']){
      const cell=el('div'),value=el('strong');
      value.dataset.total=key;
      cell.append(el('span','',t(key)),value);totals.append(cell);cells.set(key,value);
    }
    function meter(row,key){
      const used=row[key+'Seconds'],cap=row[key+'Limit'],box=el('div','su-meter');
      const output=duration(used)+' / '+(cap===null?t('unlimited'):num(cap)+' '+t('min'));
      box.append(el('span','',t(key)),el('bdi','',output));
      if(cap>0){
        const ratio=used/(cap*60),track=el('div','su-track');
        track.setAttribute('aria-hidden','true');track.style.setProperty('--su-ratio',Math.min(1,ratio));box.append(track);
        if(ratio>=.8){
          box.dataset.alert=ratio>=1?'reached':'near';
          box.append(el('small','',t(box.dataset.alert),'warning'));
        }
      }
      return box;
    }
    function company(row){
      const item=el('li'),name=el('div','su-name'),action=el('a','su-adjust',t('adjust'),'sliders');
      const title=row.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,'').trim();
      name.append(el('bdi','',title),el('bdi','',row.workspaceId.slice(-8)));
      if(!row.subscribed||row.expired)name.append(el('small','',t(row.subscribed?'expired':'noPlan')));
      if(!row.enabled)name.append(el('small','',t('off')));
      action.href='#company/'+row.workspaceId+'/usage';
      action.setAttribute('aria-label',[t('adjust'),title,row.workspaceId.slice(-8)].join(' · '));
      item.append(name,meter(row,'voice'),meter(row,'video'),action);
      return item;
    }
    function show(){
      if(!sample||!details.open||disposed)return;
      const query=normalize(search.value);
      const rows=sample.rows.filter(r=>!query||normalize(r.name+' '+r.workspaceId).includes(query));
      const next=JSON.stringify(rows);
      if(next===signature)return;
      const previous=list.contains(document.activeElement)?document.activeElement.hash:'';
      signature=next;list.replaceChildren(...rows.map(company));empty.hidden=!!rows.length;
      if(previous)([...list.querySelectorAll('a')].find(a=>a.hash===previous)||search).focus({preventScroll:true});
    }
    search.oninput=show;
    details.ontoggle=()=>{
      if(details.open&&!disposed){show();window.WFNavigationMotion?.reveal?.(panel);}
      else{list.replaceChildren();signature='';}
    };
    function update(data){
      if(disposed)return;
      host.hidden=false;
      sample=valid(data)?data:null;
      totals.hidden=note.hidden=!sample;
      details.hidden=!sample?.rows.length;
      if(!sample){
        host.dataset.sample='missing';status.textContent=t('unavailable');
        stamp.textContent=signature=search.value=toggle.textContent=notice.textContent='';
        details.open=false;list.replaceChildren();
        for(const value of cells.values())value.textContent='';
        return;
      }
      const at=Date.parse(sample.capturedAt),age=Date.now()-at;
      const older=age>120000||Date.now()>=Date.parse(sample.periodEnd);
      host.dataset.sample=older?'previous':'ready';status.textContent='';
      // The API's upper boundary is exclusive, including for December → January.
      stamp.textContent=day(Date.parse(sample.periodStart))+' – '+day(Date.parse(sample.periodEnd)-1)+' · '+
        t(older?'previous':'reading')+' '+clock(at)+' UTC';
      cells.get('voice').textContent=duration(sample.voiceSeconds);
      cells.get('video').textContent=duration(sample.videoSeconds);
      cells.get('connected').textContent=num(sample.connectedCount);
      cells.get('unanswered').textContent=num(sample.unconnectedCount);
      toggle.textContent=t('detail')+' · '+num(sample.companyCount);
      notice.hidden=!sample.truncated;
      notice.textContent=sample.truncated?t('top')+' · '+num(sample.rows.length)+' / '+num(sample.companyCount):'';
      if(!sample.rows.length){list.replaceChildren();signature=search.value='';details.open=false;}
      show();
    }
    totals.hidden=note.hidden=details.hidden=true;
    return Object.freeze({update,dispose(){
      disposed=true;sample=null;signature='';search.oninput=details.ontoggle=null;host.replaceChildren();
    }});
  }
  window.WFSubscriptionUsage=Object.freeze({mount,summary,tilawaSummary,mountTilawa});
})();
