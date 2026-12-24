import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {parse} from 'acorn';

// Compact indentation and horizontal whitespace around delimiters between real JS tokens.
// Keep line breaks, directives, template strings and licenses intact.
function compactLoginScript(source){
  if(source.length<10000)return source;
  let start=0,previousEnd=0;
  const parts=[];
  parse(source,{ecmaVersion:'latest',onComment(block,text,from,to){
    // Strip standalone prose only. The newline remains an ASI boundary.
    if(block || /[!@#©]|licen[cs]e|copyright|SPDX/i.test(text))return;
    const line=source.lastIndexOf('\n',from-1)+1;
    if(line<start||!/^[ \t]*$/.test(source.slice(line,from)))return;
    parts.push(source.slice(start,line));start=to;
  },onToken(token){
    const end=token.start,boundary=previousEnd;
    previousEnd=token.end;
    if(end<=start||source.charCodeAt(end-1)!==32&&source.charCodeAt(end-1)!==9)return;
    let i=end;
    while(i>boundary&&(source.charCodeAt(i-1)===32||source.charCodeAt(i-1)===9))i--;
    const separator=i===boundary&&i>0&&(',;:({[='.includes(source[i-1])||['=', '=>', ';', ',', ')', ']', '{', '}'].includes(token.type.label));
    if(separator||i>boundary&&source.charCodeAt(i-1)===10){
      parts.push(source.slice(start,i));
      start=end;
    }
  }});
  return parts.join('')+source.slice(start);
}

// The original sheets still load in full, in order, in the workspace. Keep
// their login palette, motion, wallpaper choices and launch artwork in the
// first document, without parsing signed-in-only layouts twice. If a sheet
// is reorganized, fall back to the original and let the size checks flag it.
function entryStyles(file,source){
  let css=source;
  if(file==='chat/access.css'){
    const palette=source.indexOf('/* A shared palette for foreground icons');
    const progress=source.indexOf('/* Scroll progress');
    const pattern=source.indexOf('/* The shared pattern is only ink');
    const options=source.indexOf('\nhtml:is([data-wf-chat-app],[data-mark-app]) .wow-paper-options{');
    if(palette<0||progress<=palette||pattern<=progress||options<=pattern)return source;
    css=source.slice(palette,progress)+source.slice(pattern,options);
  }else if(file==='modules/business-apps/apps.css'){
    const workspace=source.indexOf('\n@media screen {\n  /* Keep shared notices and tools');
    if(workspace<0)return source;
    css=source.slice(0,workspace);
  }
  const login=/#wfAccountLock|\.wf-login-|\.wow-mascot|--login-/g;
  return css===source||css.match(login)?.length===source.match(login)?.length?css:source;
}

// Keep the real account lock, its listeners, and its form in one document.
// Only the initial APK GET uses this path. The parser can display the form
// before it has a second parcel containing the noncritical workspace.
function entryFirst(html, read, files, generated, release, chat, native) {
  // Keep device identity proof and offline grants in the first parcel.
  // The business record sync engine, install guide and permission UI belong
  // to the workspace. Preserve their original deferred order before init.
  const auth=new Set([
    'chat/brand.js','modules/account-recovery/dialog.js','modules/customer-auth/workspace.js','accounts-policy.js',
    'accounts-data-policy.js','accounts-core.js','accounts-local-provider.js',
    'modules/platform/cloud/wow-cloud-config.js','company-install.js',
    'modules/platform/cloud/installation.js','modules/platform/offline/store.js',
    'modules/platform/offline/grant.js','modules/platform/cloud/wow-cloud-client.js',
    'wow-dialog.js','owner-invite.js','company-join.js','subscription-entry.js',
    'accounts-access.js','modules/business-apps/routes.js'
  ]);
  const first=[];
  const css=['modules/account-recovery/dialog.css','accounts-access.css','subscription-entry.css','chat/brand.css','chat/access.css','wow-dialog.css',
    'modules/business-apps/apps.css'];
  // Management signs in before subscription-workspace.css arrives. Reuse
  // its own palette (including dark mode), not the shared Chat fallback.
  let ownerPalette='';
  if(native&&!chat){
    const styles=read('subscription-workspace.css').toString().replaceAll('\r\n','\n');
    const start=styles.indexOf('@media screen {\n  html[data-wow-edition=management] {');
    const end=styles.indexOf('\n}',start);
    if(start<0||end<0)throw Error('Review management entry palette');
    ownerPalette=styles.slice(start,end+2);
    if(!ownerPalette.includes('--login-button:')||/<\/style/i.test(ownerPalette))throw Error('Invalid management entry palette');
  }
  const critical=css.map(file=>{
    // Normalize the way the HTML parser does, so Windows checkouts share the same entry budget.
    const raw=read(file).toString().replaceAll('\r\n','\n');
    const source=chat?raw:entryStyles(file,raw);
    if(/<\/style/i.test(source))throw Error('Unexpected entry style');
    return file.startsWith('chat/')?source.replaceAll('url("./','url("/chat/'):source;
  }).join('\n');
  const source=html.replace(/<script src="([^"]+)"( defer)?><\/script>/g,(tag,url,defer)=>{
    const key=url.replace(/^\.\//,''),file=key.split('?')[0];
    if(!auth.delete(file))return tag;
    const raw=read(file).toString();
    // Keep the configuration verbatim for deployments that substitute this exact block.
    const js=compactLoginScript(file.endsWith('/wow-cloud-config.js')?raw:raw.replaceAll('\r\n','\n'));
    if(/<\/script|document\.currentScript/i.test(js))throw Error('Review inline entry script '+file);
    files.delete(key);
    if(!defer)return '<script>'+js+'</script>';
    first.push('<script>'+js+'</script>');
    return '';
  });
  if(auth.size)throw Error('Missing entry dependencies: '+[...auth].join(','));
  const start=source.indexOf('<script id="wf-qr-bundled">');
  const closeHead=source.indexOf('</head>',start);
  const body=source.indexOf('<body>');
  const end=source.indexOf('<div class="toast-box" id="toastBox">',body);
  if(start<0||closeHead<start||body<closeHead||end<body)throw Error('Review public entry boundaries');
  // Move unrelated deferred scripts behind the lock, keeping execution order.
  const later=[];
  // The gate already carries its own complete CSS. Keep the original cascade
  // in the workspace, without blocking sign-in on separate WebView requests.
  const head=source.slice(0,start).replace(/<script src="[^"]+" defer><\/script>|<link rel="stylesheet" href="[^"]+">/g,tag=>{
    later.push(tag);return '';
  });
  const tail=later.join('\n')+source.slice(start,closeHead)+source.slice(end);
  const markup=compact(tail,read,files,generated,release,chat);
  const name='__wow_business__/workspace-'+release+'.js';
  // A synchronous parser-inserted script continues parsing signed static HTML.
  // Never accept runtime text, and never replace a document that's already open.
  generated.set(name,Buffer.from('if(document.readyState==="loading"&&document.currentScript?.id==="wfWorkspaceParcel")document.write('+JSON.stringify(markup)+');'));
  files.add(name);
  const accountingFavicon=read('accounting/index.html').toString().match(/href="(\/accounting\/icon-192\.png(?:\?v=\d+)?)"/)?.[1];
  if(!accountingFavicon)throw Error('Accounting favicon path missing');
  const warm='<link rel="preload" as="font" href="/chat/fonts/alexandria.woff2" type="font/woff2" crossorigin>'+
    // The signed pack already contains both icons. Preload just the matching
    // one on this origin so the form can reuse it before the workspace arrives.
    (chat?'':'<script>(()=>{const app=location.pathname.split("/")[1];'+
      'if(app!=="accounting"&&app!=="showroom"&&!window.WFAndroidEdition?.management)return;'+
      'const logo=document.createElement("link");logo.rel="preload";logo.as="image";'+
      'logo.href=window.WFAndroidEdition?.management?"/management/icon-192.png":app==="accounting"?'+
      JSON.stringify(accountingFavicon)+':"/showroom/icon-192.png";document.head.append(logo)})();</script>')+
    '<script>(()=>{document.documentElement.classList.add("wf-booting");'+
    'document.addEventListener("DOMContentLoaded",()=>document.getElementById("wfEarlyLook")?.remove(),{once:true});})();</script>';
  const cover=source.slice(body,end);
  const parcel='<script id="wfWorkspaceParcel" src="'+name+'" onerror="window.WFStartupCover?.show();window.WFStartupCover?.fail()"></script>';
  // Use the same trusted parser continuation for all launches. Only a real,
  // already-built sign-in form may get priority over parsing the workspace.
  // Preserve parser order and DOMContentLoaded, including early form edits.
  const continuation=native?'<script>(()=>{const login=!location.search&&!location.hash&&'+
    'document.documentElement.dataset.wfAccountState==="locked"&&'+
    'document.querySelector("#wfAccountLock:not([hidden]) #wfAccountLoginUsername");'+
    'document.write(login?'+JSON.stringify(parcel.replace(name,name+'?entry=1')).replaceAll('<','\\u003c')+':'+
    JSON.stringify(parcel).replaceAll('<','\\u003c')+');})();</script>':parcel;
  return head+warm+'<style id="wfEarlyLook">*{box-sizing:border-box}body{margin:0}'+critical+
    ownerPalette+'</style></head>'+cover+first.join('\n')+
    (chat?'<script>window.WFAccountAccess?.prepareBusinessEntry?.()</script>':'')+
    continuation;
}

