import {factoryStations} from './bedroom-factory-route.mjs?v=595';
import {assessFactoryPart} from './bedroom-factory-fit.mjs?v=595';
import {validFactoryStationOrder} from './bedroom-factory-profile.mjs?v=591';

// Only assigned equipment counts. A suggested machine is not proof of
// inventory. A nominal envelope check never validates tooling or fixturing.
export function equipmentReview(stage,cards){
  const models=factoryStations[stage.id].models??[];
  const boards=cards.filter(card=>card.cut);
  if(!models.length||!boards.length)return {status:'na',suggestion:''};
  const assess=machine=>boards.map(c=>assessFactoryPart(stage.id,machine,c).status);
  if(!stage.machine.trim())return {
    status:'missing',
    suggestion:stage.mode==='external'?'':models.find(name=>assess(name).every(s=>s==='within'))??''
  };
  const results=assess(stage.machine);
  return {status:results.includes('outside')?'outside':results.includes('unverified')?'unverified':'within',suggestion:''};
}
export function lineReviewCount(profile,byStation){
  return profile.stations.filter(s=>!['na','within'].includes(equipmentReview(s,byStation.get(s.id)).status)).length;
}

// Each workshop has a private draft until Save. Saving one workshop is one
// validated write through factoryProfileStore, including when creating a copy.
export function openFactorySetup({dialog,store,profile,profileName,byStation,stationLabel,t,button,el,icon,option,motion,onSave,trigger}){
  const doc=dialog.ownerDocument;
  const drafts=store.list().map(p=>({...p,name:profileName(p)}));
  let draft=drafts.find(p=>p.id===profile.id);
  if(!draft)throw Error('factoryUnknown');
  const sheet=el('dialog',undefined,'wf-factory-line'),header=el('header'),title=el('h3',t('lineSetup'));
  title.id='wf-factory-setup-title';sheet.setAttribute('aria-labelledby',title.id);sheet.dataset.factoryLine='';
  const close=button(t('close'),()=>sheet.close(),'close');close.dataset.factoryLineClose='';
  header.append(title,close);
  const profiles=el('select'),name=el('input'),shop=el('div',undefined,'wf-factory-line-shop');
  profiles.dataset.lineProfile='';profiles.setAttribute('aria-label',t('workshop'));
  profiles.append(...drafts.map(p=>option(p.id,p.name)),option('',t('copyLine')));profiles.value=profile.id;
  name.dataset.lineName='';name.maxLength=80;name.placeholder=t('name');name.setAttribute('aria-label',t('name'));
  shop.append(profiles,name);
  const notice=el('output'),list=el('ol'),footer=el('footer'),error=el('output');
  notice.setAttribute('role','status');error.setAttribute('role','alert');
  const save=button(t('saveLine'),()=>{
    try{
      if(!draft.name.trim()){name.focus();throw Error('factoryName');}
      const id=draft.id||Array.from(doc.defaultView.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      const saved=store.save({...draft,id});
      onSave(saved);sheet.close();
    }catch{error.textContent=t('error');}
  },'quality');
  save.dataset.lineSave='';
  const suggested=new WeakSet();
  const suggest=button(t('fillMachines'),()=>{
    for(const stage of draft.stations){
      const {suggestion}=equipmentReview(stage,byStation.get(stage.id));
      if(suggestion){stage.machine=suggestion;suggested.add(stage);}
    }
    render();
  },'settings');suggest.dataset.lineSuggest='';
  footer.append(suggest,save);
  const scroll=el('section');scroll.append(shop,notice,list);
  sheet.append(header,scroll,error,footer);
  const copies=new Map();
  profiles.addEventListener('change',()=>{
    if(profiles.value)draft=drafts.find(p=>p.id===profiles.value);
    else if(draft.id){
      if(!copies.has(draft.id))copies.set(draft.id,{id:'',name:'',stations:draft.stations.map(stage=>{
        const copy={...stage};
        if(suggested.has(stage))suggested.add(copy);
        return copy;
      })});
      draft=copies.get(draft.id);
    }
    render();if(!draft.id)name.focus();
  });
  name.addEventListener('input',()=>{draft.name=name.value;error.textContent='';});
  const reviews=new Map();
  function updateSummary(){
    const states=Array.from(reviews.values());
    const pending=states.filter(r=>!['na','within'].includes(r.status)).length;
    notice.textContent=pending?t('lineReview')+' · '+pending:t('nominal');
    suggest.disabled=!states.some(r=>r.suggestion);
    error.textContent='';
  }
  function move(index,delta){
    const next=draft.stations.slice(),other=index+delta;
    [next[index],next[other]]=[next[other],next[index]];
    if(!validFactoryStationOrder(next))return;
    draft.stations=next;render();
    const row=list.children[other];
    row.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    row.scrollIntoView({block:'nearest',behavior:'instant'});
    motion.play(row,{opacity:[.66,1],transform:['translateY('+(-delta*10)+'px)','translateY(0)']},{duration:230});
  }
  function row(stage,index){
    const {id}=stage,models=factoryStations[id].models??[],label=stationLabel(id);
    const li=el('li'),heading=el('div'),badge=el('small'),mode=el('span'),machine=el('select'),input=el('input');
    li.dataset.lineStation=id;heading.append(icon(id),el('strong',(index+1)+' · '+label),badge);
    li.append(heading);
    if(index>=2&&index<=4){
      for(const delta of [-1,1]){
        const key=delta<0?'earlier':'later',b=button(t(key),()=>move(index,delta),delta<0?'up':'down');
        b.disabled=index+delta<2||index+delta>4;b.title=t(key);b.dataset.lineMove=String(delta);
        b.setAttribute('aria-label',t(key)+' · '+label);heading.append(b);
      }
    }
    mode.dataset.lineMode=id;mode.setAttribute('role','group');mode.setAttribute('aria-label',t('mode')+' · '+label);
    for(const location of ['in-house','external']){
      const external=location==='external';
      const b=button(t(external?'outsideCard':'localCard'),()=>{
        if(stage.mode===location)return;
        if(external&&suggested.delete(stage)){stage.machine='';machine.value='';}
        stage.mode=location;review();
        motion.play(b.querySelector('svg'),{transform:['scale(.78)','scale(1)'],opacity:[.6,1]},{duration:210});
      },external?'truck':'overview');
      b.dataset.location=location;b.title=t(external?'external':'internal');
      b.setAttribute('aria-label',b.title+' · '+label);mode.append(b);
    }
    machine.dataset.lineMachine=id;machine.setAttribute('aria-label',t('machine')+' · '+label);
    machine.append(option('',t('autoMode')),...models.map(m=>option(m,m)),option('__custom',t('custom')));
    machine.value=models.includes(stage.machine)?stage.machine:stage.machine?'__custom':'';
    input.dataset.lineCustom=id;input.maxLength=120;input.placeholder=t('machine');
    input.setAttribute('aria-label',t('custom')+' · '+label);input.dir='auto';
    input.value=machine.value==='__custom'?stage.machine:'';
    li.append(mode);if(models.length)li.append(machine);li.append(input);
    function review(){
      const result=equipmentReview(stage,byStation.get(id));
      reviews.set(id,result);li.dataset.lineStatus=result.status;
      for(const b of mode.children)b.setAttribute('aria-pressed',String(b.dataset.location===stage.mode));
      machine.options[0].textContent=t(stage.mode==='external'?'unassigned':'autoMode');
      li.toggleAttribute('data-line-variant',machine.value.length>15);
      input.hidden=!!models.length&&machine.value!=='__custom';
      badge.textContent=suggested.has(stage)?t('proposed'):result.status==='na'?(byStation.get(id).length?'':t('unused')):
        result.status==='within'?t('fits'):result.status==='missing'?t('unassigned'):
        result.status==='outside'?t('tooLarge'):t('review');
      badge.hidden=!badge.textContent;
      updateSummary();
    }
    machine.addEventListener('change',()=>{
      suggested.delete(stage);stage.machine=machine.value==='__custom'?input.value:machine.value;
      review();if(!input.hidden)input.focus();
    });
    input.addEventListener('input',()=>{stage.machine=input.value;review();});
    review();return li;
  }
  function render(){
    reviews.clear();name.value=draft.name;
    list.replaceChildren(...draft.stations.map(row));
  }
  render();dialog.append(sheet);
  sheet.addEventListener('close',()=>{
    sheet.remove();if(dialog.open)trigger.focus({preventScroll:true});
  },{once:true});
  sheet.showModal();profiles.focus({preventScroll:true});
  motion.play(sheet,{opacity:[.7,1],transform:['translateY(10px)','translateY(0)']},{duration:240});
  return sheet;
}
