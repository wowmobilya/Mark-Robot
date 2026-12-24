const assert=require('node:assert/strict');
const test=require('node:test');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const launch=()=>engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined}:{})});
test('the prayer strip follows the real countdown with light and dark tones and reduced motion',async t=>{
  const browser=await launch();
  t.after(()=>browser.close());
  const config={lat:39.939,lon:32.82,method:'Turkey',school:'Shafi',mode:'off'};
  const {calculate}=require('../prayer-card.js');
  const times=calculate(config,new Date('2019-01-01T09:35:00Z'),require('../vendor/adhan/adhan.umd.min'),require('../vendor/tz-lookup/tz'));
  const nextAt=times.rows.find(row=>row.offset===0&&row.key==='dhuhr').at;
  for(const [width,lang] of [[320,'ar'],[1024,'en'],[1440,'tr']]){
    const page=await browser.newPage({viewport:{width,height:780}});
    const dir=lang==='ar'?'rtl':'ltr';
    await page.route('https://prayer-strip.test/',route=>route.fulfill({contentType:'text/html',body:
      `<!doctype html><html lang="${lang}" dir="${dir}"><style>
        html{--card:#fff;--text:#172e38;--text2:#49606c;--border:#bbcbce;--brand-primary:#3f7c94;font:16px sans-serif}
        html[data-theme=dark]{--card:#182b32;--text:#e4edf0;--text2:#aabdc5;--border:#4d656e}
      </style><main id="mainContent"><section id="page-dashboard" class="page active">
      <div class="wf-greeting-faces"></div></section></main></html>`
    }));
    await page.goto('https://prayer-strip.test/');
    await page.clock.install({time:new Date(nextAt-20*60000)});
    await page.evaluate(config=>{
      window.WFAccountAccess={actor:()=>({id:'prayer-strip'})};
      localStorage.setItem('wf.prayer.v1.'+JSON.stringify(['','prayer-strip']),JSON.stringify(config));
    },config);
    await page.addStyleTag({path:path.join(base,'prayer-card.css')});
    for(const file of ['vendor/tz-lookup/tz.js','vendor/adhan/adhan.umd.min.js','prayer-card.js']){
      await page.addScriptTag({path:path.join(base,file)});
    }
    const face=page.locator('#wfPrayer');
    await face.evaluate(node=>{node.inert=false;node.setAttribute('aria-hidden','false');});
    const strip=face.locator('.wf-prayer-home-countdown');
    const filled=strip.locator('.wf-prayer-progress>span');
    const sweep=()=>filled.evaluate(node=>getComputedStyle(node,'::after').animationName);
    const expectedSweep=dir==='rtl'?'wf-prayer-sweep-rtl':'wf-prayer-sweep';
    assert.equal(await sweep(),expectedSweep,'the visible strip moves before the first warning');
    await face.evaluate(node=>{node.inert=true;});
    assert.equal(await sweep(),'none','offscreen carousel cards do not animate');
    await face.evaluate(node=>{node.inert=false;});
    const urgency=()=>face.getAttribute('data-prayer-urgency');
    const accent=()=>strip.evaluate(node=>getComputedStyle(node.parentElement).getPropertyValue('--prayer-accent').trim());
    const fraction=()=>filled.evaluate(node=>Number(node.style.getPropertyValue('--prayer-elapsed')));
    await page.clock.pauseAt(new Date(nextAt-15*60000-2000));
    assert.equal(await urgency(),'normal');
    const previous=await fraction();
    await page.clock.fastForward(5000);
    assert.equal(await urgency(),'near');
    assert.equal(await accent(),'#946017');
    assert.ok(await fraction()>previous);
    assert.equal(await sweep(),expectedSweep);
    assert.ok(await strip.evaluate(node=>node.scrollWidth<=node.clientWidth));
    assert.equal(await filled.evaluate(node=>parseFloat(getComputedStyle(node).transformOrigin)>=node.clientWidth-1),dir==='rtl');
    await page.evaluate(()=>{document.documentElement.dataset.theme='dark';document.documentElement.dataset.wfMotion='reduced';});
    await page.clock.fastForward(10*60000);
    assert.equal(await urgency(),'soon');
    assert.equal(await accent(),'#ff9f81');
    assert.equal(await filled.evaluate(node=>getComputedStyle(node).transitionDuration),'0s');
    assert.equal(await filled.evaluate(node=>getComputedStyle(node,'::after').animationName),'none');
    assert.match(await strip.locator('bdi').innerText(),/[:]/);
    await page.evaluate(()=>{delete document.documentElement.dataset.wfMotion;});
    await page.clock.setSystemTime(new Date(nextAt-1));
    await page.clock.fastForward(1000);
    assert.equal(await face.getAttribute('data-prayer-interpolate'),null,'a new prayer must not animate back from the previous fill');
    assert.equal(await urgency(),'normal');
    assert.ok(await fraction()<.01,'the next prayer starts a new interval');
    await page.clock.fastForward(1000);
    assert.equal(await face.getAttribute('data-prayer-interpolate'),'','elapsed time transitions on ordinary ticks');
    await page.clock.setSystemTime(new Date(nextAt-60000));
    await page.clock.fastForward(1000);
    assert.equal(await urgency(),'soon','clock corrections recalculate the upcoming prayer');
    assert.equal(await face.getAttribute('data-prayer-interpolate'),null);
    await page.close();
  }
});
// WebKit's native audio backend needs a real HTTP byte-range response after
// rejecting a blob URL. Only serve the project's bundled prayer recordings.
async function prayerAudioServer(t){
  const audioDir=path.join(base,'assets','prayer');
  const files=new Map();
  for(const name of await fs.readdir(audioDir)){
    if(/^[a-z0-9-]+\.mp3$/.test(name))files.set('/assets/prayer/'+name,await fs.readFile(path.join(audioDir,name)));
  }
  const fetched=[],ranges=[];
  const server=http.createServer((req,res)=>{
    const bytes=files.get(req.url);
    if(req.method!=='GET'||!bytes){res.writeHead(404);return res.end();}
    const total=bytes.length,headers={'Accept-Ranges':'bytes','Content-Type':'audio/mpeg'};
    if(!req.headers.range){
      fetched.push(req.url);
      res.writeHead(200,{...headers,'Content-Length':total});return res.end(bytes);
    }
    ranges.push(req.url);
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    const start=m?.[1]?Number(m[1]):Math.max(0,total-Number(m?.[2]));
    const end=m?.[1]&&m[2]?Math.min(total-1,Number(m[2])):total-1;
    if(!m||start>end||start>=total){
      res.writeHead(416,{...headers,'Content-Range':'bytes */'+total});return res.end();
    }
    res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Length':end-start+1});
    return res.end(bytes.subarray(start,end+1));
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  return {origin:'http://127.0.0.1:'+server.address().port,files,fetched,ranges};
}

test('prayer audio fixture serves complete, partial and unsatisfiable byte ranges',async t=>{
  const {origin,files}=await prayerAudioServer(t);
  const file='/assets/prayer/makkah-sai-excerpt.mp3',bytes=files.get(file);
  const get=range=>fetch(origin+file,{headers:range?{Range:range}:{}});
  const full=await get();
  assert.equal(full.status,200);assert.equal(full.headers.get('accept-ranges'),'bytes');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),bytes);
  for(const [range,start,end] of [['bytes=8-15',8,15],['bytes=-10',bytes.length-10,bytes.length-1],['bytes='+(bytes.length-12)+'-',bytes.length-12,bytes.length-1]]){
    const response=await get(range);
    assert.equal(response.status,206);
    assert.equal(response.headers.get('content-range'),'bytes '+start+'-'+end+'/'+bytes.length);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes.subarray(start,end+1));
  }
  const invalid=await get('bytes='+bytes.length+'-');
  assert.equal(invalid.status,416);assert.equal(invalid.headers.get('content-range'),'bytes */'+bytes.length);
});

