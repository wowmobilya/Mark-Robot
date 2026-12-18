/* Composer catalog, independent of the server's fixed reaction allowlist. */
(function(root){
  'use strict';
  const position=['ar','en','tr','fr','ru'];
  const categories=[
    ['recent','🕘','الأخيرة','Recent','Son kullanılanlar','Récents','Недавние'],
    ['Smileys & Emotion','😀','الوجوه والمشاعر','Smileys and emotion','Yüzler ve duygular','Visages et émotions','Лица и эмоции'],
    ['People & Body','👋','الأشخاص والإشارات','People and body','İnsanlar ve beden','Personnes et gestes','Люди и жесты'],
    ['Animals & Nature','🐱','الحيوانات والطبيعة','Animals and nature','Hayvanlar ve doğa','Animaux et nature','Животные и природа'],
    ['Food & Drink','🍎','الطعام والشراب','Food and drink','Yiyecek ve içecek','Nourriture et boissons','Еда и напитки'],
    ['Travel & Places','🚗','السفر والأماكن','Travel and places','Seyahat ve yerler','Voyages et lieux','Путешествия и места'],
    ['Activities','⚽','الأنشطة','Activities','Etkinlikler','Activités','Занятия'],
    ['Objects','💡','الأشياء','Objects','Nesneler','Objets','Предметы'],
    ['Symbols','💟','الرموز','Symbols','Semboller','Symboles','Символы'],
    ['Flags','🚩','الأعلام','Flags','Bayraklar','Drapeaux','Флаги']
  ];
  const words={
    search:['ابحث بالإيموجي أو باسمه بالإنجليزية','Search by emoji or English name','Emoji veya İngilizce adıyla ara','Chercher un emoji ou son nom anglais','Поиск по эмодзи или английскому названию'],
    categories:['مجموعات الإيموجي','Emoji categories','Emoji kategorileri','Catégories d’emojis','Категории эмодзи'],
    common:['إيموجي شائعة','Common emoji','Yaygın emojiler','Emojis courants','Популярные эмодзи'],
    results:['نتائج البحث','Search results','Arama sonuçları','Résultats de recherche','Результаты поиска'],
    empty:['لا يوجد إيموجي مطابق.','No matching emoji.','Eşleşen emoji yok.','Aucun emoji trouvé.','Эмодзи не найдены.'],
    failed:['تعذّر تحميل المجموعة الكاملة.','The full catalog could not load.','Tam katalog yüklenemedi.','Le catalogue complet n’a pas pu être chargé.','Не удалось загрузить полный каталог.'],
    retry:['أعد المحاولة','Retry','Yeniden dene','Réessayer','Повторить'],
    prev:['السابق','Previous','Önceki','Précédent','Назад'],
    next:['التالي','Next','Sonraki','Suivant','Далее']
  };
  const catalogURL=new URL('emoji-data-18.json',root.document.currentScript?.src||new URL('/modules/chat/emoji-picker.js',root.location.href));
  const histories=new WeakMap(),perPage=54;
  let catalogRequest;
  const normalized=value=>value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replaceAll('ı','i');

  function loadCatalog(){
    if(!catalogRequest){
      const controller=new AbortController(),timer=root.setTimeout(()=>controller.abort(),8000);
      catalogRequest=root.fetch(catalogURL,{credentials:'same-origin',cache:'force-cache',signal:controller.signal}).then(async response=>{
        if(!response.ok)throw Error('EMOJI_UNAVAILABLE');
        const source=await response.text();
        if(source.length>280000)throw Error('INVALID_EMOJI_CATALOG');
        const data=JSON.parse(source);
        if(data?.version!=='18.0')throw Error('INVALID_EMOJI_CATALOG');
        const groups=new Map(),names=new Map(),all=[];
        for(const [key] of categories.slice(1)){
          const entries=data.groups?.[key];
          if(!Array.isArray(entries)||!entries.length)throw Error('INVALID_EMOJI_CATALOG');
          const items=entries.map(pair=>{
            if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||typeof pair[1]!=='string'||
               !pair[0]||pair[0].length>40||!pair[1]||pair[1].length>250)throw Error('INVALID_EMOJI_CATALOG');
            const [value,name]=pair,row={value,name,search:normalized(name)+' '+normalized(value)};
            names.set(value,name);all.push(row);return row;
          });
          groups.set(key,items);
        }
        if(all.length!==3963||names.size!==all.length)throw Error('INVALID_EMOJI_CATALOG');
        return {groups,names,all};
      }).finally(()=>root.clearTimeout(timer)).catch(error=>{catalogRequest=null;throw error;});
    }
    return catalogRequest;
  }

  function attach({group,menu,summary,owner,fallback,locale,insert,stickers}){
    const doc=menu.ownerDocument,lang=Math.max(0,position.indexOf(locale));
    const t=key=>words[key][lang];
    const create=(tag,className,text)=>{
      const node=doc.createElement(tag);
      if(className)node.className=className;
      if(text)node.textContent=text;
      return node;
    };
    const button=(text,action)=>{
      const node=create('button','',text);node.type='button';node.onclick=action;return node;
    };
    const recent=histories.get(owner)||[];
    histories.set(owner,recent);
    let showPack,state,active='recent',page=0,requesting=false,catalog,failed=false;

    function render(){
      if(!state)return;
      const {search,choices,label,grid,pager,previous,next,number,status,retry}=state;
      search.disabled=!catalog;choices.hidden=!catalog;
      const query=normalized(search.value.trim()).split(/\s+/u).filter(Boolean);
      for(const [node,key] of state.categories)node.setAttribute('aria-pressed',String(!query.length&&key===active));
      const recentValues=[...new Set([...recent,...fallback])];
      let items,title;
      if(query.length){
        title=t('results');items=catalog?.all.filter(item=>query.every(term=>item.search.includes(term)))||[];
      }else if(active==='recent'||!catalog){
        title=recent.length?categories[0][lang+2]:t('common');
        items=recentValues.map(value=>({value,name:catalog?.names.get(value)||value}));
      }else{
        title=categories.find(([key])=>key===active)[lang+2];items=catalog.groups.get(active);
      }
      const pages=Math.max(1,Math.ceil(items.length/perPage));
      page=Math.min(page,pages-1);
      label.textContent=title;
      const cells=items.slice(page*perPage,(page+1)*perPage).map(({value,name})=>{
        const node=button(value,()=>{
          if(!insert(value))return;
          const index=recent.indexOf(value);
          if(index!==-1)recent.splice(index,1);
          recent.unshift(value);if(recent.length>24)recent.pop();
        });
        node.setAttribute('aria-label',name);
        if(value==='🇸🇾'){
          const image=create('img');image.src='/assets/country-flags/sy.svg';image.alt='';image.width=28;image.height=21;
          node.replaceChildren(image);
        }
        node.title=name;node.dataset.emoji=value;
        return node;
      });
      grid.replaceChildren(...cells);
      grid.scrollTop=0;
      pager.hidden=pages<=1;
      previous.disabled=page===0;next.disabled=page===pages-1;
      number.textContent=new Intl.NumberFormat(locale,{numberingSystem:'latn'}).format(page+1)+' / '+new Intl.NumberFormat(locale,{numberingSystem:'latn'}).format(pages);
      status.hidden=!failed&&items.length>0;
      status.textContent=failed?t('failed'):items.length?'':t('empty');
      retry.hidden=!failed;
    }
    async function fetchCatalog(){
      if(catalog||requesting)return;
      failed=false;requesting=true;render();
      try{catalog=await loadCatalog();}
      catch(_){failed=true;}
      finally{
        requesting=false;
        if(group.isConnected&&group.open)render();
      }
    }
    function initialize(){
      const search=create('input','wf-chat-emoji-search');search.type='search';search.maxLength=96;search.dir='auto';
      search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
      search.oninput=()=>{page=0;render();};
      search.onkeydown=event=>{if(event.key==='Enter')event.preventDefault();};
      const choices=create('div','wf-chat-emoji-categories');
      choices.setAttribute('role','group');choices.setAttribute('aria-label',t('categories'));
      const buttons=categories.map(([key,icon,...translations])=>{
        const node=button(icon,()=>{search.value='';active=key;page=0;render();});
        node.setAttribute('aria-label',translations[lang]);node.title=translations[lang];choices.append(node);return [node,key];
      });
      const label=create('div','wf-chat-emoji-label'),grid=create('div','wf-chat-emoji-grid');
      const labelId=root.crypto.randomUUID();label.id='wf-emoji-'+labelId;
      grid.setAttribute('role','group');grid.setAttribute('aria-labelledby',label.id);
      const pager=create('div','wf-chat-emoji-pager'),number=create('span','');
      number.dir='ltr';number.setAttribute('aria-live','polite');
      const step=amount=>{
        page+=amount;render();
        const target=amount>0?next:previous;
        if(target.disabled)(amount>0?previous:next).focus();else target.focus();
      };
      const previous=button(t('prev'),()=>step(-1)),next=button(t('next'),()=>step(1));
      pager.append(previous,number,next);
      const status=create('p','wf-chat-emoji-status');status.setAttribute('role','status');
      const retry=button(t('retry'),fetchCatalog);
      retry.className='wf-chat-emoji-retry';
      menu.onclick=null;
      menu.dataset.catalog='';
      menu.replaceChildren(search,choices,label,grid,pager,status,retry);
      if(stickers)showPack=root.WFChatStickers?.attach({menu,group,summary,locale,...stickers,loadEmoji:()=>{render();void fetchCatalog();}});
      state={search,choices,label,grid,pager,previous,next,number,status,retry,categories:buttons};
    }
    if(stickers?.trigger){
      const trigger=stickers.trigger;
      // Keep focus within the same picker when the user switches tools by touch.
      trigger.addEventListener('pointerdown',e=>{if(group.open)e.preventDefault();});
      trigger.onclick=()=>{
        if(!trigger.isConnected||summary.getAttribute('aria-disabled')==='true')return;
        if(group.open&&menu.hasAttribute('data-stickers')){group.open=false;trigger.focus({preventScroll:true});return;}
        if(!state)initialize();
        group.open=true;
        showPack?.();
      };
    }
    group.addEventListener('toggle',()=>{
      if(!group.open)return;
      if(!state)initialize();
      if(!menu.hasAttribute('data-stickers')){render();void fetchCatalog();}
    });
  }
  root.WFChatEmojiPicker=Object.freeze({attach});
})(globalThis);
