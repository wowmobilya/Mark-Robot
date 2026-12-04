const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const core=require('../daily-tasks-core.js');
const file=path.join(__dirname,'../daily-tasks.js');
const createController=fs.existsSync(file)?require(file):null;
class Element{
  constructor(tag='div',document){
    this.tagName=tag;this.document=document;this.children=[];this.dataset={};this.attributes={};this.events={};
    this.value='';this.hidden=false;this.isConnected=true;this.open=false;
  }
  set textContent(value){this.text=String(value);this.children=[];}get textContent(){return(this.text||'')+this.children.map(node=>node.textContent||'').join(' ');}
  append(...children){this.children.push(...children);}replaceChildren(...children){this.text='';this.children=[];this.append(...children);}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(type,fn){(this.events[type]||=([])).push(fn);}
  async fire(type){
    const event={type,target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
    await Promise.all((this.events[type]||[]).map(fn=>fn(event)));return event;
  }
  focus(){if(this.document)this.document.activeElement=this;}
  showModal(){this.open=true;}
  close(){this.open=false;queueMicrotask(()=>this.fire('close'));}
}
const descendants=node=>[node,...node.children.flatMap(descendants)];
function fixture(overrides={}){
  assert.equal(typeof createController,'function');
  const state={settings:{companyName:'WOW'},invoices:[{id:'i1',invNo:'W-42',companyName:'İpek',items:[{qty:2}],grandTotal:100}],companies:[{id:'c1',name:'İpek'}],products:[{id:'p1',name:'Oak table',stock:5}]};
  let stored=structuredClone(state.settings),writes=0,reads=0,fail=false,lang='en',id=0;const pages=new Map(),listeners=new Map(),events=[];
  const document={createElement:tag=>new Element(tag,document),createElementNS:(_ns,tag)=>new Element(tag,document)};
  const root={document,crypto:{randomUUID:()=>`task-${++id}`},
    wfReadRaw:async()=>{reads++;return structuredClone(stored);},wfWriteBatch:async operations=>{writes++;if(fail)throw Error('storage full');const op=operations[0];assert.equal(op.store,'settings');stored=op.merge(stored,op.value);return[structuredClone(stored)];},
    CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},
    addEventListener(type,handler){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(handler);},
    dispatchEvent(event){events.push(event);for(const handler of listeners.get(event.type)||[])handler(event);},
    WFOperations:{state:()=>state,locale:()=>lang,register(definition){const page={body:new Element(),actions:new Element(),definition};pages.set(definition.id,page);return page;},
      open(route){root.whenOpened=pages.get(route)?.definition.onEnter();return !!root.whenOpened;}}};
  Object.assign(root,overrides);
  const api=createController(root,core),page=pages.get('daily-tasks');
  const all=()=>[...descendants(page.body),...descendants(page.actions)];
  const find=(name,value)=>all().find(node=>node.dataset[name]===value);
  const byClass=name=>all().find(node=>node.className?.split(' ').includes(name));
  return{api,state,page,root,find,byClass,set fail(value){fail=value;},get writes(){return writes;},get reads(){return reads;},events,stored:()=>stored,setLang(value){lang=value;page.definition.onLanguage();},external(intent){stored=core.mergeChange(stored,intent);}};
}

test('task editor saves only after a committed transaction and uses an explicit existing invoice reference',async()=>{
  const f=fixture(),before=structuredClone({invoices:f.state.invoices,companies:f.state.companies,products:f.state.products});
  await f.find('wfTaskAction','add').fire('click');
  const title=f.find('wfTaskField','title');title.value='Recheck missing table labels';await title.fire('input');
  const kind=f.find('wfTaskField','referenceKind');kind.value='invoice';await kind.fire('change');
  const reference=f.find('wfTaskField','reference');reference.value='i1';await reference.fire('change');
  f.fail=true;await f.find('wfTaskAction','save').fire('click');assert.equal(f.api.getEntries().length,0);assert.equal(title.value,'Recheck missing table labels');
  assert.match(f.page.body.textContent,/saved|save/i);
  f.fail=false;await f.find('wfTaskAction','save').fire('click');
  const row=f.api.getEntries()[0];assert.equal(row.title,'Recheck missing table labels');assert.deepEqual(row.reference,{kind:'invoice',id:'i1',label:'W-42 · İpek'});
  assert.deepEqual({invoices:f.state.invoices,companies:f.state.companies,products:f.state.products},before);
});

