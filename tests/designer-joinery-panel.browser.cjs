'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://joinery-panel.test',entry='/mark-designer/web/index.html';

async function open(t,{width=390,height=844,scheme='light',init,intercept=()=>false,host=false,boards=true}={}){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},colorScheme:scheme,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{
    // A static host has no workshop API. The page probes it once, then works on the device.
    if(message.type()==='error'&&!/\/api\/jobs$/.test(message.location().url))errors.push(message.text()+' '+message.location().url);
  });
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/host')return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="ar"><script>
      WFCloud={getSnapshot:()=>({workspaceId:'w1',userId:'u1'})};WFCad={canOpen:()=>true};</script><body><iframe src="${entry}" style="width:100%;height:95vh"></iframe></body></html>`});
    if(await intercept(route,url))return;
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  if(init)await page.addInitScript(init);
  await page.goto(origin+(host?'/host':entry));
  const frame=host?await (await page.waitForSelector('iframe')).contentFrame():page.mainFrame();
  await frame.waitForSelector('.studio-ready');
  if(boards)await frame.waitForSelector('#boardPick option:nth-child(2)',{state:'attached'});
  return {page,frame,errors};
}
async function set(frame,values){
  await frame.evaluate(values=>{for(const [id,value] of Object.entries(values)){const field=document.getElementById(id);field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));}},values);
}
const cabinet=(joint,extra={})=>({family:'cabinet',width:800,depth:400,height:900,thickness:18,joint,...extra});
const settled=(frame,holes)=>frame.waitForFunction(count=>document.querySelectorAll('.joinery-stats dd bdi')[2]?.textContent===String(count),holes);
const holes=frame=>frame.evaluate(()=>model().joinery.bores.length);

test('the panel reports the fresh plan and draws each part from its own bores',async t=>{
  const {page,frame,errors}=await open(t);
  await set(frame,cabinet('minifix'));
  const count=await holes(frame);assert.ok(count>0);await settled(frame,count);
  const plan=await frame.evaluate(()=>{const m=model();return {joinery:m.joinery,parts:m.parts};});
  const stats=await page.locator('.joinery-stats dd bdi').allTextContents();
  assert.equal(Number(stats[0]),Number(plan.joinery.weight.total_kg.toFixed(1)));
  assert.equal(Number(stats[1]),plan.joinery.hardware.reduce((n,h)=>n+h.quantity,0));
  assert.equal(await page.locator('.part-row').count(),plan.parts.length);
  for(const part of plan.parts){
    const row=page.locator('.part-row').filter({hasText:part.id});
    await row.click();
    assert.equal(await row.getAttribute('aria-expanded'),'true');
    const mine=plan.joinery.bores.filter(b=>b.part===part.id),main=part.plane==='xz'?'bottom':'top',w=Math.max(...part.outline.map(p=>p[0]));
    const drawn=await page.locator('.part-view').evaluateAll(views=>views.map(view=>[...view.querySelectorAll('.sheet-hole')].map(c=>[c.dataset.bore,+c.getAttribute('cx'),+c.getAttribute('r')])));
    const expect=face=>mine.filter(b=>b.face!=='edge'&&(b.face===face||b.through)).map(b=>[b.id,face===main?b.u:w-b.u,b.diameter/2]).sort();
    assert.deepEqual(drawn[0].sort(),expect(main),part.id+' main face');
    const other=expect(main==='top'?'bottom':'top');
    assert.deepEqual((drawn[1]||[]).sort(),other,part.id+' opposite face is mirrored');
    assert.equal(await page.locator('.bore-pick').count(),mine.length+mine.filter(b=>b.through&&b.face!=='edge').length);
  }
  await page.locator('.bore-pick').first().click();
  assert.ok(await page.locator('.sheet-mark').count()>=1); // an edge bore is marked in both face views
  assert.equal(await frame.evaluate(()=>document.activeElement.className),'bore-pick');
  await page.locator('.part-show').click();
  assert.equal(await page.locator('#explode').evaluate(n=>n.valueAsNumber>=45),true);
  assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
});

test('an xz part is drawn from its front, with u to the right',async t=>{
  const {page,frame,errors}=await open(t);
  await frame.evaluate(()=>{
    window.MarkJoineryEngine={plan:spec=>({schema:1,system:'screws',joints:[],miters:[],hardware:[],warnings:[],
      weight:{total_kg:1,density_kg_m3:750,parts:[]},bores:[
        {id:'B1',part:spec.parts[0].id,face:'bottom',u:30,v:40,w:0,axis:[0,0,1],diameter:5,depth:8,through:false},
        {id:'B2',part:spec.parts[0].id,face:'top',u:30,v:60,w:18,axis:[0,0,-1],diameter:8,depth:9,through:false}]})};
    customParts=[{id:'Back',plane:'xz',origin:[0,0,0],outline:[[0,0],[200,0],[200,100],[0,100]],thickness:18}];updateGeometry(true);
  });
  await settled(frame,2);await page.locator('.part-row').click();
  assert.deepEqual(await page.locator('.part-view figcaption').allTextContents(),['من الأمام','من الخلف']);
  assert.deepEqual(await page.locator('.sheet-hole').evaluateAll(all=>all.map(c=>[c.dataset.bore,+c.getAttribute('cx'),+c.getAttribute('cy')])),[['B1',30,60],['B2',170,40]]);
  assert.deepEqual(errors,[]);
});

test('45 degree corners change the 3D ends and stay honest about what cannot be bored',async t=>{
  const {page,frame,errors}=await open(t);
  await set(frame,cabinet('miter45',{thickness:25}));
  const count=await holes(frame);assert.ok(count>0);await settled(frame,count);
  const shape=await frame.evaluate(()=>{
    const m=model(),mesh=orbitMesh(m),plain=orbitMesh({...m,joinery:undefined});
    const side=mesh.parts.find(p=>p.id==='Side-L-1'),span=ring=>Math.max(...ring.map(p=>p[2]))-Math.min(...ring.map(p=>p[2]));
    let worst=0;
    for(const part of mesh.parts)for(let i=0;i<part.holes.length;i+=9){
      // Every disc must sit on the outside of its board: 0.3 mm from the surface.
      if(i%27)continue;const at=[...part.holes.slice(i,i+3)],n=[...part.holes.slice(i+3,i+6)];
      let near=Infinity;
      for(let j=0;j<part.vertices.length;j+=9){const v=part.vertices.slice(j,j+6);if(n[0]*v[3]+n[1]*v[4]+n[2]*v[5]>.999)near=Math.min(near,Math.abs((at[0]-v[0])*n[0]+(at[1]-v[1])*n[1]+(at[2]-v[2])*n[2]));}
      worst=Math.max(worst,Math.abs(near-.3));
    }
    return {spans:side.rings.map(span).sort((a,b)=>a-b),worst,size:[mesh.dimensionsMm,plain.dimensionsMm],plainHoles:plain.parts.reduce((n,p)=>n+p.holes.length,0)};
  });
  assert.deepEqual(shape.spans,[850,900]);
  assert.ok(shape.worst<.01,'bores sit on the cut face, error '+shape.worst);
  assert.deepEqual(shape.size[0],shape.size[1]);
  assert.equal(shape.plainHoles,0);
  assert.match(await page.locator('.joinery-warnings').textContent(),/Shelf-1/);
  await set(frame,{thickness:18});
  await frame.waitForFunction(()=>/بالغراء فقط/.test(document.querySelector('.joinery-warnings')?.textContent||''));
  assert.deepEqual(errors,[]);
});

test('bores and the selected part reach both renderers',async t=>{
  for(const software of [false,true]){
    const {page,frame,errors}=await open(t,{init:software?()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind==='webgl'?null:get.call(this,kind,...rest);};}:undefined});
    await set(frame,cabinet('minifix'));await settled(frame,await holes(frame));
    const count=await frame.evaluate(async()=>{
      const read=async()=>{const bitmap=await createImageBitmap(await orbit.capture()),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
        const x=c.getContext('2d');x.drawImage(bitmap,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<d.length;i+=4)if(d[i]<60&&d[i+1]<60&&d[i+2]<60)dark++;return dark;};
      const frames=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(done,50))));
      $('explode').value=80;$('explode').dispatchEvent(new Event('input'));await frames();
      const bored=await read(),spec=model();delete spec.joinery;orbit.show(spec);await frames();return [bored,await read()];
    });
    assert.ok(count[0]>count[1]+20,(software?'software ':'webgl ')+count.join(' / '));
    const tint=await frame.evaluate(()=>{
      const m=orbitMesh(model()),canvas=document.createElement('canvas');canvas.width=canvas.height=200;
      const draw=orbitSoftware(canvas),camera={basis:orbitBasis(-.95,.4),scale:[.9,.9],explode:0},base=orbitFinish('MDF');
      const blue=()=>{draw(m,camera,base);const d=canvas.getContext('2d').getImageData(0,0,200,200).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]&&d[i+2]>d[i]+40)n++;return n;};
      const before=blue();m.selected='Top-1';return [before,blue()];
    });
    assert.equal(tint[0],0);assert.ok(tint[1]>100);
    assert.deepEqual(errors,[]);await page.close();
  }
});

test('boards offer only published thicknesses and never invent a density',async t=>{
  const boards={boards:[
    {id:'a',manufacturer:'Maker',product:'MDF',kind:'mdf',thicknesses_mm:[12,25],density_kg_m3:null,density_by_thickness:[{min:6,max:12,density_kg_m3:800},{min:12,max:30,density_kg_m3:740}],source_url:'https://maker.test/a',verification:'search_excerpt'},
    {id:'b',manufacturer:'Maker',product:'Ply',kind:'plywood',thicknesses_mm:[18],density_kg_m3:null,density_range_kg_m3:[700,750],source_url:'https://maker.test/b',verification:'page'}]};
  const {page,frame,errors}=await open(t,{intercept:async(route,url)=>{if(!url.pathname.endsWith('/turkish-boards.json'))return false;await route.fulfill({json:boards});return true;}});
  await set(frame,cabinet('minifix'));
  await page.locator('#boardPick').selectOption('a');
  assert.deepEqual(await page.locator('#boardThickness option').allTextContents(),['12','25']);
  assert.deepEqual(await frame.evaluate(()=>[model().material,model().parameters.thickness]),['Maker · MDF',12]);
  assert.equal(await frame.evaluate(()=>model().joinery.weight.density_kg_m3),800);
  await page.locator('#boardThickness').selectOption('25');
  const weight=await frame.evaluate(()=>model().joinery.weight);
  assert.equal(weight.density_kg_m3,740);assert.match(weight.density_source,/not confirmed/);
  await page.locator('.board-unconfirmed').waitFor();
  assert.equal(await page.locator('.board-about a').getAttribute('href'),'https://maker.test/a');
  assert.equal(await page.locator('#boardDensity').isVisible(),false);
  await set(frame,{thickness:19});
  await frame.waitForFunction(()=>/19 · غير مدرجة/.test(document.querySelector('#boardThickness option').textContent));
  await page.locator('#boardPick').selectOption('b');
  assert.equal(await page.locator('.board-unconfirmed').count(),0);
  assert.match(await page.locator('.board-about').textContent(),/700–750/);
  assert.match(await frame.evaluate(()=>model().joinery.weight.density_source),/default assumption/);
  await page.locator('#joineryPanel').getByText('كثافة افتراضية للحساب').waitFor();
  await page.locator('#boardDensity').fill('725');await page.locator('#boardDensity').press('Tab');
  assert.deepEqual(await frame.evaluate(()=>{const w=model().joinery.weight;return [w.density_kg_m3,w.density_source];}),[725,'entered by the workshop']);
  await page.locator('#joineryPanel').getByText('كثافة أدخلتها أنت').waitFor();
  await page.locator('#boardPick').selectOption('');
  assert.equal(await frame.evaluate(()=>model().material),'Plywood');
  assert.deepEqual(errors,[]);
});

test('an engine failure leaves a usable page and every language is covered',async t=>{
  const {page,frame,errors}=await open(t,{width:1280,height:850,scheme:'dark'});
  await set(frame,cabinet('minifix'));await settled(frame,await holes(frame));
  for(const [lang,title,joint] of [['en','Joints and holes','45° mitre joint'],['tr','Birleşimler ve delikler','45° gönye birleştirme'],['fr','Assemblages et perçages','Assemblage d’onglet à 45°'],['ru','Соединения и отверстия','Соединение на ус 45°']]){
    await page.locator('#studioLanguage').selectOption(lang);
    await page.locator('#joineryTitle').getByText(title,{exact:true}).waitFor();
    assert.equal(await page.locator('#joint option[value=miter45]').textContent(),joint);
    assert.doesNotMatch(await page.locator('#joineryPanel').textContent(),/[\u0600-\u06ff]/);
  }
  await page.locator('#studioLanguage').selectOption('ar');
  await frame.evaluate(()=>{window.MarkJoineryEngine={plan(){throw Error('boom');}};updateGeometry(true);});
  await page.locator('#joineryPanel').getByText('تعذّر حساب الوصلات لهذا الشكل',{exact:false}).waitFor();
  assert.equal(await frame.evaluate(()=>'joinery' in model()),false);
  assert.equal(await page.locator('#orbit').isVisible(),true);
  assert.deepEqual(errors,[]);
});

test('without a board list, manual material and thickness still work',async t=>{
  const {page,frame}=await open(t,{boards:false,intercept:async(route,url)=>{if(!url.pathname.endsWith('/turkish-boards.json'))return false;await route.fulfill({status:404,body:''});return true;}});
  await set(frame,cabinet('screws',{material:'MDF'}));await settled(frame,await holes(frame));
  assert.equal(await page.locator('#boardPick').isVisible(),false);
});

const jobId=n=>String(n).repeat(8)+'-1111-4111-8111-111111111111';
test('a hosted job is deleted only after options, delete and confirm',async t=>{
  let jobs=[1,2].map(n=>({id:jobId(n),name:'طاولة '+n,status:n===1?'succeeded':'failed',created_at:'2026-01-01T10:00:00Z',error:''}));
  const deleted=[];
  const {page,frame,errors}=await open(t,{intercept:async(route,url)=>{
    if(!url.pathname.includes('/api/'))return false;
    const match=/jobs\/([^/]+)\/delete$/.exec(url.pathname);
    if(match){deleted.push(match[1]);jobs=jobs.filter(j=>j.id!==match[1]);await route.fulfill({json:{deleted:true}});}
    else await route.fulfill({json:{jobs,examples:[],items:[]}});
    return true;
  }});
  await page.locator('#filesTool').click();
  const row=page.locator('.job-row').first(),more=row.getByRole('button',{name:'خيارات العمل'});
  await more.waitFor();
  assert.equal(await page.getByRole('button',{name:'حذف',exact:true}).count(),0);
  await more.click();await row.getByRole('button',{name:'حذف',exact:true}).dblclick();
  assert.deepEqual(deleted,[],'a double tap cancels');
  await more.click();await row.getByRole('button',{name:'حذف',exact:true}).click();
  await row.getByRole('button',{name:'تأكيد الحذف'}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button',{name:'تأكيد الحذف'}).count(),0);
  assert.equal(await more.evaluate(node=>node===document.activeElement),true);
  await more.click();await row.getByRole('button',{name:'حذف',exact:true}).click();
  await frame.evaluate(()=>refreshJobs());
  await row.getByRole('button',{name:'تأكيد الحذف'}).waitFor();
  await page.locator('.recent-jobs h2').click();
  assert.equal(await page.getByRole('button',{name:'تأكيد الحذف'}).count(),0);
  assert.deepEqual(deleted,[]);
  await more.click();await row.getByRole('button',{name:'حذف',exact:true}).click();await row.getByRole('button',{name:'تأكيد الحذف'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.job-row').length===1);
  assert.deepEqual(deleted,[jobId(1)]);
  assert.deepEqual(errors,[]);
});

test('on-device jobs keep active work and remove a finished job with its package',async t=>{
  for(const host of [false,true]){
    const {page,frame,errors}=await open(t,{host});
    const result=await frame.evaluate(async([gone,active])=>{
      const post=path=>MarkDesignerStatic.request(path,{method:'POST',body:'{}'}).then(async r=>[r.status,await r.json()]);
      const out={missing:(await post('jobs/'+gone+'/delete'))[0],invalid:(await post('jobs/not-an-id/delete'))[0]};
      const spec=model();await MarkDesignerStatic.request('jobs',{method:'POST',body:JSON.stringify({request_id:gone,model:spec})});
      out.active=(await post('jobs/'+gone+'/delete'))[0];
      await post('jobs/'+gone+'/cancel');
      out.removed=await post('jobs/'+gone+'/delete');out.again=(await post('jobs/'+gone+'/delete'))[0];
      out.list=(await(await MarkDesignerStatic.request('jobs')).json()).jobs.length;
      if(parent!==window){
        const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['w1','u1']))))].map(v=>v.toString(16).padStart(2,'0')).join('');
        const store=await DesignerJobStore.open(hash);
        await store.put('jobs',{id:active,name:'x',status:'succeeded',created_at:'2026'});await store.put('results',{id:active,bytes:new ArrayBuffer(4)});
        out.state=await store.remove(active);out.left=[await store.get('jobs',active)??null,await store.get('results',active)??null];store.close();
      }
      return out;
    },[jobId(3),jobId(4)]);
    assert.deepEqual([result.missing,result.invalid,result.active,result.removed,result.again,result.list],[404,404,409,[200,{deleted:true}],404,0]);
    if(host){assert.equal(result.state,'removed');assert.deepEqual(result.left,[null,null]);}
    assert.deepEqual(errors,[]);await page.close();
  }
});

test('a written brief can ask for a 45 degree joint',async t=>{
  const {page,frame}=await open(t);
  await page.locator('#brief').fill('خزانة عرض 80 سم تجميع زاوية 45 درجة');await page.locator('#applyBrief').click();
  await frame.waitForFunction(()=>model().parameters.joint==='miter45');
});