test('prayer settings, reminders and recorded adhan in five languages',async t=>{
  const {origin,files,fetched,ranges}=await prayerAudioServer(t);
  const browser=await launch();
  try{
    for(const [width,lang] of [[320,'ar'],[1024,'en'],[390,'tr'],[768,'fr'],[430,'ru']]){
      const context=await browser.newContext({viewport:{width,height:800},timezoneId:'America/New_York',
        permissions:['geolocation'],geolocation:{latitude:39.939382,longitude:32.819713}});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      fetched.length=0;ranges.length=0;
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        // WebKit exposes same-origin blob loads to page routes. Let the browser resolve the actual audio bytes.
        if(url.protocol==='blob:'&&url.origin===origin)return route.continue();
        if(url.origin===origin&&files.has(url.pathname))return route.continue();
        if(url.href===origin+'/')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><nav id="wf-nav-main"></nav><main id="mainContent"><section id="page-dashboard" class="page active"><div class="wf-greeting-faces"></div></section><section id="page-settings" class="page"><button id="wfPrayerSettingsOpen" hidden></button></section></main>'});
        return route.abort();
      });
      await page.goto(origin);
      await page.evaluate(()=>{const AudioElement=window.Audio;window.Audio=class extends AudioElement{
        constructor(){super();window.fixtureAudio=this;this.muted=true;}
      };});
      await page.evaluate(lang=>{
        document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
        window.testActor='fixture';window.WFAccountAccess={actor:()=>({id:window.testActor})};
        window.WFAccountPolicy={permissionForRoute:id=>id==='prayer-times'?'reports.view':null};
        window.showPage=(id,pushHistory=true)=>{
          for(const section of document.querySelectorAll('.page'))section.classList.toggle('active',section.id==='page-'+id);
          if(pushHistory)history.pushState({page:id},'','#'+id);
        };
      },lang);
      await page.clock.install({time:new Date('2019-01-01T09:56:40Z')});
      await page.addStyleTag({path:path.join(base,'prayer-card.css')});
      await page.addStyleTag({content:'html{--card:#fff;--text:#172e38;--text2:#49606c;--border:#bbcbce;--brand-primary:#3f7c94;font:16px sans-serif}button{cursor:pointer}.page:not(.active){display:none}'});
      for(const file of ['operations-workspace.js','vendor/tz-lookup/tz.js','vendor/adhan/adhan.umd.min.js','prayer-card.js'])await page.addScriptTag({content:await fs.readFile(path.join(base,file),'utf8')});
      await page.evaluate(()=>{const face=document.querySelector('#wfPrayer');face.inert=false;face.setAttribute('aria-hidden','false');});
      const pagesBefore=context.pages().length;
      await page.locator('#wfPrayerTitle').click();
      assert.equal(await page.locator('.wf-prayer-settings').count(),0);
      const settingsOpen=page.locator('#wfPrayerSettingsOpen');
      await page.evaluate(()=>showPage('settings'));
      await settingsOpen.click();
      await page.locator('#page-prayer-times.active h1').waitFor();
      assert.equal(await page.locator('dialog').count(),0);
      assert.equal(await page.locator('#page-prayer-times').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
      const back=page.locator('#page-prayer-times .sct-back-btn');
      await back.click();
      await page.locator('.wf-prayer-settings').waitFor({state:'detached'});
      assert.equal(await settingsOpen.evaluate(node=>document.activeElement===node),true);
      await page.evaluate(()=>showPage('dashboard'));
      await page.locator('#wfPrayerOpen').click();
      const dialog=page.locator('.wf-prayer-settings'),select=(group,value)=>dialog.locator('[name="wf-prayer-'+group+'"][value="'+value+'"]').check();
      const changeSettings=()=>dialog.locator('.wf-prayer-page-options > summary').click();
      const saveAndBack=async()=>{
        await dialog.locator('.btn-p').click();
        assert.equal(await page.locator('#page-prayer-times.active').count(),1);
        assert.ok(await dialog.locator('.wf-prayer-times').isVisible());
        await back.click();
        await dialog.waitFor({state:'detached'});
      };
      const currentUrl=page.url();await context.setOffline(true);
      await dialog.locator('.wf-prayer-refs summary').click();
      assert.equal(await dialog.locator('.wf-prayer-refs dt').count(),5);
      assert.match(await dialog.locator('.wf-prayer-refs dl').innerText(),/°/);
      assert.equal(await dialog.locator('a[href]').count(),0);
      assert.equal(page.url(),currentUrl);assert.equal(context.pages().length,pagesBefore);
      assert.equal(await dialog.locator('.wf-prayer-cities button').count(),9);
      await dialog.locator('.wf-prayer-cities button').nth(0).click();
      assert.equal(await dialog.locator('[name="wf-prayer-method"]:checked').inputValue(),'UmmAlQura');
      assert.equal(await dialog.locator('.wf-prayer-preview-meta small').innerText(),'Asia/Riyadh');
      await dialog.locator('.wf-prayer-cities button').nth(4).click();
      assert.equal(await dialog.locator('[name="wf-prayer-method"]:checked').inputValue(),'Turkey');
      assert.equal(await dialog.locator('.wf-prayer-preview-meta small').innerText(),'Europe/Istanbul');
      await context.setOffline(false);
      await dialog.locator('.wf-prayer-locate').click();
      await dialog.locator('.wf-prayer-times').waitFor();assert.equal(await dialog.locator('.wf-prayer-times dd').count(),5);
      assert.equal(await dialog.locator('.wf-prayer-preview-meta small').innerText(),'Europe/Istanbul');
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
      assert.equal(await dialog.locator('select').count(),1);
      assert.equal(await dialog.locator('select').inputValue(),'');
      assert.deepEqual(fetched,[]);assert.deepEqual(ranges,[]);
      const originalTimes=await dialog.locator('.wf-prayer-times dd').allTextContents();
      await select('mode','sound');
      const recordings=lang==='en'?[['adhan',197],['damascus',60],['istanbul',292],['cairo',63],['excerpt',19]]:[['excerpt',19]];
      for(const [value,duration] of recordings){
        await select('recording',value);
        await dialog.locator('.wf-prayer-credit summary').click();
        assert.match(await dialog.locator('.wf-prayer-credit code').first().innerText(),/^https:\/\//);
        assert.equal(await dialog.locator('a[href]').count(),0);
        assert.equal(page.url(),currentUrl);assert.equal(context.pages().length,pagesBefore);
        if(value==='cairo')await dialog.getByText(/Other prayers use an on-screen reminder/).waitFor();
        await dialog.locator('.wf-prayer-listen').click();
        try{
          await page.waitForFunction(d=>Math.abs(window.fixtureAudio.duration-d)<1&&!window.fixtureAudio.paused,duration,{timeout:10000,polling:100});
        }catch(error){
          const media=await page.evaluate(()=>{
            const audio=window.fixtureAudio;
            return {duration:String(audio.duration),ready:audio.readyState,network:audio.networkState,paused:audio.paused,
              time:audio.currentTime,error:audio.error?.code||0,mp3:audio.canPlayType('audio/mpeg'),
              status:document.querySelector('.wf-prayer-settings [role=status]')?.textContent};
          });
          throw new Error('Adhan preview '+value+' ('+lang+') failed: '+JSON.stringify(media),{cause:error});
        }
        await dialog.locator('.wf-prayer-listen').click();
        assert.equal(await page.evaluate(()=>window.fixtureAudio.paused),true);
      }
      assert.deepEqual(await dialog.locator('.wf-prayer-times dd').allTextContents(),originalTimes);
      if(lang==='en'){
        const manual=dialog.locator('.wf-prayer-listen-now');
        const beforeManual=fetched.length,beforeRanges=ranges.length;
        await manual.click();
        await page.waitForFunction(()=>Math.abs(window.fixtureAudio.duration-197)<1&&!window.fixtureAudio.paused);
        assert.deepEqual(fetched.slice(beforeManual),['/assets/prayer/makkah-haram-clear.mp3']);
        assert.ok(ranges.slice(beforeRanges).every(file=>file==='/assets/prayer/makkah-haram-clear.mp3'));
        await manual.click();
        assert.equal(await page.evaluate(()=>window.fixtureAudio.paused),true);
      }
      // Future Dhuhr at 09:57 UTC. Cairo's morning recording must never play for it.
      await select('recording','cairo');
      const before=fetched.length,rangeCount=ranges.length;
      await page.clock.setSystemTime(new Date('2019-01-01T09:56:40Z'));
      await saveAndBack();
      const countdown=page.locator('.wf-prayer-remaining bdi'),first=await countdown.innerText();
      assert.match(first,/[:]/);
      await page.clock.fastForward(2000);assert.notEqual(await countdown.innerText(),first);
      const track=page.locator('.wf-prayer-progress');
      assert.ok(await track.isVisible());
      await page.clock.fastForward(21000);await page.locator('.wf-prayer-notice:not([hidden])').waitFor();
      assert.equal(await page.locator('.wf-prayer-settings').count(),0);
      assert.equal(fetched.length,before);assert.equal(ranges.length,rangeCount);
      const evening=new Date('2019-01-02T19:00:00Z');await page.clock.setSystemTime(evening);
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await page.locator('#wfPrayerOpen').click();
      assert.ok(/Europe\/Istanbul/.test(await dialog.locator('.wf-prayer-preview-meta').innerText()));
      if(lang==='en')assert.match(await dialog.locator('.wf-prayer-preview-next').innerText(),/Fajr · Tomorrow/);
      await page.evaluate(()=>{window.testActor='other';window.dispatchEvent(new Event('wf-account-access-change'));});
      assert.equal(await page.locator('.wf-prayer-notice').isHidden(),true);
      assert.equal(await dialog.locator('input[type=text]').inputValue(),'');
      assert.equal(await dialog.locator('[name=wf-prayer-mode]:checked').inputValue(),'off');assert.deepEqual(errors,[]);
      if(lang==='en'){
        // Dhuhr is due with the Makkah mode saved. The OS notification can finish after a user changes the recording.
        await page.evaluate(()=>{
          window.Notification=class { static get permission(){return 'granted';} };
          Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>({
            showNotification:()=>new Promise(resolve=>{window.finishPrayerNotification=resolve;})
          })}});
          const original=window.fetch;window.prayerAudioRequests=[];
          window.fetch=(url,...args)=>{if(String(url).includes('/assets/prayer/'))window.prayerAudioRequests.push(String(url));return original(url,...args);};
        });
        await page.clock.setSystemTime(new Date('2019-01-01T09:56:40Z'));
        assert.equal(await dialog.locator('.wf-prayer-cities button').count(),9);
      await dialog.locator('.wf-prayer-cities button').nth(0).click();
      assert.equal(await dialog.locator('[name="wf-prayer-method"]:checked').inputValue(),'UmmAlQura');
      assert.equal(await dialog.locator('.wf-prayer-preview-meta small').innerText(),'Asia/Riyadh');
      await dialog.locator('.wf-prayer-cities button').nth(4).click();
      assert.equal(await dialog.locator('[name="wf-prayer-method"]:checked').inputValue(),'Turkey');
      assert.equal(await dialog.locator('.wf-prayer-preview-meta small').innerText(),'Europe/Istanbul');
      await dialog.locator('.wf-prayer-locate').click();
        await dialog.locator('.wf-prayer-times').waitFor();
        await select('mode','sound');await select('recording','adhan');
        await saveAndBack();
        await page.clock.fastForward(25000);
        await page.waitForFunction(()=>typeof window.finishPrayerNotification==='function');
        await page.locator('#wfPrayerOpen').click();await changeSettings();await select('recording','cairo');
        await saveAndBack();
        await page.evaluate(async()=>{window.finishPrayerNotification();await Promise.resolve();});
        assert.deepEqual(await page.evaluate(()=>window.prayerAudioRequests),[]);
        assert.equal(await page.locator('.wf-prayer-notice').isHidden(),true);
        // Cancel a preview while its offline fallback request is pending. Closing it must not offer stale audio.
        await page.evaluate(()=>{
          const original=window.fetch;
          window.fetch=(url,opts)=>{
            if(String(url).endsWith('makkah-haram-clear.mp3'))return Promise.resolve(new Response(null,{status:503}));
            if(String(url).endsWith('makkah-sai-excerpt.mp3'))return new Promise((resolve,reject)=>{
              window.pendingExcerpt=true;
              opts.signal.addEventListener('abort',()=>{window.excerptCancelled=true;reject(new DOMException('Cancelled','AbortError'));},{once:true});
            });
            return original(url,opts);
          };
        });
        await page.locator('#wfPrayerOpen').click();await changeSettings();await select('recording','adhan');
        await dialog.locator('.wf-prayer-listen').click();
        await page.waitForFunction(()=>window.pendingExcerpt);
        await back.click();await dialog.waitFor({state:'detached'});
        assert.equal(await page.evaluate(()=>window.excerptCancelled),true);
        assert.equal(await page.locator('.wf-prayer-notice').isHidden(),true);

        const remaining=page.locator('.wf-prayer-remaining bdi'),visibleTime=await remaining.innerText();
        await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
        await page.clock.fastForward(31000);
        assert.equal(await remaining.innerText(),visibleTime);
        await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
        assert.notEqual(await remaining.innerText(),visibleTime);
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion:reduce)').matches);
        assert.deepEqual(await page.locator('#wfPrayer').evaluate(node=>{
          // Flush the changed media rule before querying active transitions.
          getComputedStyle(node.querySelector('.wf-prayer-progress > span')).transitionDuration;
          return node.getAnimations({subtree:true}).map(motion=>[motion.effect?.target?.className,motion.transitionProperty,motion.animationName]);
        }),[]);

        // The same saved Cairo mode must actually play for Fajr in the selected location's timezone.
        const {calculate}=require('../prayer-card.js'),adhan=require('../vendor/adhan/adhan.umd.min'),timezone=require('../vendor/tz-lookup/tz');
        const times=calculate({lat:39.939,lon:32.82,method:'Turkey',school:'Shafi'},new Date('2019-01-02T11:00:00Z'),adhan,timezone);
        const nextFajr=times.rows.find(row=>row.key==='fajr'&&row.offset===0).at;
        await page.evaluate(()=>{window.Notification=class {static get permission(){return 'denied';}};});
        await page.clock.setSystemTime(new Date(nextFajr-2000));
        await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
        await page.clock.fastForward(3000);
        await page.waitForFunction(()=>window.prayerAudioRequests.includes('./assets/prayer/cairo-morning.mp3'));
        assert.equal((await page.locator('.wf-prayer-notice').innerText()).includes('Fajr'),true);

      }
      await context.close();
    }
  }finally{await browser.close();}
});