test('task completion and confirmed deletion operate on their captured task IDs',async()=>{
  const f=fixture();await f.find('wfTaskAction','add').fire('click');
  const title=f.find('wfTaskField','title');title.value='Verify package';await title.fire('input');await f.find('wfTaskAction','save').fire('click');
  await f.find('wfTaskAction','complete').fire('click');assert.equal(f.api.getEntries()[0].status,'done');
  const filter=f.find('wfTaskFilter','status');filter.value='all';await filter.fire('change');
  await f.find('wfTaskAction','delete').fire('click');assert.equal(f.api.getEntries().length,1);
  await f.find('wfTaskAction','confirmDelete').fire('click');assert.equal(f.api.getEntries().length,0);
});

test('task duplication opens a separate draft and leaves the original date and reminder alone',async()=>{
  const f=fixture();
  f.external({type:'create',at:'2026-12-06T09:00:00.000Z',task:{id:'source',title:'Measure the new frame',notes:'Check both sides',priority:'high',dueDate:'2099-12-10',dueTime:'10:00',remind:true}});
  await f.api.refresh();
  await f.find('wfTaskAction','duplicate').fire('click');
  assert.equal(f.writes,0);
  assert.equal(f.find('wfTaskField','title').value,'Measure the new frame');
  assert.equal(f.find('wfTaskField','notes').value,'Check both sides');
  assert.equal(f.find('wfTaskField','dueDate').value,'');
  assert.equal(f.find('wfTaskField','remind').checked,false);
  await f.find('wfTaskAction','save').fire('click');
  const rows=f.api.getEntries();
  assert.equal(rows.length,2);
  assert.equal(rows.find(row=>row.id==='source').remind,true);
  assert.equal(rows.find(row=>row.id!=='source').remind,false);
});

test('selection can move the displayed work together and complete only the chosen row',async()=>{
  const f=fixture();
  for(const id of ['a','b'])f.external({type:'create',at:'2026-12-06T09:00:00.000Z',task:{id,title:id,dueDate:'2099-12-10',dueTime:'12:00'}});
  await f.api.refresh();
  await f.find('wfTaskAction','selectMode').fire('click');
  await f.find('wfTaskAction','selectVisible').fire('click');
  const action=f.find('wfTaskBatch','action');action.value='reschedule';await action.fire('change');
  const date=f.find('wfTaskBatch','date');date.value='2099-12-15';await date.fire('input');
  await f.find('wfTaskAction','batchApply').fire('click');
  assert.equal(f.writes,1);
  assert.deepEqual(f.api.getEntries().map(row=>[row.dueDate,row.dueTime]),[['2099-12-15','12:00'],['2099-12-15','12:00']]);
  await f.find('wfTaskAction','selectMode').fire('click');
  const row=f.find('wfTaskSelect','b');row.checked=true;await row.fire('change');
  await f.find('wfTaskAction','batchApply').fire('click');
  assert.equal(f.writes,2);
  assert.deepEqual(f.api.getEntries().map(row=>[row.id,row.status]),[['a','open'],['b','done']]);
});

test('copy task list sends only requested titles and times to the local clipboard',async()=>{
  const copies=[],f=fixture({navigator:{clipboard:{writeText:async text=>copies.push(text)}}});
  f.external({type:'create',at:'2026-12-06T09:00:00.000Z',task:{id:'a',title:'Check edge banding',notes:'Private notes',dueDate:'2099-12-10',dueTime:'12:00',reference:{kind:'customer',id:'secret-id',label:'Private customer'}}});
  f.external({type:'create',at:'2026-12-06T09:01:00.000Z',task:{id:'b',title:'Call supplier'}});
  await f.api.refresh();
  const link=f.find('wfTaskFilter','link');link.value='customer';await link.fire('change');
  await f.find('wfTaskAction','copyPlan').fire('click');
  assert.deepEqual(copies,['Check edge banding — 2099-12-10 12:00']);
  link.value='all';await link.fire('change');
  await f.find('wfTaskAction','selectMode').fire('click');
  const copy=f.find('wfTaskAction','copyPlan');
  assert.equal(copy.disabled,true);
  await copy.fire('click');
  assert.equal(copies.length,1);
  const selected=f.find('wfTaskSelect','b');selected.checked=true;await selected.fire('change');
  assert.equal(copy.disabled,false);
  await copy.fire('click');
  assert.deepEqual(copies,['Check edge banding — 2099-12-10 12:00','Call supplier']);
  assert.equal(f.writes,0);
});

