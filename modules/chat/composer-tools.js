/* Edits the current textarea through the existing draft lifecycle. */
(function(root){
  'use strict';
  if(root.WFChatComposerTools)return;

  const languages=['en','ar','tr','fr','ru'];
  const words={
    title:['Draft tools','أدوات الكتابة','Taslak araçları','Outils de brouillon','Инструменты черновика'],
    scope:['Apply to','تطبيق على','Uygulama alanı','Appliquer à','Применить к'],
    selection:['Selected text','النص المحدد','Seçili metin','Texte sélectionné','Выделенный текст'],
    draft:['Entire draft','المسودة كاملة','Tüm taslak','Brouillon entier','Весь черновик'],
    chars:['Length / limit','الطول / الحد','Uzunluk / sınır','Longueur / limite','Длина / лимит'],
    count:['Words','الكلمات','Kelime','Mots','Слова'],
    left:['Remaining','المتبقي','Kalan','Restant','Осталось'],
    trim:['Trim edges','إزالة الفراغ من الأطراف','Kenar boşluklarını sil','Retirer les espaces aux extrémités','Убрать пробелы по краям'],
    compact:['Compress blank lines','تقليل الأسطر الفارغة','Boş satırları azalt','Réduire les lignes vides','Сократить пустые строки'],
    bullets:['Bullet list','قائمة نقطية','Madde işaretli liste','Liste à puces','Маркированный список'],
    numbers:['Numbered list','قائمة مرقّمة','Numaralı liste','Liste numérotée','Нумерованный список'],
    checklist:['Checklist','قائمة مهام','Kontrol listesi','Liste de tâches','Список задач'],
    quote:['Quote lines','اقتباس الأسطر','Satırları alıntıla','Citer les lignes','Цитировать строки'],
    upper:['Uppercase','أحرف كبيرة','Büyük harf','Majuscules','В верхний регистр'],
    lower:['Lowercase','أحرف صغيرة','Küçük harf','Minuscules','В нижний регистр'],
    line:['Insert line break','إضافة سطر جديد','Satır sonu ekle','Insérer un saut de ligne','Вставить перенос строки'],
    clear:['Clear text','مسح النص','Metni temizle','Effacer le texte','Очистить текст'],
    undo:['Undo last action','التراجع عن آخر إجراء','Son işlemi geri al','Annuler la dernière action','Отменить последнее действие'],
    done:['Done','تم','Bitti','Terminé','Готово'],
    applied:['Draft updated','تم تعديل المسودة','Taslak güncellendi','Brouillon mis à jour','Черновик изменён'],
    undone:['Draft restored','تم استرجاع المسودة','Taslak geri yüklendi','Brouillon restauré','Черновик восстановлен'],
    same:['No change needed','النص كما هو','Değişiklik gerekmedi','Aucun changement requis','Изменения не нужны'],
    tooLong:['This edit would exceed the draft limit','هذا التعديل يتجاوز حد الرسالة','Bu düzenleme taslak sınırını aşar','Cette modification dépasserait la limite du brouillon','Изменение превысит лимит черновика'],
    changed:['The draft changed. Select the text again','تغيّرت المسودة. حدّد النص مرة أخرى','Taslak değişti. Metni yeniden seçin','Le brouillon a changé. Sélectionnez de nouveau le texte','Черновик изменился. Выделите текст снова']
  };
  const actions=['trim','compact','bullets','numbers','checklist','quote','upper','lower','line','clear'];
  const mark=/^(\s*)(?:\d+[.)]\s+|[-*•]\s+(?:\[[ xX]\]\s+)?|>\s+)/u;

  function list(text,action){
    let count=0;
    return text.split('\n').map(line=>{
      if(!line.trim())return line;
      const index=++count;
      if(action==='checklist'&&/^\s*[-*•]\s+\[[ xX]\]\s+/u.test(line))return line;
      const [indent]=line.match(/^\s*/u);
      const content=line.replace(mark,'$1').slice(indent.length);
      const prefix=action==='bullets'?'• ':action==='numbers'?index+'. ':action==='checklist'?'- [ ] ': '> ';
      return indent+prefix+content;
    }).join('\n');
  }

  function changeCase(text,start,end,language,upper){
    const convert=value=>upper?value.toLocaleUpperCase(language):value.toLocaleLowerCase(language);
    let result='',cursor=start;
    // The match comes from the complete draft, including tokens crossing a selection boundary.
    for(const token of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>]+|@[\p{L}\p{N}_.-]+/giu)){
      const low=token.index,high=low+token[0].length;
      if(high<=start)continue;
      if(low>=end)break;
      result+=convert(text.slice(cursor,Math.max(cursor,low)));
      result+=text.slice(Math.max(start,low),Math.min(high,end));
      cursor=Math.min(high,end);
    }
    return result+convert(text.slice(cursor,end));
  }

  function create({draft,lang,dialog,scope,allowed}){
    const doc=draft.ownerDocument;
    const language=()=>{
      const value=lang();
      return languages.includes(value)?value:'en';
    };
    const t=key=>words[key][languages.indexOf(language())];
    const active=()=>draft.isConnected&&allowed()&&!draft.disabled&&!draft.hidden&&!doc.hidden;
    let panel=null, serial=0;

    function node(tag,name,key){
      const element=doc.createElement(tag);
      if(name)element.className=name;
      if(key)element.textContent=t(key);
      return element;
    }

    function open(){
      if(!active()||panel?.open)return false;
      const room=scope();
      if(!room)return false;
      const checkpoint=()=>{
        const {value,selectionStart,selectionEnd,selectionDirection}=draft;
        return {value,start:selectionStart,end:selectionEnd,direction:selectionDirection};
      };
      let state=checkpoint(), undo=null, selected=state.start!==state.end;
      const {d,body}=dialog(t('title'));
      panel=d;
      const limit=()=>draft.maxLength>=0?draft.maxLength:Infinity;
      const valid=()=>panel===d&&d.open&&scope()===room&&active();
      const wrap=node('div','wf-draft-tools');
      const selector=node('fieldset','wf-draft-scope');
      selector.append(node('legend',null,'scope'));
      const radioName='wf-draft-scope-'+ ++serial;
      const radios={};
      for(const key of ['selection','draft']){
        const option=node('label');
        const choice=node('input');
        choice.type='radio';choice.name=radioName;choice.value=key;
        option.append(choice,node('span',null,key));selector.append(option);
        radios[key]=choice;
        choice.addEventListener('change',()=>{selected=key==='selection';notice.textContent='';refresh();});
      }
      const stats=node('dl','wf-draft-stats');
      const outputs={};
      for(const key of ['chars','count','left']){
        const stat=node('div');
        outputs[key]=node('dd');
        stat.append(node('dt',null,key),outputs[key]);
        stats.append(stat);
      }
      const commands=node('div','wf-draft-actions');
      const buttons={};
      for(const key of actions){
        const button=node('button',null,key);
        button.type='button';button.dataset.draftAction=key;
        button.addEventListener('click',()=>apply(key));
        buttons[key]=button;commands.append(button);
      }
      const notice=node('p','wf-draft-notice');
      notice.setAttribute('role','status');
      const footer=node('div','wf-draft-footer');
      const done=node('button','wf-collab-primary','done');
      const restore=node('button',null,'undo');
      restore.type=done.type='button';
      restore.dataset.draftAction='undo';
      done.dataset.draftAction='done';
      restore.addEventListener('click',rollback);
      done.addEventListener('click',()=>finish(true));
      footer.append(restore,done);
      wrap.append(selector,stats,commands,notice,footer);
      body.append(wrap);

      function range(){
        return selected?[state.start,state.end]:[0,state.value.length];
      }
      function refresh(){
        const [start,end]=range(),text=state.value.slice(start,end), langCode=language();
        const format=new Intl.NumberFormat(langCode,{numberingSystem:'latn'});
        const words=typeof Intl.Segmenter==='function'
          ? Array.from(new Intl.Segmenter(langCode,{granularity:'word'}).segment(text)).filter(part=>part.isWordLike).length
          : (text.match(/[\p{L}\p{N}]+/gu)||[]).length;
        radios.selection.disabled=state.start===state.end;
        radios.selection.checked=selected&&!radios.selection.disabled;
        radios.draft.checked=!radios.selection.checked;
        outputs.chars.textContent=format.format(state.value.length)+(Number.isFinite(limit())?' / '+format.format(limit()):'');
        outputs.count.textContent=format.format(words);
        outputs.left.textContent=Number.isFinite(limit())?format.format(Math.max(0,limit()-state.value.length)):'—';
        for(const key of actions)buttons[key].disabled=key!=='line'&&!text.length;
        restore.disabled=!undo;
      }

      function check(){
        if(!valid()){finish(false);return false;}
        if(draft.value===state.value)return true;
        state=checkpoint();selected=state.start!==state.end;undo=null;
        notice.textContent=t('changed');refresh();return false;
      }

      function apply(key){
        if(!check())return;
        let [start,end]=range(), replacement=state.value.slice(start,end);
        switch(key){
          case 'trim': replacement=replacement.trim();break;
          case 'compact': replacement=replacement.replace(/\n(?:[^\S\r\n]*\n){2,}/gu,'\n\n');break;
          case 'upper':
          case 'lower': replacement=changeCase(state.value,start,end,language(),key==='upper');break;
          case 'clear': replacement='';break;
          case 'line': start=end=state.end;replacement='\n';break;
          default: replacement=list(replacement,key);
        }
        const value=state.value.slice(0,start)+replacement+state.value.slice(end);
        if(value.length>limit()){notice.textContent=t('tooLong');return;}
        if(value===state.value){notice.textContent=t('same');return;}
        undo={state,selected};
        draft.setRangeText(replacement,start,end,selected&&replacement&&key!=='line'?'select':'end');
        state=checkpoint();selected=selected&&state.start!==state.end;
        draft.dispatchEvent(new Event('input',{bubbles:true}));
        notice.textContent=t('applied');refresh();
      }

      function rollback(){
        if(!check()||!undo)return;
        const previous=undo;
        undo=null;
        const {value,start,end,direction}=previous.state;
        if(value.length>limit()){notice.textContent=t('tooLong');refresh();return;}
        draft.setRangeText(value,0,draft.value.length,'end');
        draft.setSelectionRange(start,end,direction);
        state=checkpoint();selected=previous.selected;
        draft.dispatchEvent(new Event('input',{bubbles:true}));
        notice.textContent=t('undone');refresh();
      }

      function finish(focus){
        if(panel!==d)return;
        const restoreFocus=focus&&valid();
        d.close();
        if(restoreFocus&&scope()===room&&active()&&!root.WFChat?.needsFieldTap?.())draft.focus({preventScroll:true});
      }
      d.addEventListener('close',()=>{
        // No draft history survives a closed dialog or a room switch.
        if(panel===d)panel=null;
        state=null;undo=null;
      },{once:true});
      refresh();
      (selected?radios.selection:radios.draft).focus({preventScroll:true});
      return true;
    }

    function shortcut(event){
      if(event.isComposing||event.repeat||!(event.ctrlKey||event.metaKey)||event.altKey||!event.shiftKey||event.code!=='KeyE')return;
      if(open())event.preventDefault();
    }
    function close(){
      const previous=panel;
      panel=null;
      if(previous?.open)previous.close();
    }
    draft.addEventListener('keydown',shortcut);
    return {label:()=>t('title'),open,close,dispose(){
      draft.removeEventListener('keydown',shortcut);
      close();
    }};
  }

  root.WFChatComposerTools=Object.freeze({create});
})(typeof window==='undefined'?globalThis:window);
