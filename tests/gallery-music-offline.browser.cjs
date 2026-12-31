'use strict';
/* Exercise the actual root service worker and original MP3. This loopback server
   serves only the worker's explicit public-shell allowlist and a synthetic page.
   It implements no range handling; every 206 must come from the real worker. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const https=require('node:https');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {createHash,createPrivateKey,createPublicKey}=require('node:crypto');
const acorn=require('acorn');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..'),track='/assets/gallery/wow-ambient-v1.mp3';
const html=`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><link rel="stylesheet" href="/modules/gallery/styles.css?v=765">
<style>:root{--brand-primary:#23556d;--text:#122d39;--text2:#54666c;--card:#fff;--border:#cad8dc}body{font:16px sans-serif;margin:20px}.page:not(.active){display:none}</style>
</head><body><section class="page active"><main class="wfg-workspace"></main></section>
<script>
window.WFCloud={getConfig:()=>({endpoint:location.origin+'/fixture-endpoint'})};
window.fixtureSession={authenticated:true,mode:'remote',workspaceId:'synthetic-workspace',userId:'synthetic-customer',sessionVersion:1,authGeneration:1,
 currentAccount:{id:'synthetic-customer',role:'customer',status:'active',permissions:['gallery.view']}};
window.WFProgramSpeech={getState:()=>({active:false})};
</script><script src="/modules/gallery/music.js?v=1"></script><script>
window.music=WFGalleryMusic.mount({container:document.querySelector('main'),api:{getSession:()=>fixtureSession,can:()=>true},lang:'en'});
document.querySelector('audio').muted=true;
</script></body></html>`;
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json',
  '.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg',
  '.hdr':'image/vnd.radiance','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2'};

// Some Windows web filters return a synthetic 204 for cleartext MP3s, even
// on loopback. Use a fresh loopback-only TLS certificate in memory and pin
// just its key for this disposable browser. No machine trust settings change.
function windowsLoopbackTLS(){
  const shell=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
  const generate=`$ErrorActionPreference='Stop'
    $rsa=[System.Security.Cryptography.RSA]::Create(2048)
    $req=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=localhost',$rsa,[System.Security.Cryptography.HashAlgorithmName]::SHA256,[System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $san=[System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
    $san.AddIpAddress([System.Net.IPAddress]::Loopback)
    $req.CertificateExtensions.Add($san.Build())
    $cert=$req.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-1),[DateTimeOffset]::Now.AddHours(1))
    $par=$rsa.ExportParameters($true)
    $values=@($cert.RawData,$par.Modulus,$par.Exponent,$par.D,$par.P,$par.Q,$par.DP,$par.DQ,$par.InverseQ)
    foreach($v in $values){[Console]::WriteLine([Convert]::ToBase64String($v))}
  `;
  const [der,...params]=execFileSync(shell,['-NoProfile','-NonInteractive','-Command',generate],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/);
  const jwk={kty:'RSA'};['n','e','d','p','q','dp','dq','qi'].forEach((name,i)=>{jwk[name]=Buffer.from(params[i],'base64').toString('base64url');});
  const key=createPrivateKey({key:jwk,format:'jwk'});
  const pin=createHash('sha256').update(createPublicKey(key).export({format:'der',type:'spki'})).digest('base64');
  return {pin,options:{cert:'-----BEGIN CERTIFICATE-----\n'+der+'\n-----END CERTIFICATE-----',key:key.export({type:'pkcs8',format:'pem'})}};
}

async function fixtureFiles(){
  const worker=await fs.readFile(path.join(base,'sw.js'),'utf8');
  const ast=acorn.parse(worker,{ecmaVersion:'latest',sourceType:'script'});
  const declaration=name=>ast.body.filter(node=>node.type==='VariableDeclaration').flatMap(node=>node.declarations).find(node=>node.id?.name===name)?.init;
  const manifest=declaration('urlsToCache'),cache=declaration('CACHE_NAME');
  assert.equal(manifest?.type,'ArrayExpression','The fixture only accepts an explicit literal public shell manifest.');
  assert.equal(cache?.type,'Literal');assert.equal(typeof cache.value,'string');
  const files=new Map([['/',{body:Buffer.from(html),type:'text/html'}],['/index.html',{body:Buffer.from(html),type:'text/html'}],
    ['/sw.js',{body:Buffer.from(worker),type:'application/javascript'}]]);
  const publicDesignerFiles=new Set([
    ...['rough_linen','velour_velvet','leather_white','wool_boucle'].flatMap(fabric=>
      ['dye','normal','arm'].map(layer=>'mark-designer/web/fabric-library/'+fabric+'-'+layer+'.jpg')),
    'mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js',
    'mark-designer/web/showroom-materials/studio_small_09_1k.hdr',
    'mark-designer/web/room-ar.js', 'mark-designer/web/room-ar.html',
    'mark-designer/web/room-studio.mjs', 'mark-designer/web/room-mesh-glb.mjs',
    'mark-designer/web/model-preview.js', 'mark-designer/web/model-preview.css',
    'mark-designer/web/model-preview-language.js', 'mark-designer/web/model-explode.mjs',
    'mark-designer/web/showroom-geometry.mjs', 'mark-designer/web/showrooms.js',
    'mark-designer/web/showroom-materials/marble_rock_02-color.jpg',
    'mark-designer/web/showroom-materials/marble_rock_02-normal.jpg',
    'mark-designer/web/showroom-materials/marble_rock_02-arm.jpg',
    'mark-designer/web/showroom-materials/white_plaster_02-normal.jpg',
    'mark-designer/web/showroom-materials/white_plaster_02-arm.jpg',
    'mark-designer/web/showroom-materials/wood_floor_deck_nor_gl_1k.jpg',
    'mark-designer/web/camera-room.mjs', 'mark-designer/web/camera-reconstruction.js',
    'mark-designer/web/camera-reconstruction-worker.mjs', 'mark-designer/web/local-photo-shape.js',
    'mark-designer/web/neural-foreground.mjs', 'mark-designer/web/neural-foreground-worker.mjs',
    'mark-designer/web/preview-embed.mjs', 'mark-designer/web/studio-media-actions.js',
    'mark-designer/web/studio-fullscreen.js', 'mark-designer/web/interaction-motion.css',
    'mark-designer/web/model-colors.mjs', 'mark-designer/web/model-fabrics.mjs',
    'mark-designer/web/fabric-catalog.mjs', 'mark-designer/web/fabric-regions.mjs',
    'mark-designer/web/fabric-glb.mjs', 'mark-designer/web/fabric-suppliers.mjs',
    'mark-designer/web/fabric-library.css', 'mark-designer/web/salon-layout.mjs',
    'mark-designer/web/production-estimate.js', 'mark-designer/web/sofa-build-up.js',
    'mark-designer/web/mark-robot-logo.svg', 'mark-designer/web/mark-cad-studio.webp',
    'mark-designer/web/room-appearance.js', 'mark-designer/web/room-appearance.css',
    'mark-designer/web/brief-guide.js', 'mark-designer/web/brief-guide.css',
    'mark-designer/web/designer-dialogs.css', 'mark-designer/web/trace-source.mjs',
    'mark-designer/web/photo-cad-profile.js', 'mark-designer/web/vendor/zxing-browser.min.js',
    'mark-designer/web/gallery.js', 'mark-designer/web/immersive.css',
    'mark-designer/web/immersive.js', 'mark-designer/web/joinery-guide.css',
    'mark-designer/web/joinery-guide.js', 'mark-designer/web/measure.css',
    'mark-designer/web/measure.js', 'mark-designer/web/photo-measure.css',
    'mark-designer/web/photo-measure.js', 'mark-designer/web/run-feedback.js',
    'mark-designer/web/stage-tools.css', 'mark-designer/web/stage-tools.js',
    'mark-designer/web/technical-hardware.json', 'mark-designer/web/variants.js',
    'mark-designer/web/advisor-public.js', 'mark-designer/web/advisor.js',
    'mark-designer/web/catalog-render.js', 'mark-designer/web/collection-layout.js',
    'mark-designer/web/engine-status.js', 'mark-designer/web/reference-collection.js',
    'mark-designer/web/reference-panel.js', 'mark-designer/web/timber-plan.js',
    'mark-designer/web/hyperwood.js', 'mark-designer/web/sofa-project.js',
    'mark-designer/web/room-fit-core.js', 'mark-designer/web/room-fit-ui.js',
    'mark-designer/web/workshop-ideas.js', 'mark-designer/web/workshop-ideas.json',
    'mark-designer/web/examples/berjer-finished.webp', 'mark-designer/web/examples/berjer-layers.webp',
    'mark-designer/web/examples/berjer-frame.mark.json',
    'mark-designer/web/template-finder.js', 'mark-designer/web/catalogue-lookup.js',
    'mark-designer/web/bend-commands.js', 'mark-designer/web/bending.js',
    'mark-designer/web/material-editor.js', 'mark-designer/web/camera.js',
    'mark-designer/web/cnc.js', 'mark-designer/web/commons.js',
    'mark-designer/web/edit-commands.js', 'mark-designer/web/inspiration.js',
    'mark-designer/web/language-ui.js', 'mark-designer/web/language.js',
    'mark-designer/web/learning.js', 'mark-designer/web/project-files.js',
    'mark-designer/web/joinery-engine.js', 'mark-designer/web/joinery-export.js',
    'mark-designer/web/joinery-panel.js', 'mark-designer/web/joinery-panel.css',
    'mark-designer/web/skill-learner.js', 'mark-designer/web/skills-panel.js',
    'mark-designer/web/turkish-boards.json', 'mark-designer/web/workshop-skills.json',
    'mark-designer/web/sizes.js', 'mark-designer/web/studio-render.js',
    'mark-designer/web/auto-outline.js', 'mark-designer/web/cad-references.js',
    'mark-designer/web/mask.js', 'mark-designer/web/offline/export-archive.js',
    'mark-designer/web/offline/job-store.js', 'mark-designer/web/offline/worker-client.js',
    'mark-designer/web/studio.css', 'mark-designer/web/studio.js',
    'mark-designer/web/app.js', 'mark-designer/web/clip-prompts.json',
    'mark-designer/web/clip-web.js', 'mark-designer/web/designer-push-sw.js',
    'mark-designer/web/furniture.js', 'mark-designer/web/geometry-check.js',
    'mark-designer/web/hardware.js', 'mark-designer/web/index.html',
    'mark-designer/web/jobs.js', 'mark-designer/web/mark-face.svg',
    'mark-designer/web/mark-voice-bridge.js', 'mark-designer/web/offline/export-worker.js',
    'mark-designer/web/offline/static-host.js', 'mark-designer/web/offline/tools.js',
    'mark-designer/web/orbit.js', 'mark-designer/web/pieces.js',
    'mark-designer/web/push-client.js', 'mark-designer/web/step-browser.js',
    'mark-designer/web/styles.css', 'mark-designer/web/trace.js'
  ]);
  // Public install assets only. Keep application data, arbitrary files and
  // download directories out of the loopback server's allowlist.
  const publicAppFiles=new Set([
    'platform/billing-watch.css', 'platform/billing-watch.js',
    'platform/subscription-requests.css', 'platform/subscription-requests.js',
    'platform/tilawa/console.css', 'platform/tilawa/console.js',
    'platform/tilawa/hub.css', 'platform/tilawa/hub.js',
    'platform/tilawa/usage.css', 'platform/tilawa/usage.js',
    'management/dashboard.js', 'management/dashboard.css', 'management/status-settings.js','management/reward-rules.js',
    'management/icon-192.png', 'android-updates/icon-192.png',
    ...['accounting','showroom'].flatMap(app=>
      ['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].map(name=>app+'/'+name)),
    'chat/access.css', 'chat/app.js', 'chat/brand.css',
    'chat/brand.js', 'chat/fonts/alexandria.woff2', 'chat/fonts/manrope.woff2',
    'chat/icon-180.png', 'chat/icon-192.png', 'chat/icon-512.png',
    'chat/index.html', 'chat/login-sad.svg', 'chat/manifest.webmanifest', 'chat/scroll-progress.js',
    'chat/team-card.css', 'chat/wow-faces.svg', 'platform/account-password.css', 'platform/account-password.js',
    'platform/subscription-usage.css', 'platform/subscription-usage.js',
    'platform/assistant/guide-call.css', 'platform/assistant/guide-call.js', 'platform/assistant/guide-help.js',
    'platform/assistant/brain.js', 'platform/assistant/commands.js', 'platform/assistant/companies.js',
    'platform/assistant/editor.js', 'platform/assistant/editor.css', 'platform/assistant/executor.js', 'platform/assistant/services.js',
    'platform/assistant/company-data.js', 'platform/assistant/control.js', 'platform/assistant/labels.js',
    'platform/assistant/panel.css', 'platform/assistant/panel.js', 'platform/assistant/understand.js',
    'platform/admin-controls.css', 'platform/admin-controls.js', 'platform/operations-design.css', 'platform/commercial-insights.css',
    'platform/admin-audio.js', 'platform/admin-icon-192.png', 'platform/admin-emoji.css', 'platform/admin-emoji.js',
    'platform/admin-screen.js', 'platform/admin-shell.js', 'platform/analytics.js', 'platform/announcements.js',
    'platform/app-catalog.js', 'platform/app-center.css', 'platform/app-center.js',
    'platform/briefing-audio/ar.mp3', 'platform/briefing-audio/en.mp3', 'platform/briefing-audio/fr.mp3',
    'platform/briefing-audio/ru.mp3', 'platform/briefing-audio/tr.mp3', 'platform/company-brand.css',
    'platform/company-brand.js', 'platform/company-create-plan.css', 'platform/company-create-plan.js',
    'platform/company-inspect.css', 'platform/company-inspect.js', 'platform/company-monitor.css',
    'platform/company-monitor.js', 'platform/dashboard.css', 'platform/dashboard.js',
    'platform/developer-entry.js', 'platform/enrollment.css', 'platform/home-command-center.css',
    'platform/hosting-billing.css', 'platform/hosting-billing.js', 'platform/index.html',
    'platform/install.js', 'platform/invite-links.css', 'platform/login-experience.css',
    'platform/login-experience.js', 'platform/manifest.webmanifest', 'platform/manufacturing-control.css',
    'platform/manufacturing-control.js', 'platform/market.css', 'platform/market.js',
    'platform/owner-alert-device.js', 'platform/owner-alerts.css', 'platform/owner-alerts.js',
    'platform/preferences.js', 'platform/pricing-cards.js', 'platform/qr-invite.js',
    'platform/relay.js', 'platform/robot-briefing.js', 'platform/section-assistant.js',
    'platform/section-center.js', 'platform/server-guide-speech.js',
    'platform/server-guide.css', 'platform/server-guide.js', 'platform/server-reader.css',
    'platform/server-reader.js', 'platform/server-robot.css', 'platform/server-robot.js',
    'platform/smart-home.css', 'platform/smart-home.js', 'platform/subscription-clocks.js',
    'platform/support-tools.css', 'platform/support.js',
  ]);
  const names=new Set();
  for(const item of manifest.elements){
    assert.equal(item?.type,'Literal');assert.equal(typeof item.value,'string');
    // The actual installer excludes external manifest references. The fixture never serves or visits them.
    if(!item.value.startsWith('./')){assert.match(item.value,/^https:\/\//);continue;}
    if(item.value==='./'||item.value==='./index.html')continue;
    const url=new URL(item.value,'http://fixture.invalid/'),relative=url.pathname.slice(1);
    if(relative==='mark-designer/web/index.html'&&url.searchParams.has('collection')){
      assert.match(item.value,/^\.\/mark-designer\/web\/index\.html\?v=\d+&collection=1$/);
    }else assert.match(item.value,/^\.\/[A-Za-z0-9_./-]+(?:\?v=[A-Za-z0-9_.-]+)?$/);
    assert.equal(relative.split('/').some(piece=>piece==='..'||piece.startsWith('.')),false);
    assert.ok(!relative.includes('/')||publicDesignerFiles.has(relative)||['modules','assets','vendor'].includes(relative.split('/')[0])||publicAppFiles.has(relative),'Only public shell directories may be read: '+relative);
    assert.ok(mime[path.extname(relative)],'Unsupported public asset type: '+relative);
    names.add(relative);
    files.set(url.pathname+url.search,{relative,type:mime[path.extname(relative)]});
  }
  // All worker imports must already belong to the explicit shell list; no wildcard file server exists.
  for(const name of ['install-identity.js','modules/platform/push/wow-push-sw.js','modules/platform/push/wow-push-device.js'])assert.ok(names.has(name),'Missing allowed worker import '+name);
  await Promise.all([...files.values()].filter(file=>file.relative).map(async file=>{file.body=await fs.readFile(path.join(base,file.relative));}));
  assert.ok(files.has(track));assert.ok(files.has('/modules/gallery/music.js?v=1'));assert.ok(files.has('/modules/gallery/styles.css?v=765'));
  const audio=files.get(track).body;assert.ok(audio.length>0&&audio.length<=200000);
  return {files,audio,cacheName:cache.value,digest:createHash('sha256').update(audio).digest('hex')};
}

async function main(){
  const fixture=await fixtureFiles();
  if(process.argv.includes('--check-fixture')){
    console.log('Offline music fixture static validation: actual worker, '+fixture.files.size+' exact public shell URLs, synthetic HTML, '+fixture.audio.length+'-byte original MP3.');
    return;
  }
  let origin='',trackRequests=0;const rejected=[],serverErrors=[];
  const tls=process.platform==='win32'?windowsLoopbackTLS():null;
  const server=tls?https.createServer(tls.options):http.createServer();
  server.on('request',(request,response)=>{
    try{
      const url=new URL(request.url,origin);
      const allowed=url.origin===origin&&['GET','HEAD'].includes(request.method)&&fixture.files.get(url.pathname+url.search);
      if(!allowed){rejected.push(request.url);response.writeHead(404).end();return;}
      if(url.pathname===track)trackRequests++;
      const worker=url.pathname==='/sw.js';
      response.writeHead(200,{
        'Content-Type':/^(?:text\/|application\/(?:javascript|json)$|image\/svg\+xml$)/.test(allowed.type)?allowed.type+'; charset=utf-8':allowed.type,
        'Content-Length':allowed.body.length,'X-Content-Type-Options':'nosniff',
        // Public cache policy is intentional. CDP disables/clears the HTTP cache so CacheStorage is the only warm source.
        'Cache-Control':worker||allowed.type==='text/html'?'no-cache':'public, max-age=31536000, immutable',
        'Content-Security-Policy':"default-src 'none'; script-src 'self'"+(worker?'':" 'unsafe-inline'")+"; worker-src 'self'; connect-src 'self'; media-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'"
      });
      response.end(request.method==='HEAD'?undefined:allowed.body);
    }catch(error){serverErrors.push(error.message);if(!response.headersSent)response.writeHead(500);response.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  origin=(tls?'https://':'http://')+'127.0.0.1:'+server.address().port;
  let browser;
  const watchdog=setTimeout(()=>{console.error('Offline music fixture exceeded its 90-second limit.');process.exit(1);},90000);watchdog.unref();
  try{
    const args=['--no-sandbox'];if(tls)args.push('--ignore-certificate-errors-spki-list='+tls.pin);
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args,timeout:20000});
    const context=await browser.newContext({viewport:{width:390,height:820}}),external=[],errors=[];
    context.on('request',request=>{const url=new URL(request.url());if(['http:','https:'].includes(url.protocol)&&url.origin!==origin)external.push(request.url());});
    const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));
    const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await page.goto(origin+'/',{waitUntil:'load'});
    assert.equal(trackRequests,0,'Mounting the synthetic controller must not load its audio.');
    await page.evaluate(()=>{
      window.installState='installing';
      navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(()=>navigator.serviceWorker.ready)
        .then(()=>{window.installState='ready';}).catch(error=>{window.installState=String(error);});
    });
    await page.waitForFunction(()=>window.installState!=='installing');assert.equal(await page.evaluate(()=>installState),'ready');
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL===location.origin+'/sw.js');
    const cached=await page.evaluate(async({cacheName,track})=>{
      const cache=await caches.open(cacheName),response=await cache.match(track);if(!response)return null;
      const bytes=await response.arrayBuffer(),digest=await crypto.subtle.digest('SHA-256',bytes);
      return {status:response.status,length:bytes.byteLength,digest:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')};
    },{cacheName:fixture.cacheName,track});
    assert.deepEqual(cached,{status:200,length:fixture.audio.length,digest:fixture.digest});
    assert.equal(trackRequests,1,'The real precache must fetch exactly one complete track.');
    await cdp.send('Network.clearBrowserCache');
    const installedRequests=trackRequests;
    const requestRange=async()=>{
      const observed=page.waitForResponse(response=>new URL(response.url()).pathname===track);
      const result=await page.evaluate(async track=>{
        // reload excludes a stale HTTP-cache fallback; the service-worker CacheStorage policy still applies.
        const response=await fetch(track,{cache:'reload',headers:{Range:'bytes=0-1'}});
        return {status:response.status,range:response.headers.get('content-range'),length:response.headers.get('content-length'),
          accept:response.headers.get('accept-ranges'),type:response.headers.get('content-type'),bytes:Array.from(new Uint8Array(await response.arrayBuffer()))};
      },track);
      assert.equal((await observed).fromServiceWorker(),true);
      assert.deepEqual(result,{status:206,range:'bytes 0-1/'+fixture.audio.length,length:'2',accept:'bytes',type:'audio/mpeg',bytes:[...fixture.audio.subarray(0,2)]});
    };
    await requestRange();assert.equal(trackRequests,installedRequests,'An online warm range must not fetch the server track.');
    await context.setOffline(true);await requestRange();
    const excerptPath='/assets/prayer/makkah-sai-excerpt.mp3';
    const excerptResponse=page.waitForResponse(response=>new URL(response.url()).pathname===excerptPath);
    const excerpt=await page.evaluate(async path=>{
      const response=await fetch(path);
      if(!response.ok)throw Error('Missing offline prayer excerpt');
      const data=await response.arrayBuffer(),audio=new AudioContext();
      try{
        const decoded=await audio.decodeAudioData(data);
        const channel=decoded.getChannelData(0);
        let power=0;for(const sample of channel)power+=sample*sample;
        return {duration:decoded.duration,channels:decoded.numberOfChannels,rms:Math.sqrt(power/channel.length)};
      }finally{await audio.close();}
    },excerptPath);
    assert.equal((await excerptResponse).fromServiceWorker(),true);
    assert.ok(excerpt.duration>19&&excerpt.duration<20);assert.equal(excerpt.channels,1);assert.ok(excerpt.rms>.05);
    const mediaResponse=page.waitForResponse(response=>new URL(response.url()).pathname===track);
    await page.getByRole('button',{name:'Play music',exact:true}).click();
    assert.equal((await mediaResponse).fromServiceWorker(),true);
    await page.waitForFunction(()=>{const audio=document.querySelector('audio');return !audio.paused&&audio.currentTime>.15;});
    const playing=await page.locator('audio').evaluate(audio=>({muted:audio.muted,loop:audio.loop,duration:audio.duration,source:audio.currentSrc}));
    assert.equal(playing.muted,true);assert.equal(playing.loop,true);assert.ok(playing.duration>15&&playing.duration<17);assert.equal(playing.source,origin+track);
    assert.equal(await page.getByRole('button',{name:'Pause music',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(trackRequests,installedRequests,'Offline native playback must add no server track request.');
    await page.evaluate(()=>music.dispose());assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(rejected,[]);assert.deepEqual(serverErrors,[]);
    console.log('PASS: actual root sw.js precached the exact original MP3; online/offline byte ranges returned cached 206 headers and exact bytes; trusted muted native playback advanced offline without another server track request. No speaker/provider claim.');
  }finally{
    try{await browser?.close();}
    finally{
      try{
        await new Promise((resolve,reject)=>{
          try{server.close(error=>error?reject(error):resolve());}
          finally{server.closeAllConnections?.();}
        });
      }finally{clearTimeout(watchdog);}
    }
  }
}
main().catch(error=>{console.error(error.stack||error.message);process.exitCode=1;});