test('a concurrent task edit is preserved and the user draft stays available for conflict review',async()=>{
  const f=fixture();await f.find('wfTaskAction','add').fire('click');
  const title=f.find('wfTaskField','title');title.value='Original';await title.fire('input');await f.find('wfTaskAction','save').fire('click');
  await f.find('wfTaskAction','edit').fire('click');title.value='My draft';await title.fire('input');
  const row=f.api.getEntries()[0];f.external({type:'update',id:row.id,expectedRevision:row.revision,patch:{title:'Another editor'},at:'2026-11-21T12:00:00.000Z'});
  await f.find('wfTaskAction','save').fire('click');
  assert.equal(f.stored().dailyTasks.items[0].title,'Another editor');assert.equal(title.value,'My draft');
  assert.match(f.page.body.textContent,/changed|latest/i);
  assert.equal(f.api.getEntries()[0].title,'Another editor');
});

test('reading, filtering, and all five languages create no tasks or storage writes',async()=>{
  const f=fixture();await f.page.definition.onEnter();
  for(const lang of ['ar','tr','en','fr','ru']){f.setLang(lang);assert(f.page.body.textContent.length>40);assert(!f.page.body.textContent.includes('undefined'));}
  const query=f.find('wfTaskFilter','query');query.value='missing';await query.fire('input');
  assert.equal(f.writes,0);assert.deepEqual(f.api.getEntries(),[]);
});

test('quick-add opens the real registered task editor in one read and saves a timed reminder explicitly',async()=>{
  const f=fixture();
  assert.equal(f.api.openNew(),true);await f.root.whenOpened;
  assert.equal(f.reads,1);
  const title=f.find('wfTaskField','title');title.value='Send packing list';await title.fire('input');
  const date=f.find('wfTaskField','dueDate'),clock=f.find('wfTaskField','dueTime'),reminder=f.find('wfTaskField','remind');
  clock.value='09:30';await clock.fire('change');assert.equal(reminder.disabled,true);
  await f.find('wfTaskAction','save').fire('click');assert.equal(f.writes,0);
  date.value='2099-03-15';await date.fire('input');assert.equal(reminder.disabled,false);
  reminder.checked=true;await reminder.fire('change');
  assert.equal(f.writes,0,'time and reminder remain a draft until the user saves');
  await f.find('wfTaskAction','save').fire('click');
  assert.equal(f.writes,1);
  const row=f.api.getEntries()[0];
  assert.deepEqual([row.dueDate,row.dueTime,row.remind],['2099-03-15','09:30',true]);
  assert.equal(f.events.filter(e=>e.type==='wf-daily-tasks-change'&&e.detail.revision===1).length,1);
});

test('native voice results require review, respect scope changes and are never persisted automatically',async()=>{
  const requests=[];
  const port={postMessage(text){requests.push(JSON.parse(text));}};
  let allowed=true,actor='worker-1';
  const access={can:()=>allowed,allow:()=>allowed,actor:()=>({id:actor})};
  const f=fixture({MarkDailyTaskSpeechPort:port,WFAccountAccess:access});
  f.setLang('ar');await f.find('wfTaskAction','add').fire('click');
  const mic=f.find('wfTaskAction','voice'),title=f.find('wfTaskField','title');
  const respond=(id,status,text)=>port.onmessage({data:JSON.stringify({id,status,text})});
  await mic.fire('click');assert.equal(requests.at(-1).action,'listen');
  let id=requests.at(-1).id;
  respond(id,'result','اتصل بالمشتري بكرا الساعة ٤ العصر');
  assert.equal(title.value,'');assert.equal(f.writes,0);
  await f.find('wfTaskAction','voiceAccept').fire('click');
  assert.equal(title.value,'اتصل بالمشتري');
  assert.equal(f.find('wfTaskField','dueTime').value,'16:00');
  assert.equal(f.writes,0);
  await mic.fire('click');id=requests.at(-1).id;
  const stale=port.onmessage;
  actor='worker-2';allowed=false;f.root.dispatchEvent({type:'wf-account-access-change'});
  assert.equal(requests.at(-1).action,'cancel');
  stale({data:JSON.stringify({id,status:'result',text:'A stale private transcript'})});
  assert(!f.page.body.textContent.includes('A stale private transcript'));
  assert.equal(f.api.openNew(),false);
  assert.deepEqual(f.api.getEntries(),[]);
  assert.equal(f.writes,0);
});

