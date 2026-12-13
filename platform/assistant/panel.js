/* Ask Mark: a single, scoped, in-memory view owned by the authenticated dashboard. */
(()=>{
  'use strict';
  const writes=new Set(['enable','disable','block','allow']);
  const sections=new Set(['overview','management','activation','devices','usage','subscription','apps']);
  const clean=value=>String(value).replace(/[\u0000-\u001f\u007f\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  const normal=text=>clean(text).normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ة/g,'ه').replace(/ى/g,'ي');
  function mount({node,mark,dialog,head,explain,close,notice,box,results,options,dismiss,update,live,language,t,access}){
    const apps=window.WFPlatformApps;
    if(!access||!apps?.validated||!window.WFMarkCompanyData||!window.WFMarkApproval||!window.WFMarkLabels||!window.WFMarkUnderstand)return;
    const {request,companies,hasDraft,changed,openTool}=access;
    const lex=apps.lexicon(language),w=window.WFMarkLabels(language,lex.t,t);
    const known=window.WFPlatformCatalog.filter(a=>a.id!=='platform');
    const title=id=>{const app=known.find(a=>a.id===id);return app?lex.name(app):id;};
    const number=n=>Number.isFinite(n)?n.toLocaleString(language,{maximumFractionDigits:2}):'—';
    const time=value=>new Date(value).toLocaleTimeString(language);
    const date=value=>new Date(value).toLocaleString(language,{dateStyle:'medium',timeStyle:'short'});
    const appCount=row=>['mark','chat','showroom','accounting'].includes(row.appId)?w(row.appId)+' · '+number(row.count):'';
    const appState=row=>!row.enabled?'off':row.blockedRoles.length?'limit':'on';
    const active=()=>dialog.open&&live()&&navigator.onLine!==false;
    const data=window.WFMarkCompanyData.create({request,live:active,validateApps:apps.validated});
    const approval=window.WFMarkApproval.create({request,live:active,data,hasDraft,changed,apps});
    const make=(cls,text,click,icon)=>{
      const b=node('button',cls,text);
      if(icon)mark(b,icon);
      b.onclick=()=>{if(active()&&!approval.isBusy())click();};
      return b;
    };
    const panel=node('section','mk-panel'),bar=node('div','mk-bar'),heading=node('strong','');
    const banner=node('small','mk-live'),body=node('div','mk-body');
    const back=make('mk-back',w('back'),goBack,'undo'),refresh=make('mk-refresh','',()=>reload(),'refresh');
    refresh.title=w('refresh');refresh.setAttribute('aria-label',w('refresh'));
    banner.setAttribute('role','status');panel.hidden=true;
    bar.append(back,heading,refresh);panel.append(bar,banner,body);head.after(panel);
    const browse=make('mk-browse',w('browse'),()=>directory(0),'companies');
    box.after(browse);explain.textContent=w('explain');
    const hide=[explain,box,browse,results,options];
    let mode='',company=null,view=null,focusedApp='',review=null,serial=0,timer=0,pageOffset=0,prior=[],loading=false,source='';
    function state(label,kind='ok'){
      banner.dataset.state=kind;banner.textContent=label;
    }
    function clear(){
      clearTimeout(timer);serial++;loading=false;approval.cancel();review=null;
      back.disabled=false;refresh.disabled=false;close.disabled=false;refresh.hidden=false;
      body.removeAttribute('aria-busy');body.replaceChildren();body.scrollTop=0;
    }
    function reset(){
      clear();mode='';view=null;company=null;focusedApp='';source='';pageOffset=0;prior=[];
      panel.hidden=true;for(const el of hide)el.hidden=false;
      heading.textContent='';banner.textContent='';notice.hidden=true;
    }
    function enter(next,label){
      clear();mode=next;
      for(const el of hide)el.hidden=true;
      notice.hidden=true;panel.hidden=false;heading.textContent=label;dialog.scrollTop=0;
      back.focus({preventScroll:true});
      window.WFNavigationMotion?.reveal?.(body);
    }
    const error=()=>state(w('noData'),'warn');
    const note=(text)=>node('p','mk-note',text);
    const h=text=>node('h3','mk-title',text);
    const valid=key=>key===serial&&active()&&!panel.hidden;
    const scope=()=>{
      const n=node('div','mk-scope');
      const name=node('strong','',clean(company.name));name.dir='auto';
      const ref=node('small','',company.id);ref.dir='ltr';n.append(name,ref);
      return n;
    };
    const stat=(host,label,value,cls='mk-stat')=>{
      const el=node('div',cls);el.append(node('span','',label),node('bdi','',value));host.append(el);
    };
    function goBack(){
      if(mode==='review'||mode==='outcome')return loadCompany(company,focusedApp);
      if(mode==='usage'||mode==='app')return loadCompany(company);
      if(mode==='company'&&source==='directory')return directory(pageOffset);
      reset();update();browse.focus({preventScroll:true});
    }
    function reload(){
      if(mode==='directory')return directory(pageOffset);
      if(mode==='usage')return usage();
      if(company)return loadCompany(company,focusedApp);
    }
    async function directory(offset,filter=''){
      enter('directory',w('browse'));source='directory';company=null;view=null;focusedApp='';
      const key=serial;pageOffset=offset;refresh.disabled=true;state(w('checking'),'busy');
      try{
        const {companies:rows,total,nextOffset}=await data.list(offset);
        if(!valid(key))return;
        const label=node('label','mk-find',w('pageSearch')),query=node('input','');
        query.type='search';query.dir='auto';query.maxLength=100;query.autocomplete='off';query.value=filter;
        label.append(query);const list=node('div','mk-list'),pager=node('div','mk-pager');
        function show(){
          const text=normal(query.value);
          const visible=rows.filter(c=>normal(c.name).includes(text)||c.id.includes(text));
          list.replaceChildren();
          for(const c of visible){
            const row=make('mk-company','',()=>loadCompany(c));
            const name=node('strong','',clean(c.name));name.dir='auto';
            const status=node('small','',w(c.status)+' · '+w('accounts')+' '+number(c.accounts)+' · '+c.id.slice(-8));
            row.dataset.company=c.id;row.append(name,status);list.append(row);
          }
          if(!visible.length)list.append(note(w('noMatch')));
        }
        query.oninput=show;show();
        const prev=make('',w('prev'),()=>directory(prior.pop(),query.value));
        const next=make('',w('next'),()=>{prior.push(offset);directory(nextOffset,query.value);});
        prev.disabled=!prior.length;next.disabled=nextOffset===null;pager.append(prev,next);
        state(w('choose')+' · '+number(rows.length?offset+1:0)+'–'+number(offset+rows.length)+' / '+number(total));
        body.append(label);
        if(prior.length||nextOffset!==null)body.append(pager);
        body.append(list);
      }catch{if(valid(key))error();}
      finally{if(valid(key))refresh.disabled=false;}
    }
    function jump(section,appId){
      if(!sections.has(section))return;
      const id=company.id;
      if(!view||view.company.id!==id)return;
      const route=section==='apps'?apps.entry(id,appId):'#company/'+id+(section==='overview'?'':'/'+section);
      dismiss();location.hash=route;
    }
    const action=(section,name=section,icon='folder')=>make('',w(name),()=>jump(section),icon);
    function paintCompany(){
      const {summary:s,subscription,apps:permissions}=view;
      const stats=node('div','mk-stats');
      stat(stats,w('company'),w(company.status));
      stat(stats,w('accounts'),number(company.accounts));
      for(const k of ['registeredDevices','unclosedSessions','files'])stat(stats,w(k),number(s[k]));
      stat(stats,w('subscription'),!subscription?'—':subscription.hasSubscription?clean(subscription.planName||'—'):w('missing'));
      body.append(scope(),stats);
      if(subscription?.expiresAt)body.append(note(w('ends')+' · '+date(subscription.expiresAt)));
      if(s.lastRecordUpdate)body.append(note(w('lastRecord')+' · '+date(s.lastRecordUpdate)));
      if(company.status==='suspended')body.append(note(w('paused')));
      body.append(h(w('center')));
      if(!permissions)body.append(note(w('accessError')));
      else{
        const grid=node('div','mk-grid');
        for(const row of permissions.apps){
          const id=row.appId,status=appState(row);
          const card=make('mk-app','',()=>loadCompany(company,id));
          card.dataset.app=id;card.dataset.state=status;
          const badge=known.find(a=>a.id===id)?.icon;
          if(badge){
            const icon=node('img','');icon.alt='';icon.src=badge;icon.width=34;icon.height=34;card.append(icon);
          }
          card.append(node('strong','',title(id)),node('small','',w(status)));
          if(appCount(row))card.append(node('bdi','',appCount(row)));
          grid.append(card);
        }
        body.append(grid);
        if(!permissions.apps.length)body.append(note(w('noMatch')));
      }
      const links=node('div','mk-actions');
      links.append(make('mk-primary',w('usageNow'),usage,'chart'),action('overview','overview','eye'),
        action('subscription','subscription','plan'),action('devices','devices','screen'),action('usage','usage','chart'),
        action('activation','activation','key'),action('management','management','gear'),action('apps','apps','apps'));
      const status=company.status==='active'?'suspend':'activate';
      for(const key of ['accounts','rename',status]){
        const item=make('',w(key),()=>{
          if(!view)return;
          const selected=view.company;dismiss();openTool(selected,key);
        },key==='accounts'?'people':key==='rename'?'edit':'shield');
        item.dataset.tool=key;links.append(item);
      }
      body.append(h(w('openTools')),links);
    }
    function paintApp(){
      const row=view.apps?.apps.find(r=>r.appId===focusedApp);
      body.append(scope());
      if(!row){body.append(note(view.apps?w('unlinked'):w('accessError')));return;}
      const status=appState(row),stats=node('div','mk-stats');
      stat(stats,w('status'),w(status));
      if(appCount(row))stat(stats,w(focusedApp),number(row.count));
      stat(stats,w('revision'),number(row.revision));
      stat(stats,w('covered'),company.status==='active'&&row.enabled?number(apps.roles.reduce((sum,r)=>sum+(row.blockedRoles.includes(r)?0:view.apps.roles[r]??0),0)):'—');
      body.append(stats);
      const editable=company.status==='active'&&!hasDraft(company.id,focusedApp);
      if(!editable)body.append(note(w(company.status==='active'?'pending':'paused')));
      const actions=node('div','mk-actions');
      const firstUse=!row.enabled&&row.revision===0&&!row.blockedRoles.length;
      if(firstUse)body.append(note(w('firstUse')));
      const op=row.enabled?'disable':'enable';
      if(editable&&!firstUse)actions.append(make('mk-primary',w(op),()=>propose(op),row.enabled?'stop':'check'));
      actions.append(make('',w('draftTools'),()=>jump('apps',focusedApp),'gear'));
      body.append(actions,h(w('roleScope')),note(w('roleNote')));
      const grid=node('div','mk-roles');
      for(const role of apps.roles){
        const allowed=!firstUse&&!row.blockedRoles.includes(role),cmd=allowed?'block':'allow';
        const b=make('mk-role','',()=>propose(cmd,role));
        b.dataset.role=role;b.disabled=!editable||!row.enabled;b.setAttribute('aria-pressed',String(allowed));
        b.append(node('strong','',w(role)+' · '+number(view.apps.roles[role]??0)),node('small','',w(allowed?'allowed':'denied')+(b.disabled?'':' · '+w(cmd))));
        grid.append(b);
      }
      body.append(grid);
      if(row.history.length){
        body.append(h(w('history')));
        for(const entry of row.history)body.append(note(date(entry.at)+' · '+w(appState(entry))));
      }
    }
    async function loadCompany(selected,app='',command=null){
      company=selected;focusedApp=app;view=null;
      enter(app?'app':'company',app?title(app):w('company'));
      await read(false,command);
    }
    async function read(auto=false,command=null){
      if(loading||!active()||!company)return;
      const key=serial,id=company.id;
      clearTimeout(timer);loading=true;refresh.disabled=true;
      state(w('checking'),'busy');body.setAttribute('aria-busy','true');
      try{
        const fresh=await data.read(id);
        if(!valid(key))return;
        const changedName=company.name!==fresh.company.name;
        const pos=auto?body.scrollTop:0,idx=[...body.querySelectorAll('button')].indexOf(document.activeElement);
        const focused=idx>=0?document.activeElement:null;
        view=fresh;company=fresh.company;
        if(command&&writes.has(command.kind)&&!changedName&&command.companyIds[0]===id&&command.appIds[0]===focusedApp){
          return propose(command.kind,command.role);
        }
        body.replaceChildren();
        if(focusedApp)paintApp();else paintCompany();
        if(changedName)body.prepend(note(w('conflict')));
        const checked=focusedApp?fresh.apps?.checkedAt:fresh.checkedAt;
        state([fresh.partial?t('partial'):w('recorded'),checked&&time(checked),w('auto')].filter(Boolean).join(' · '),fresh.partial?'warn':'ok');
        if(focused){
          const btn=[...body.querySelectorAll('button')][idx];
          (btn&&btn.textContent===focused.textContent?btn:back).focus({preventScroll:true});
        }
        body.scrollTop=pos;
        if(command?.kind==='navigate'&&sections.has(command.section)&&!changedName){
          return jump(command.section,command.section==='apps'?focusedApp:'');
        }
        if(command?.topic==='usage'&&!changedName)return usage();
      }catch{if(valid(key)){view=null;body.replaceChildren(scope());error();}}
      finally{
        if(valid(key)){
          body.removeAttribute('aria-busy');loading=false;refresh.disabled=false;
          timer=setTimeout(()=>{if(valid(key))void read(true);},30000);
        }
      }
    }
    async function usage(){
      enter('usage',w('usageNow'));
      async function load(){
        if(!active())return;
        const key=serial;refresh.disabled=true;state(w('checking'),'busy');
        try{
          const d=await data.limits(company.id);
          if(!valid(key))return;
          const stats=node('div','mk-stats'),actions=node('div','mk-actions');
          const bytes=value=>{
            if(value==null)return '—';
            const [scale,unit]=value>=1e9?[1e9,'GB']:value>=1e6?[1e6,'MB']:value>=1e3?[1e3,'KB']:[1,'B'];
            return number(value/scale)+'\u00a0'+unit;
          };
          for(const [k,cap,fmt] of [['usedVoiceMinutes','effectiveVoiceMinutes',number],['usedVideoMinutes','effectiveVideoMinutes',number],
            ['usedDevices','effectiveDeviceLimit',number],['usedBytes','effectiveStorageBytes',bytes]]){
            stat(stats,w(k),'');
            const numberLine=stats.lastChild.lastChild;
            numberLine.dir='ltr';
            numberLine.append(node('bdi','',fmt(d[k])),' / ',node('bdi','',fmt(d[cap])));
          }
          actions.append(action('usage','usage','chart'),action('subscription','subscription','plan'));
          body.replaceChildren(scope(),note(w('cycle')),stats,actions);
          state(w('received')+' · '+time(d.receivedAt)+' · '+w('auto'));
        }catch{if(valid(key)){body.replaceChildren(scope());error();}}
        finally{if(valid(key)){refresh.disabled=false;timer=setTimeout(()=>{if(valid(key))void load();},30000);}}
      }
      await load();
    }
    function propose(command,role){
      enter('review',w('save'));
      refresh.hidden=true;
      const r=approval.plan(view,focusedApp,command,role);
      body.append(scope(),h(title(focusedApp)));
      if(r.problem){
        state(w(r.problem),'warn');refresh.hidden=false;
        const links=node('div','mk-actions');links.append(make('',w('draftTools'),()=>jump('apps',focusedApp),'gear'));
        body.append(links);return;
      }
      review=r;const key=serial;
      const list=items=>items.map(w).join(language==='ar'?'، ':', ');
      const describe=s=>!s.enabled?w('off'):s.blockedRoles.length?w('limit')+' · '+w('blocked')+' '+list(s.blockedRoles):w('on')+' · '+w('allRoles');
      const compare=node('div','mk-compare');
      for(const k of ['before','after']){
        const box=node('div','');box.append(node('span','',w(k)),node('b','',describe(r[k])));compare.append(box);
      }
      const actionLabel=w(command)+(role?' · '+w(role):'');
      body.append(note(actionLabel),compare,note(w('changedBy')+' · '+list(r.impact)),
        note(w('changed')+' · '+number(r.counts.reduce((a,b)=>a+b,0))),note(w('online')),note(w('shared')));
      const actions=node('div','mk-decide'),cancel=make('',w('cancel'),goBack,'undo');
      const ok=make('mk-primary',w('confirmAction'),async()=>{
        if(!valid(key)||review!==r||ok.disabled)return;
        clearTimeout(timer);review=null;
        cancel.disabled=ok.disabled=back.disabled=close.disabled=true;
        state(w('sending'),'busy');
        const result=await approval.approve(r);
        if(!valid(key))return;
        enter('outcome',title(focusedApp));
        const saved=['saved','verifiedAfter'].includes(result);
        state(w(result),saved?'ok':'warn');
        const links=node('div','mk-actions');
        links.append(make('mk-primary',w('refresh'),()=>loadCompany(company,focusedApp),'refresh'),make('',w('draftTools'),()=>jump('apps',focusedApp),'gear'));
        body.append(scope(),note(actionLabel),links);
      },'check');
      actions.append(cancel,ok);body.append(actions);
      state(w('notSent')+' · '+time(view.apps.checkedAt));
      timer=setTimeout(()=>{
        if(valid(key)&&review===r){approval.cancel();ok.disabled=true;refresh.hidden=false;state(w('expiredReview'),'warn');}
      },60000);
    }
    const routes=[
      ['newCompany','companies','companies',/إضافة شركة|اضافه شركه|انش[اأ]ء شرك[ةه]|شركة جديدة|add company|new company|şirket ekle|ajouter une société|добавить компанию/iu],
      ['announcement','support','mail',/تعميم|[إا]علان|announcement|duyuru|annonce|объявление/iu],
      ['alerts','settings','bell',/تنبيهات|[اإ]شعارات|notifications?|bildirim|уведомления/iu],
      ['account','settings','key',/تسجيل الخروج|كلمة المرور|sign out|logout|password|çıkış|déconnexion|выход/iu],
      ['billing','settings','calendar',/فاتور[ةه] الاستضاف[ةه]|فواتير|موعد الدفع|billing|fatura|facturation|счета/iu],
      ['device','settings','gear',/المظهر|اللغه|اللغة|الوضع الليلي|theme|language|görünüm|langue|язык/iu]
    ];
    function suggest(text){
      if(!text)return [];
      const command=window.WFMarkUnderstand.parse(text,{companies,apps:known});
      const direct=routes.find(row=>row[3].test(text));
      const extra=direct?[{key:direct[0],id:direct[1],icon:direct[2],label:w(direct[0]),detail:w('tryAction')}]:[];
      if(command.kind==='none')return extra;
      const choice=command.companyIds.length===1&&companies.find(c=>c.id===command.companyIds[0]);
      const app=command.appIds.length===1?command.appIds[0]:'';
      const specific=choice&&command.kind!=='unclear';
      const label=specific?[clean(choice.name),app&&title(app)].filter(Boolean).join(' · '):w('browse');
      const detail=!specific?w('clarify'):writes.has(command.kind)?w('save')+' · '+w(command.kind):w(command.section||command.topic||'overview');
      return [...extra,{key:'readCompany',id:'companies',icon:'companies',label,detail,command}];
    }
    async function select(command,question){
      // Directory names may collide after transliteration. Resolve the current server
      // directory on demand before preparing any write, with bounded paging.
      if(writes.has(command.kind)||command.search){
        enter('resolve',w('browse'));refresh.hidden=true;
        state(w('checking'),'busy');
        const key=serial;
        try{
          let offset=0,total=null;
          const all=new Map();
          for(let page=0;page<4;page++){
            const result=await data.list(offset);
            if(!valid(key))return;
            if(total!==null&&result.total!==total)break;
            total=result.total;
            for(const c of result.companies)all.set(c.id,c);
            offset=result.nextOffset;
            if(offset===null)break;
          }
          if(!valid(key))return;
          if(offset!==null||total!==all.size)return directory(0,command.search||'');
          const verified=window.WFMarkUnderstand.parse(question,{companies:[...all.values()],apps:known});
          const id=verified.companyIds[0];
          if(verified.companyIds.length!==1||!all.has(id)||verified.kind==='unclear'||
            command.companyIds.length&&command.companyIds[0]!==id)return directory(0,command.search||'');
          if(writes.has(command.kind)){
            if(command.kind!==verified.kind||command.appIds[0]!==verified.appIds[0]||command.role!==verified.role)return directory(0);
            return loadCompany(all.get(id),verified.appIds[0],verified);
          }
          // A previously unresolved request may open a report, never a change.
          return loadCompany(all.get(id),verified.appIds[0]||'');
        }catch{if(valid(key))error();return;}
      }
      const choice=command.companyIds.length===1&&companies.find(c=>c.id===command.companyIds[0]);
      if(!choice||command.kind==='unclear')return directory(0,command.search||'');
      return loadCompany(choice,command.appIds[0]||'',command);
    }
    dialog.addEventListener('cancel',event=>{if(approval.isBusy())event.preventDefault();});
    return {suggest,select,active:()=>!panel.hidden,busy:approval.isBusy,reset};
  }
  window.WFMarkPanel=Object.freeze({mount});
})();