// WebView serializes each intercepted resource through the platform channel.
// Keep the cascade in place. Only combine self-contained deferred closures;
// preserve script attributes, script-relative imports and independent globals.
function compact(html, read, files, generated, release, chat) {
  const replacement=new Map();
  let group=[];
  function flush(){
    if(group.length>1){
      const filename='__wow_business__/boot-'+release+'-'+generated.size+'.js';
      generated.set(filename,Buffer.from(group.map(({js})=>js).join('\n;\n')));
      files.add(filename);
      for(const {tag,url} of group){
        files.delete(url);
        replacement.set(tag,tag===group[0].tag?'<script src="'+filename+'" defer></script>':'');
      }
    }
    group=[];
  }
  for(const [tag,raw] of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)){
    if(tag!=='<script src="'+raw+'" defer></script>'){flush();continue;}
    const url=raw.replace(/^\.\//,''),js=read(url.split('?')[0]).toString();
    if(/currentScript|import\s*\(/.test(js)){flush();continue;}
    const tree=parse(js,{ecmaVersion:'latest'});
    if(!tree.body.every(n=>n.type==='EmptyStatement'||(n.type==='ExpressionStatement'&&
      n.expression.type==='CallExpression'&&['FunctionExpression','ArrowFunctionExpression'].includes(n.expression.callee.type)))){
      flush();continue;
    }
    group.push({tag,url,js:chat?js:compactLoginScript(js)});
  }
  flush();
  return html.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g,tag=>replacement.get(tag)??tag)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(tag,raw)=>{
      const url=raw.replace(/^\.\//,''),file=url.split('?')[0];
      let css=read(file).toString();
      // Resolve only static, quoted, local image/font references against the
      // original sheet. Leave imports and unfamiliar URLs to the browser.
      if(!chat)css=css.replace(/url\((["'])((?:\.{1,2}\/)*[a-zA-Z0-9_-][a-zA-Z0-9_/-]*\.[a-zA-Z0-9]+(?:\?v=[0-9.]+)?)\1\)/g,
        (tag,quote,asset)=>{
          const resolved=path.posix.join(path.posix.dirname(file),asset);
          return resolved.startsWith('../')?tag:'url('+quote+'/'+resolved+quote+')';
        });
      if(/@import|<\/style|url\((?!['"]?(?:data:|\/|https?:|#))/i.test(css))return tag;
      files.delete(url);
      return '<style>'+css+'</style>';
    });
}

// Accounting cannot open the Management owner application cards. Leaving
// these selectors in its CSS makes dialog/ARIA changes invalidate owner layout.
const managementOwnerSelectors=new Set([
  'html[data-owner-view=apps] #mkWork .wf-owner-bar:has(strong[aria-expanded=true])',
  'html[data-owner-view=apps] #mkWork .wf-owner-brand:has(strong[aria-expanded=true])',
  'html[data-wow-edition=management][data-owner-view=apps] #page-dashboard #mkWork .wf-owner-bar:has(strong[aria-expanded=true])',
  'html[data-wow-edition=management][data-owner-view=apps] #mkWork .wf-owner-bar:has(strong[aria-expanded=true])::before'
]);
function accountingManagementStyles(bytes){
  const rules=/^[\t ]*(html\[data-(?:owner-view|wow-edition)[^\r\n{]*)\{[^{}]*\}/gm;
  return Buffer.from(bytes.toString('utf8').replace(rules,
    (rule,selector)=>managementOwnerSelectors.has(selector.trim())?'':rule));
}

// APK assets only. Do not mirror the project tree, a WebView cache or a logged-in session.
export function buildBusinessStartup(root, chat=false, lazy=new Map(), management=false, accounting=false) {
  if(Number(chat)+Number(management)+Number(accounting)>1)throw Error("Choose one signed workspace");
  const native=chat||management;

  let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  // Only the full Mark shell can enter the designer. Keep the template
  // and its runtime there. A signed business/Chat document never activates
  // those entry points, but used to allocate them on every cold launch.
  const template=/<template id="cad-runtime-scripts">[\s\S]*?<\/template>/;
  if (!template.test(html)) throw Error('Review designer template boundary');
  html=html.replace(template,'');
  const excluded=new Set(['cad-entry.js','mark-designer-entry.js','modules/cad/smart-studio-entry.js']);
  if(chat)excluded.add('modules/business-apps/home.js');
  html=html.replace(/<script src="([^"]+)" defer><\/script>/g,
    (tag,url)=>excluded.has(url.split('?')[0])?'':tag);
  // Defer the signed guide until the workspace loads.
  {
    const anchors=html.match(/<script src="management\/dashboard\.js\?v=\d+" defer><\/script>/g);
    if(anchors?.length!==1)throw Error('Missing or ambiguous WOW Management entry');
    const [anchor]=anchors;
    html=html.replace(anchor,'<link rel="stylesheet" href="platform/assistant/guide-call.css?v=807">'+
      '<script src="platform/assistant/guide-call.js?v=809" defer></script>'+
      '<link rel="stylesheet" href="management/robot-drafts.css?v=807"><script src="management/robot-drafts.js?v=807" defer></script><script src="management/robot-speech.js?v=807" defer></script><script src="management/robot-ledger.js?v=807" defer></script><script src="management/robot-pdf.js?v=807" defer></script><script src="management/robot-actions.js?v=807" defer></script><script src="management/suite-index.js?v=804" defer></script><script src="management/guide.js?v=805" defer></script>'+
      (management?'':'<script src="management/owner-entry.js?v=807" defer></script>')+anchor);
  }
  const release=html.match(/src="app-updates\.js\?v=(\d+)" defer data-release="\1"/)?.[1];
  if (!release || !fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('wow-furniture-v'+release+'-cloud'))
    throw Error('Mismatched application and worker');
  // Only a signed, bundled Android entry may bypass the browser precache.
  if(!chat)html=html.replace('defer data-release="'+release+'"','defer data-release="'+release+'" data-wow-pack="1"');
  const files=new Set(['index.html','developer-portrait.jpg','chat/fonts/alexandria.woff2','chat/fonts/manrope.woff2']);
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
    const url=m[1].replace(/^\.\//,'');
    if (!/\.(?:m?js|css)(?:\?|$)/.test(url)) continue;
    if (!/^[a-zA-Z0-9_./-]+\.(?:m?js|css)(?:\?v=[0-9.]+)?$/.test(url) || url.includes('..') || url.startsWith('/'))
      throw Error('Review new public application dependency');
    files.add(url);
  }
  for (const name of ['modules/platform/cloud/wow-cloud-config.js','modules/platform/cloud/wow-cloud-client.js','modules/platform/offline/grant.js','accounts-access.js']) {
    if (![...files].some(url=>url.startsWith(name+'?v='))) throw Error('Missing company module '+name);
  }
  for(const app of ['accounting','showroom']){
    files.add(app+'/manifest.webmanifest');
    for(const size of [180,192,512]){
      const file=app+'/icon-'+size+'.png';
      files.add(file);files.add(file+'?v=626');
    }
    const entry=read(app+'/index.html').toString();
    const manifest=read(app+'/manifest.webmanifest').toString();
    for(const [,icon] of (entry+manifest).matchAll(/"(\/(?:accounting|showroom)\/icon-(?:180|192|512)\.png\?v=\d+)"/g)){
      if(icon.startsWith('/'+app+'/'))files.add(icon.slice(1));
    }
  }
  function read(file){
    const p=path.resolve(root,file);
    if(!fs.realpathSync(p).startsWith(fs.realpathSync(root)+path.sep))throw Error('Outside application root');
    const bytes=fs.readFileSync(p);
    if (!bytes.length || /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|sb_secret_[a-zA-Z0-9_-]/.test(bytes.toString('latin1'))) throw Error('Invalid public asset '+file);
    return accounting&&file==='management/dashboard.css'?accountingManagementStyles(bytes):bytes;
  }
  // Modules loaded after permission checks, rather than in the initial HTML.
  const secondary=['cashboxes.mjs?v=843','modules/finance/workspace.js?v=841',
    'assets/wow-reward-50.jpg','assets/wow-reward-100.jpg','assets/wow-reward-ivory.webp','assets/wow-furniture-logo.svg',
    'vendor/zxing-browser.min.js?v=26','vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs',
    'modules/finance/core.js?v=783','modules/files/core.js?v=760','modules/files/device-tools.css?v=656'];
  for(const url of secondary){
    if(!fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./"+url+"'"))
      throw Error('Review changed offline dependency '+url);
    files.add(url);
  }
  files.add('management/icon-192.png');
  // Camera effects must be present before the first call, including offline.
  // Reuse the reviewed allowlist. The native reader opens a slice per request.
  if(chat){
    // Only ten sealed masters are distributed. No decrypted data, keys, or
    // grant responses enter the installer, the HTML, or the startup JS.
    html=html.replace(/<html\b/i,'<html data-wow-guide-pack="821"');
    for(const audience of ['owner','employee'])for(const locale of ['ar','en','fr','tr','ru'])
      files.add('chat/rewards-guide/821/'+audience+'-'+locale+'.bin');
    const camera=JSON.parse(read('scripts/business-local-assets.json').toString('utf8'));
    for(const [file,versions] of Object.entries(camera)){
      if(!file.startsWith('vendor/mediapipe-call-1/')&&!file.startsWith('assets/call-backgrounds/')&&
         file!=='modules/chat/video-effects-worker.js')continue;
      if(!file.split('/').every(part=>/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part)))throw Error('Invalid camera asset');
      files.add(file);
      for(const version of versions)files.add(file+'?v='+version);
    }
  }
  if(management)files.add('assets/mark-chat-doodles.svg?v=293');
  if(management)for(const voice of ['fable','alloy','cedar','verse','ash','onyx'])files.add('assets/robot-voice-preview/'+voice+'.mp3');
  if(management)for(const n of [1,2,3])files.add('assets/mark-server-guide/ar-'+n+'.mp3');
  // These files are normally inserted by the owner shell as it is parsed.
  // Keep the management login independent of the browser cache and the network.
  if(management)for(const file of ['messages.css','calls.css','display.js','calls.js','messages.js']){
    files.add('modules/founder-contact/'+file+'?v=760');
  }
  if(native)for(const url of ['assets/country-flags/sy.svg','assets/noto-animated-emoji/thumbs-up.webp','assets/noto-animated-emoji/red-heart.webp','assets/noto-animated-emoji/tears-of-joy.webp','assets/noto-animated-emoji/party-popper.webp',
    'assets/mark-robot-logo.svg','assets/mark-section/designer.webp','assets/mark-section/cad.webp','assets/mark-section/chat.webp',
    'chat/manifest.webmanifest?v=822','chat/icon-180.png?v=822','chat/icon-192.png?v=822',
    'chat/icon-512.png?v=822','chat/wow-faces.svg?v=610','chat/login-sad.svg?v=1','management/icon-192.png',
    'app-icon-192.png?v=224','app-icon-512.png?v=224','favicon-32.png?v=224','manifest.json?v=276',
    'assets/mark-face.svg','vendor/motion-15.0.2/dom-mini.js'])files.add(url);
  const generated=new Map();
  generated.set('index.html',Buffer.from(entryFirst(html,read,files,generated,release,chat,native)));
  const types={'.bin':'application/octet-stream','.wasm':'application/wasm','.tflite':'application/octet-stream','.txt':'text/plain','.mp3':'audio/mpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.css':'text/css','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
  const data=[],index={},offsets=new Map();
  // Flutter resolves these assets locally on first use, even without a connection.
  // Match by file so every version alias shares the same immutable payload.
  // The native Chat reader expects numeric offsets for its entire pack.
  const onDemand=new Set([...secondary.map(url=>url.split('?')[0]),
    'developer-portrait.jpg','accounting/icon-512.png','showroom/icon-512.png']);
  function storeAsset(file,ext,bytes){
    if(bytes.length>16*1024*1024)throw Error('Oversized secondary asset '+file);
    const key='wow-static/'+createHash('sha256').update(bytes).digest('hex')+ext;
    lazy.set(key,bytes);
    return key;
  }
  let offset=0;
  for(const url of files){
    const file=url.split('?')[0],type=types[path.extname(file)];
    if(!type)throw Error('Unknown asset type '+file);
    if(!offsets.has(file)){
      const bytes=generated.get(file)||read(file);
      // Keep the parser and first sign-in form resident. Large deferred
      // closures can be read once from signed APK assets, then released.
      const deferredBoot=generated.has(file)&&file.startsWith('__wow_business__/boot-')&&bytes.length>=128*1024;
      if(!native&&(deferredBoot||onDemand.has(file)&&!generated.has(file))){
        offsets.set(file,[type,storeAsset(file,path.extname(file),bytes),bytes.length]);
      }else{
        offsets.set(file,[type,offset,bytes.length]);
        data.push(bytes);offset+=bytes.length;
      }
    }
    index['/'+url]=offsets.get(file);
  }
  // Keep secondary assets out of the resident bootstrap. Each allowlisted URL
  // points to an immutable APK asset. No directory scanning or session cache.
  if(!native){
    const extras=JSON.parse(fs.readFileSync(path.join(root,'scripts/business-local-assets.json'),'utf8'));
    const mime={...types,'.ttf':'font/ttf','.pfb':'application/octet-stream','.wasm':'application/wasm',
      '.mp3':'audio/mpeg','.tflite':'application/octet-stream','.bcmap':'application/octet-stream',
      '.txt':'text/plain','.md':'text/plain'};
    for(const [file,versions] of Object.entries(extras)){
      const license=/^(?:LICENSE|NOTICE|CREDITS)(?:[_.-]|$)/.test(path.basename(file));
      const ext=path.extname(file)||(license?'.txt':'');
      if(!Object.hasOwn(mime,ext)||!file.split('/').every(x=>/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(x))||
        !Array.isArray(versions)||!versions.every(v=>typeof v==='string'&&/^\d+(?:\.\d+)*$/.test(v)))
        throw Error('Unreviewed asset '+file);
      const urls=[file,...versions.map(v=>file+'?v='+v)].map(x=>'/'+x).filter(x=>!Object.hasOwn(index,x));
      if(!urls.length)continue;
      const bytes=read(file);
      const key=storeAsset(file,ext,bytes);
      for(const url of urls)index[url]=[mime[ext],key,bytes.length];
    }
  }
  if(native){
    const parcel='/__wow_business__/workspace-'+release+'.js';
    index[parcel+'?entry=1']=index[parcel];
  }
  const header=Buffer.from(JSON.stringify(index)),length=Buffer.alloc(4);
  length.writeUInt32BE(header.length);
  return Buffer.concat([length,header,...data]);
}

if (process.argv[1] && fs.realpathSync(process.argv[1])===fs.realpathSync(fileURLToPath(import.meta.url))) {
  const root=process.env.WOW_BUSINESS_PUBLIC_ROOT||path.resolve(path.dirname(process.argv[1]),'..');
  const chat=process.argv[3]==='chat';
  const management=process.argv[3]==='management';
  const accounting=process.argv[3]==='accounting';
  const out=chat||management?path.resolve(process.argv[2],'wow-workspace.pack'):path.resolve(process.argv[2],'flutter_assets','wow-business.pack');
  const lazy=new Map();
  const pack=buildBusinessStartup(root,chat,lazy,management,accounting);
  if(!chat&&!management){
    const dir=path.join(path.dirname(out),'wow-static');
    fs.mkdirSync(dir,{recursive:true});
    for(const [name,bytes] of lazy)fs.writeFileSync(path.join(path.dirname(out),name),bytes);
    for(const name of fs.readdirSync(dir)){
      if(/^[0-9a-f]{64}\.[a-z0-9]{1,16}$/.test(name)&&!lazy.has('wow-static/'+name))fs.unlinkSync(path.join(dir,name));
    }
    console.log('On-demand APK assets',lazy.size,Array.from(lazy.values()).reduce((n,b)=>n+b.length,0));
  }
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,pack);
  console.log('Public WOW launch resources',pack.length);
}