test('a silent Android voice handoff can be cancelled or retried without losing the task draft',async()=>{
  const requests=[], timers=new Map();let sequence=0;
  const port={postMessage(raw){requests.push(JSON.parse(raw));}};
  const f=fixture({MarkDailyTaskSpeechPort:port,
    setTimeout(fn,delay){timers.set(++sequence,{fn,delay});return sequence;},
    clearTimeout(id){timers.delete(id);}});
  await f.find('wfTaskAction','add').fire('click');
  const title=f.find('wfTaskField','title'),mic=f.find('wfTaskAction','voice');
  title.value='Draft before voice';await title.fire('input');
  await mic.fire('click');
  const first=requests.at(-1);
  assert.equal(first.action,'listen');
  await mic.fire('click');
  assert.deepEqual([requests.at(-1).id,requests.at(-1).action],[first.id,'cancel']);
  assert.equal(timers.size,0);
  await mic.fire('click');
  const second=requests.at(-1),stale=port.onmessage;
  port.onmessage({data:JSON.stringify({id:second.id,status:'started'})});
  await mic.fire('click');
  assert.equal(requests.at(-1).action,'stop');
  assert.equal(mic.disabled,true);
  const watchdog=[...timers.values()][0];
  assert.equal(watchdog.delay,8000);
  watchdog.fn();
  stale({data:JSON.stringify({id:second.id,status:'result',text:'Late transcript'})});
  assert.equal(mic.disabled,false);
  assert.equal(title.value,'Draft before voice');
  assert.match(f.page.body.textContent,/microphone did not respond/i);
  assert.equal(f.writes,0);
  await mic.fire('click');
  assert.equal(requests.at(-1).action,'listen');
  assert.notEqual(requests.at(-1).id,second.id);
});

test('only a committed editor choice authorizes an actor-owned reminder on the local device',async()=>{
  const approvals=[];
  let actor='worker-1';
  const f=fixture({
    WFAccountAccess:{can:()=>true,allow:()=>true,actor:()=>({id:actor})},
    WFCloud:{getSnapshot:()=>({mode:'remote',workspaceId:'work',userId:actor,sessionVersion:1})},
    WFDailyTasksReminders:{status:()=> 'ready',scope:()=> 'scope-'+actor,authorize(row,scope){approvals.push({row,scope});}}
  });
  await f.find('wfTaskAction','add').fire('click');
  const title=f.find('wfTaskField','title'),date=f.find('wfTaskField','dueDate'),clock=f.find('wfTaskField','dueTime'),
    reminder=f.find('wfTaskField','remind');
  title.value='Send records';await title.fire('input');date.value='2099-04-24';await date.fire('input');
  clock.value='18:35';await clock.fire('input');reminder.checked=true;await reminder.fire('change');
  f.fail=true;await f.find('wfTaskAction','save').fire('click');assert.equal(approvals.length,0);
  f.fail=false;await f.find('wfTaskAction','save').fire('click');
  const first=approvals[0];
  assert.equal(first.scope,'scope-worker-1');
  assert.equal(first.row.reminderOwner,'worker-1');
  assert.equal(first.row.revision,1);
  await f.page.definition.onEnter();assert.equal(approvals.length,1,'refreshing does not authorize a reminder');
  actor='worker-2';f.root.dispatchEvent({type:'wf-account-access-change'});
  await f.find('wfTaskAction','edit').fire('click');
  assert.equal(reminder.disabled,true);assert.equal(reminder.checked,false);
  title.value='Send records by mail';await title.fire('input');await f.find('wfTaskAction','save').fire('click');
  assert.equal(f.api.getEntries()[0].reminderOwner,'worker-1');
  assert.equal(approvals.length,1,'ordinary edits by another member preserve the reminder owner');
  await f.find('wfTaskAction','complete').fire('click');
  assert.equal(approvals.length,1,'status changes do not authorize a reminder');
});

test('browser dictation uses the selected language and handles errors without a write',async()=>{
  let recognizer;
  class Recognition{
    constructor(){recognizer=this;}
    start(){this.onstart();}
    stop(){this.onend();}
    abort(){this.onerror({error:'aborted'});}
  }
  const f=fixture({SpeechRecognition:Recognition});f.setLang('tr');
  await f.find('wfTaskAction','add').fire('click');
  const mic=f.find('wfTaskAction','voice'),title=f.find('wfTaskField','title');
  await mic.fire('click');assert.equal(recognizer.lang,'tr-TR');
  recognizer.onresult({resultIndex:0,results:[[{transcript:'Raporu yolla yarın saat 15:30'}]]});
  assert.equal(title.value,'');assert.equal(f.writes,0);
  await f.find('wfTaskAction','voiceAccept').fire('click');
  assert.equal(title.value,'Raporu yolla');assert.equal(f.find('wfTaskField','dueTime').value,'15:30');
  await mic.fire('click');recognizer.onerror({error:'not-allowed'});
  assert.match(f.page.body.textContent,/Mikrofona izin verin/);
  assert.equal(f.writes,0);
});

