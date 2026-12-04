'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');

test('editable turntable download is bound to the finished model, localized and cleared when scope changes',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:780}});
  // The workshop shell supplies this export adapter. Record the model and perform a browser download.
  await page.addInitScript(()=>{
    window.filedModels=[];
    window.downloadLink=async(link,modelName,blob)=>{
      window.filedModels.push(modelName);
      const file=blob||await (await fetch(link.href)).blob();
      const download=document.createElement('a');
      download.href=URL.createObjectURL(file);download.download=link.download;document.body.append(download);download.click();download.remove();
      setTimeout(()=>URL.revokeObjectURL(download.href),1000);
    };
  });
  const jobs=[];
  await page.route('http://127.0.0.1:8768/**',async route=>{
    const name=new URL(route.request().url()).pathname;
    if(name==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body><div id="filesPanel"></div><nav><button id="planTab"></button><button id="photoTab"></button></nav><section id="planPane"></section><section id="photoPane"></section><script>let spec={name:"Oak side table"};window.model=()=>spec;let lang="en";window.DesignerLanguage={current:()=>lang}</script><script src="/learning.js"></script><script src="/catalog-render.js"></script><script src="/gallery.js"></script></body></html>'});
    if(['/catalog-render.js','/learning.js','/gallery.js'].includes(name))return route.fulfill({path:path.resolve(__dirname,'../web/'+name.slice(1))});
    if(name==='/api/catalog-renderer')return route.fulfill({json:{available:true,turntable:true}});
    if(name==='/api/catalog-jobs'){
      const job=route.request().postDataJSON();jobs.push(job);
      return route.fulfill({json:{job:{status:'accepted',stage:'accepted'}}});
    }
    if(name==='/api/catalog-jobs/'+jobs.at(-1)?.request_id){
      return route.fulfill({json:{job:{status:'succeeded',stage:'complete',scene_available:true,video_available:jobs.at(-1).video===true}}});
    }
    if(name.endsWith('/video'))return route.fulfill({contentType:'video/mp4',path:path.resolve(__dirname,'../web/examples/studio-sofa.mp4')});
    if(name.endsWith('/image'))return route.fulfill({contentType:'image/png',body:Buffer.from([137,80,78,71,13,10,26,10])});
    if(name.endsWith('/scene'))return route.fulfill({contentType:'application/octet-stream',body:'BLENDER fixture'});
    return route.abort();
  });
  await page.goto('http://127.0.0.1:8768/');
  const link=page.locator('#catalogSceneDownload'),render=page.locator('#catalogRender');
  assert.equal(await link.isVisible(),false);await render.click();await link.waitFor();
  await page.evaluate(()=>{lang='ar';document.dispatchEvent(new Event('designer-language-change'));});
  assert.match(await link.innerText(),/دوران/);
  assert.match(await page.locator('#catalogTurntableHelp').innerText(),/4 ثوانٍ/);
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.equal(download.suggestedFilename(),'Oak side table-catalog.blend');
  await page.evaluate(()=>{spec={name:'Changed table'};document.dispatchEvent(new Event('designer-model-updated'));});
  assert.equal(await link.isVisible(),false);await render.click();await link.waitFor();
  assert.equal(await page.locator('#catalogVideoDownload').isVisible(),false);
  await page.locator('#catalogVideo').click();
  const video=page.locator('#catalogVideoDownload');await video.waitFor();
  const galleryVideo=page.locator('#galleryPane video');await galleryVideo.waitFor();
  assert.equal(await galleryVideo.getAttribute('src'),await video.getAttribute('href'));
  const played=await galleryVideo.evaluate(async movie=>{try{await movie.play();return true;}catch(error){if(error.name!=='NotSupportedError')throw error;return false;}});
  if(played)await page.waitForFunction(()=>document.querySelector('#galleryPane video').currentTime>0);
  else{
    assert.equal(engine,webkit);
    await page.getByText(/تعذّر تشغيل الفيديو هنا/).waitFor();
    assert.equal(await page.getByRole('button',{name:'حفظ الفيديو',exact:true}).isEnabled(),true);
  }
  const [movie]=await Promise.all([page.waitForEvent('download'),video.click()]);
  assert.equal(movie.suggestedFilename(),'Changed table-360.mp4');
  assert.deepEqual(jobs.map(job=>job.video),[false,false,true]);
  assert.deepEqual(await page.evaluate(()=>window.filedModels),['Oak side table','Changed table']);
  await page.evaluate(()=>document.dispatchEvent(new Event('designer-scope-change')));
  assert.equal(await video.isVisible(),false);assert.equal(await galleryVideo.getAttribute('src'),null);
  assert.equal(await page.locator('#filesPanel video').getAttribute('src'),null);
  assert.equal(await link.isVisible(),false);assert.equal(await link.getAttribute('href'),null);
});

test('Mark announces successful output in the selected language and respects its voice switch',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());const page=await browser.newPage();
  await page.setContent('<button id="voiceToggle" aria-pressed="true"></button><button id="run">Render</button>');
  await page.evaluate(()=>{
    window.alerts=[];window.cues=[];window.DesignerLanguage={current:()=>'tr'};
    window.readyNotification=(_,message)=>alerts.push(message);
    window.MarkDesignerVoice={hasStatusAudio:true,play:async key=>cues.push(key)};
  });
  await page.addScriptTag({path:path.resolve(__dirname,'../web/run-feedback.js')});
  const result=await page.evaluate(()=>{
    const button=document.querySelector('#run');let r=MarkRun.start(button,{label:'render',output:'video'});r.started();r.end();r.end();
    document.querySelector('#voiceToggle').setAttribute('aria-pressed','false');
    r=MarkRun.start(button,{label:'render'});r.fail();return {alerts,cues};
  });
  assert.deepEqual(result,{alerts:["Model videonuz Mark Designer'da hazır."],cues:['working','ready']});
});
