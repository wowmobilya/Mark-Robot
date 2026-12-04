/* Personal work planning stored independently from invoices, stock and accounting. */
(function(root,factory){
  'use strict';const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.WFDailyTasksCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const field='dailyTasks',limits=Object.freeze({maxTasks:1000});
  const statuses=['open','done','cancelled'],priorities=['low','normal','high'];
  const own=(value,key)=>Object.prototype.hasOwnProperty.call(value||{},key);
  const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const integer=value=>Number.isSafeInteger(value)&&value>=0;
  function text(value,max){const result=typeof value==='string'?value:'';if(result.length>max)throw Error('INVALID_TEXT');return result;}
  function identity(value){const id=String(value??'').trim();if(!id||id.length>200)throw Error('INVALID_ID');return id;}
  function timestamp(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))throw Error('INVALID_DATE');return new Date(value).toISOString();}
  function day(value){
    if(value==null||value==='')return '';
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('INVALID_DATE');
    const date=new Date(value+'T00:00:00.000Z');
    if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error('INVALID_DATE');return value;
  }
  function time(value){
    if(value==null||value==='')return '';
    if(typeof value!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value))throw Error('INVALID_TIME');
    return value;
  }
  function localDueAt(row){
    try{
      const date=day(row?.dueDate),clock=time(row?.dueTime);
      if(!date||!clock)return null;
      const [year,month,dayOfMonth]=date.split('-').map(Number),[hour,minute]=clock.split(':').map(Number);
      const local=new Date(date+'T'+clock+':00');
      if(local.getFullYear()!==year||local.getMonth()!==month-1||local.getDate()!==dayOfMonth||
         local.getHours()!==hour||local.getMinutes()!==minute)return null;
      return local.getTime();
    }catch(_){return null;}
  }
  function reference(value){
    if(value==null||value==='')return null;
    if(!object(value)||!['invoice','product','customer'].includes(value.kind))throw Error('INVALID_REFERENCE');
    return {kind:value.kind,id:identity(value.id),label:text(value.label,600)||identity(value.id)};
  }
  function clean(value){
    const title=text(value.title,160).trim();if(!title)throw Error('INVALID_TITLE');
    const priority=value.priority??'normal',status=value.status??'open';
    if(!priorities.includes(priority))throw Error('INVALID_PRIORITY');if(!statuses.includes(status))throw Error('INVALID_STATUS');
    const dueDate=day(value.dueDate),dueTime=time(value.dueTime),remind=value.remind??false;
    if(dueTime&&!dueDate)throw Error('DATE_FOR_TIME');
    if(typeof remind!=='boolean'||(remind&&(!dueDate||!dueTime)))throw Error('INVALID_REMINDER');
    if(value.reminderOwner!=null&&typeof value.reminderOwner!=='string')throw Error('INVALID_REMINDER');
    const reminderOwner=remind&&value.reminderOwner?identity(value.reminderOwner):'';
    return {title,notes:text(value.notes??'',2000),priority,dueDate,dueTime,remind,reminderOwner,status,reference:reference(value.reference)};
  }
  function data(settings){
    if(!own(settings,field))return {version:1,revision:0,items:[]};
    const saved=settings[field];
    if(!object(saved)||saved.version!==1||!integer(saved.revision)||!Array.isArray(saved.items)||
      saved.items.some(row=>!object(row)||typeof row.id!=='string'||!row.id||!integer(row.revision)||row.revision<1||!statuses.includes(row.status)||!priorities.includes(row.priority)||
        (own(row,'dueTime')&&typeof row.dueTime!=='string')||(own(row,'remind')&&typeof row.remind!=='boolean')||
        (own(row,'reminderOwner')&&typeof row.reminderOwner!=='string'))||
      new Set(saved.items.map(row=>row.id)).size!==saved.items.length)throw Error('INVALID_TASKS');
    return saved;
  }
  function frozen(row){
    return Object.freeze({...row,dueTime:row.dueTime??'',remind:row.remind??false,reminderOwner:row.reminderOwner??'',
      reference:row.reference?Object.freeze({...row.reference}):null});
  }
  function batchRows(items,intent,at){
    if(!['complete','reopen','reschedule'].includes(intent.action)||!Array.isArray(intent.items)||
      !intent.items.length||intent.items.length>100)throw Error('INVALID_BATCH');
    const targets=new Map();
    for(const row of intent.items){
      if(!row?.id||targets.has(row.id)||!integer(row.expectedRevision))throw Error('INVALID_BATCH');
      targets.set(row.id,row.expectedRevision);
    }
    const nextDate=intent.action==='reschedule'?day(intent.dueDate):null;
    if(nextDate==='')throw Error('INVALID_DATE');
    let found=0,changed=false;
    const next=items.map(row=>{
      if(!targets.has(row.id))return row;
      found++;
      if(row.revision!==targets.get(row.id))throw Error('TASK_CHANGED');
      if(intent.action==='reschedule'){
        if(row.status!=='open')throw Error('TASK_BATCH_STATUS');
        if(row.remind)throw Error('TASK_BATCH_REMINDER');
        if(row.dueDate===nextDate)return row;
        if(row.dueTime&&localDueAt({...row,dueDate:nextDate})===null)throw Error('INVALID_TIME');
      }
      const status=intent.action==='complete'?'done':intent.action==='reopen'?'open':row.status;
      if(intent.action==='complete'&&row.status!=='open')return row;
      if(intent.action==='reopen'&&status===row.status)return row;
      changed=true;
      return frozen({...row,status,dueDate:nextDate??row.dueDate,updatedAt:at,revision:row.revision+1});
    });
    if(found!==targets.size)throw Error('MISSING_TASK');
    return changed?next:null;
  }
  function mergeChange(stored,intent,policy=limits){
    const settings=object(stored)?stored:{id:'main'},before=data(settings),at=timestamp(intent?.at);
    let items=before.items.slice();
    if(intent.type==='batch'){
      items=batchRows(items,intent,at);
      if(!items)return settings;
    }else if(intent.type==='create'){
      if(items.length>=policy.maxTasks)throw Error('TASK_CAPACITY');
      const id=identity(intent.task?.id);if(items.some(row=>row.id===id))throw Error('ID_COLLISION');
      items.push(frozen({id,...clean(intent.task),createdAt:at,updatedAt:at,revision:1}));
    }else if(intent.type==='update'||intent.type==='delete'){
      const index=items.findIndex(row=>row.id===intent.id);if(index<0)throw Error('MISSING_TASK');
      const previous=items[index];if(previous.revision!==intent.expectedRevision)throw Error('TASK_CHANGED');
      if(intent.type==='delete')items.splice(index,1);
      else{
        if(!object(intent.patch))throw Error('INVALID_PATCH');
        const patch=Object.fromEntries(['title','notes','priority','dueDate','dueTime','remind','reminderOwner','status','reference'].filter(key=>own(intent.patch,key)).map(key=>[key,intent.patch[key]]));
        const prior=frozen(previous),values=clean({...prior,...patch});
        if(Object.keys(values).every(key=>JSON.stringify(values[key])===JSON.stringify(prior[key])))return settings;
        items[index]=frozen({...previous,...values,updatedAt:at,revision:previous.revision+1});
      }
    }else throw Error('INVALID_ACTION');
    return {...settings,id:'main',[field]:{version:1,revision:before.revision+1,items}};
  }
  async function commit(intent,{writeBatch,publish}){
    const [settings]=await writeBatch([{store:'settings',type:'merge',id:'main',value:intent,merge:mergeChange}]);
    const saved=data(settings);await publish?.(saved);
    const row=saved.items.find(item=>item.id===(intent.type==='create'?intent.task.id:intent.id));return row?frozen(row):null;
  }
  const dateWords={
    ar:/\s+(اليوم|بكرا|بكرة|غد(?:اً?|ًا))(?:\s+(?:الساعة|ساعة)\s*([0-9]{1,2})(?::([0-9]{2}))?(?:\s+(صباحا|صباحًا|مساء|مساءً|مساءا|العصر|الصبح|الليل|بعد الظهر))?)?$/u,
    en:/\s+(today|tomorrow)(?:\s+at\s+([0-9]{1,2})(?::([0-9]{2}))?(?:\s*(am|pm))?)?$/iu,
    tr:/\s+(bugün|yarın)(?:\s+saat\s+([0-9]{1,2})(?::([0-9]{2}))?)?$/iu,
    fr:/\s+(aujourd['’]hui|demain)(?:\s+à\s+([0-9]{1,2})(?:[:h]([0-9]{2})|h)?)?$/iu,
    ru:/\s+(сегодня|завтра)(?:\s+в\s+([0-9]{1,2})(?::([0-9]{2}))?)?$/iu
  };
  const todayWords=new Set(['اليوم','today','bugün',"aujourd'hui",'aujourd’hui','сегодня']);
  const eveningWords=new Set(['pm','مساء','مساءً','مساءا','العصر','الليل','بعد الظهر']);
  function localDay(date){
    return [String(date.getFullYear()).padStart(4,'0'),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }
  function parseDictation(transcript,locale,now=new Date()){
    const spoken=String(transcript??'').trim().slice(0,1000);
    const plain={title:spoken.slice(0,160).trim(),dueDate:'',dueTime:''};
    const normalized=spoken.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit<='٩'?0x660:0x6f0)))
      .replace(/[.!؟?،]+$/u,'').replace(/\s/g,' ');
    const match=dateWords[locale]?.exec(normalized);
    if(!match||match.index===0||!Number.isFinite(now.getTime()))return plain;
    const [,word,hourText,minuteText,period]=match;
    let clock='';
    if(hourText!==undefined){
      let hour=Number(hourText);const minute=Number(minuteText??0);
      if(period){
        if(hour<1||hour>12)return plain;
        hour=hour%12+(eveningWords.has(period.toLowerCase())?12:0);
      }else if((locale==='ar'||locale==='en')&&hour>=1&&hour<=12&&(!minuteText||hourText.length!==2||!hourText.startsWith('0')))return plain;
      if(hour>23||minute>59)return plain;
      clock=String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
    }
    const date=new Date(now);
    if(!todayWords.has(word.toLowerCase()))date.setDate(date.getDate()+1);
    const title=spoken.slice(0,match.index).trim().replace(/[,،:;]+$/u,'').trim().slice(0,160);
    return title?{title,dueDate:localDay(date),dueTime:clock}:plain;
  }
  function isOverdue(row,today,now){
    if(!row?.dueDate||!today)return false;
    if(row.dueDate<today)return true;
    const deadline=row.dueDate===today&&Number.isFinite(now)?localDueAt(row):null;
    return deadline!==null&&deadline<=now;
  }
  const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
  function weekEnd(today){
    const date=new Date(today+'T00:00:00.000Z');
    if(!Number.isFinite(date.getTime()))return '';
    date.setUTCDate(date.getUTCDate()+6);
    return date.toISOString().slice(0,10);
  }
  const earliest=(a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||
    (a.dueTime||'24:00').localeCompare(b.dueTime||'24:00');
  const priority=(a,b)=>priorities.indexOf(b.priority)-priorities.indexOf(a.priority);
  const created=(a,b)=>String(a.createdAt).localeCompare(String(b.createdAt));
  function compareTasks(a,b,sort,today,now){
    const openFirst=Number(b.status==='open')-Number(a.status==='open');
    if(openFirst)return openFirst;
    if(sort==='earliest')return earliest(a,b)||priority(a,b)||a.id.localeCompare(b.id);
    if(sort==='newest')return created(b,a)||a.id.localeCompare(b.id);
    if(sort==='smart'){
      const rank=row=>{
        if(row.status!=='open')return 4;
        if(isOverdue(row,today,now))return 0;
        if(row.dueDate===today)return 1;
        return row.priority==='high'?2:3;
      };
      return rank(a)-rank(b)||earliest(a,b)||priority(a,b)||a.id.localeCompare(b.id);
    }
    return priority(a,b)||earliest(a,b)||created(a,b)||a.id.localeCompare(b.id);
  }
  function filter(settings,options={}){
    const query=normalize(options.query),today=options.today||'',lastDay=options.due==='week'?weekEnd(today):'';
    return data(settings).items.filter(row=>(!options.status||options.status==='all'||row.status===options.status)&&
      (!options.priority||options.priority==='all'||row.priority===options.priority)&&
      (!options.link||options.link==='all'||(options.link==='none'?!row.reference:row.reference?.kind===options.link))&&
      (!query||normalize([row.title,row.notes,row.reference?.label].join(' ')).includes(query))&&
      (!options.due||options.due==='all'||(options.due==='today'?row.status==='open'&&row.dueDate===today:
        options.due==='overdue'?row.status==='open'&&row.dueDate&&isOverdue(row,today,options.now):
        options.due==='week'?row.status==='open'&&!!row.dueDate&&!!lastDay&&row.dueDate>=today&&row.dueDate<=lastDay:
        options.due==='upcoming'?row.status==='open'&&row.dueDate>today:options.due==='none'?!row.dueDate:false)))
      .sort((a,b)=>compareTasks(a,b,options.sort,today,options.now)).map(frozen);
  }
  function summary(settings,today,now){
    const result={total:0,open:0,done:0,cancelled:0,today:0,overdue:0};
    for(const row of data(settings).items){result.total++;result[row.status]++;if(row.status==='open'&&row.dueDate){if(row.dueDate===today)result.today++;if(isOverdue(row,today,now))result.overdue++;}}
    return result;
  }
  return {field,limits,data,day,time,localDay,localDueAt,parseDictation,isOverdue,mergeChange,commit,filter,summary};
});