test('modal editor presents optional details on demand and guards dirty Escape while keeping controls',async()=>{
  const f=fixture(),add=f.find('wfTaskAction','add'),title=f.find('wfTaskField','title');
  const editor=f.byClass('wf-task-editor'),details=f.byClass('wf-task-details');
  assert.equal(editor.tagName,'dialog');assert.equal(editor.open,false);
  await add.fire('click');
  assert.equal(editor.open,true);assert.equal(editor.hidden,false);assert.equal(details.open,false);
  assert.equal(f.root.document.activeElement,title);
  title.value='Draft title';await title.fire('input');
  const escape=await editor.fire('cancel');
  assert.equal(escape.defaultPrevented,true);assert.equal(editor.open,true);
  assert.match(f.byClass('wf-task-dialog-notice').textContent,/has changes/);
  assert.equal(f.byClass('wf-task-notice').hidden,true);
  assert.equal(title.value,'Draft title');assert.equal(f.writes,0);
  await f.find('wfTaskAction','close').fire('click');
  assert.equal(editor.open,false);assert.equal(editor.hidden,true);assert.equal(f.root.document.activeElement,add);
  await add.fire('click');await editor.fire('cancel');
  assert.equal(editor.open,false,'pristine editor can use Escape');
});

test('native delete confirmation restores the row action and leaves the record intact on Escape',async()=>{
  const f=fixture(),add=f.find('wfTaskAction','add');
  await add.fire('click');
  const title=f.find('wfTaskField','title');title.value='Send dispatch note';await title.fire('input');
  await f.find('wfTaskAction','save').fire('click');
  const prompt=f.byClass('wf-task-delete-prompt');
  await f.find('wfTaskAction','delete').fire('click');
  assert.equal(prompt.open,true);assert.equal(prompt.tagName,'dialog');
  assert.equal(f.root.document.activeElement,f.find('wfTaskAction','keep'));
  assert.match(f.byClass('wf-task-delete-target').textContent,/Send dispatch note/);
  await prompt.fire('cancel');
  assert.equal(prompt.open,false);
  assert.equal(f.root.document.activeElement,f.find('wfTaskAction','delete'));
  assert.equal(f.api.getEntries().length,1);
  await f.find('wfTaskAction','delete').fire('click');
  await f.find('wfTaskAction','confirmDelete').fire('click');
  assert.equal(f.api.getEntries().length,0);
  assert.equal(prompt.open,false);assert.equal(f.root.document.activeElement,add);
});

test('dashboard count routes and pinned task links select the exact matching records',async()=>{
  const f=fixture(),today=core.localDay(new Date());
  for(const task of [
    {id:'now',title:'Pack order',dueDate:today},
    {id:"exact'item",title:'Pack order',dueDate:'2001-01-01'},
    {id:'finished',title:'Sent yesterday',status:'done'}
  ]) f.external({type:'create',task,at:new Date().toISOString()});
  assert.equal(f.api.openMetric('today'),true);await f.root.whenOpened;
  const todayMetric=f.find('wfTaskMetric','today');
  assert.equal(todayMetric.attributes['aria-pressed'],'true');
  assert(f.find('wfTaskId','now'));assert(!f.find('wfTaskId',"exact'item"));
  await f.api.refresh();assert.equal(f.find('wfTaskMetric','today'),todayMetric,'keep the focused metric button');
  assert.equal(f.api.openMetric('overdue'),true);await f.root.whenOpened;
  assert(f.find('wfTaskId',"exact'item"));assert(!f.find('wfTaskId','now'));
  assert.equal(f.api.openMetric('done'),true);await f.root.whenOpened;
  assert(f.find('wfTaskId','finished'));assert(!f.find('wfTaskId','now'));
  assert.equal(f.api.open("exact'item"),true);await f.root.whenOpened;
  assert(f.find('wfTaskId',"exact'item"));assert(!f.find('wfTaskId','now'));
  assert.match(f.byClass('wf-task-results-count').textContent,/Matching tasks.*1/);
  await f.find('wfTaskAction','clearSelection').fire('click');
  assert(f.find('wfTaskId','now'));assert(f.find('wfTaskId',"exact'item"));
});
