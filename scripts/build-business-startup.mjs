import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {parse} from 'acorn';

// Keep the real account lock, its listeners, and its form in one document.
// Only the initial APK GET uses this path. The parser can display the form
// before it has a second parcel containing the noncritical workspace.
function entryFirst(html, read, files, generated, release) {
  const auth=new Set([
    'chat/brand.js','modules/customer-auth/workspace.js','accounts-policy.js',
    'accounts-data-policy.js','accounts-core.js','accounts-local-provider.js',
    'modules/platform/cloud/wow-cloud-config.js','company-install.js',
    'modules/platform/cloud/installation.js','modules/platform/offline/store.js',
    'modules/platform/offline/grant.js','modules/platform/cloud/wow-cloud-client.js',
    'modules/platform/cloud/wow-cloud-sync.js','wow-dialog.js','owner-invite.js',
    'company-join.js','accounts-access.js','modules/business-apps/routes.js',
    'install-identity.js','device-dialog.js','install-guide.js','app-permissions.js'
  ]);
  const first=[];
  const css=['accounts-access.css','chat/brand.css','chat/access.css','wow-dialog.css',
    'install-guide.css','app-permissions.css','modules/business-apps/apps.css'];
  const critical=css.map(file=>{
    const source=read(file).toString();
    if(/<\/style/i.test(source))throw Error('Unexpected entry style');
    return file.startsWith('chat/')?source.replaceAll('url("./','url("/chat/'):source;
  }).join('\n');
  const source=html.replace(/<script src="([^"]+)"( defer)?><\/script>/g,(tag,url,defer)=>{
    const key=url.replace(/^\.\//,''),file=key.split('?')[0];
    if(!auth.delete(file))return tag;
    const js=read(file).toString();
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
  const markup=compact(tail,read,files,generated,release);
  const name='__wow_business__/workspace-'+release+'.js';
  // A synchronous parser-inserted script continues parsing signed static HTML.
  // Never accept runtime text, and never replace a document that's already open.
  generated.set(name,Buffer.from('if(document.readyState==="loading"&&document.currentScript?.id==="wfWorkspaceParcel")document.write('+JSON.stringify(markup)+');'));
  files.add(name);
  const warm='<link rel="preload" as="font" href="/chat/fonts/alexandria.woff2" type="font/woff2" crossorigin>'+
    '<meta id="wfBusinessArtwork" data-accounting="'+read('accounting/icon-192.png').toString('base64')+
    '" data-showroom="'+read('showroom/icon-192.png').toString('base64')+'">'+
    '<script>(()=>{document.documentElement.classList.add("wf-booting");'+
    'document.addEventListener("DOMContentLoaded",()=>document.getElementById("wfEarlyLook")?.remove(),{once:true});})();</script>';
  // The Flutter launch image is already visible; reuse the smaller sign-in
  // artwork for the web cover instead of decoding a second image.
  const cover=source.slice(body,end).replace(/icon\.src='\/'\+window\.WFBusinessApp\+'\/icon-512\.png'[^;]*;/,
    'icon.src="data:image/png;base64,"+document.getElementById("wfBusinessArtwork").dataset[window.WFBusinessApp];');
  return head+warm+'<style id="wfEarlyLook">*{box-sizing:border-box}body{margin:0}'+critical+
    '</style></head>'+cover+first.join('\n')+
    '<script id="wfWorkspaceParcel" src="'+name+'" onerror="window.WFStartupCover?.show();window.WFStartupCover?.fail()"></script>';
}

// WebView serializes each intercepted resource through the platform channel.
// Keep the cascade in place. Only combine self-contained deferred closures;
// preserve script attributes, script-relative imports and independent globals.
function compact(html, read, files, generated, release) {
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
    group.push({tag,url,js});
  }
  flush();
  return html.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g,tag=>replacement.get(tag)??tag)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(tag,raw)=>{
      const url=raw.replace(/^\.\//,''),css=read(url.split('?')[0]).toString();
      if(/@import|<\/style|url\((?!['"]?(?:data:|\/|https?:|#))/i.test(css))return tag;
      files.delete(url);
      return '<style>'+css+'</style>';
    });
}

// APK assets only. Do not mirror the project tree, a WebView cache or a logged-in session.
export function buildBusinessStartup(root) {
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const release=html.match(/src="app-updates\.js\?v=(\d+)" defer data-release="\1"/)?.[1];
  if (!release || !fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('wow-furniture-v'+release+'-cloud'))
    throw Error('Mismatched application and worker');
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
  }
  function read(file){
    const p=path.resolve(root,file);
    if(!fs.realpathSync(p).startsWith(fs.realpathSync(root)+path.sep))throw Error('Outside application root');
    const bytes=fs.readFileSync(p);
    if (!bytes.length || /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|sb_secret_[a-zA-Z0-9_-]/.test(bytes.toString('latin1'))) throw Error('Invalid public asset '+file);
    return bytes;
  }
  // Modules loaded after permission checks, rather than in the initial HTML.
  for(const url of ['cashboxes.mjs?v=2','modules/finance/workspace.js?v=656',
    'modules/finance/core.js?v=656','modules/files/core.js?v=1','modules/files/device-tools.css?v=656']){
    if(!fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./"+url+"'"))
      throw Error('Review changed offline dependency '+url);
    files.add(url);
  }
  const generated=new Map();
  generated.set('index.html',Buffer.from(entryFirst(html,read,files,generated,release)));
  const types={'.css':'text/css','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
  const data=[],index={},offsets=new Map();
  let offset=0;
  for(const url of files){
    const file=url.split('?')[0],type=types[path.extname(file)];
    if(!type)throw Error('Unknown asset type '+file);
    if(!offsets.has(file)){
      const bytes=generated.get(file)||read(file);
      offsets.set(file,[type,offset,bytes.length]);
      data.push(bytes);offset+=bytes.length;
    }
    index['/'+url]=offsets.get(file);
  }
  const header=Buffer.from(JSON.stringify(index)),length=Buffer.alloc(4);
  length.writeUInt32BE(header.length);
  return Buffer.concat([length,header,...data]);
}

if (process.argv[1] && fs.realpathSync(process.argv[1])===fs.realpathSync(fileURLToPath(import.meta.url))) {
  const root=process.env.WOW_BUSINESS_PUBLIC_ROOT||path.resolve(path.dirname(process.argv[1]),'..');
  const out=path.resolve(process.argv[2],'flutter_assets','wow-business.pack');
  const pack=buildBusinessStartup(root);
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,pack);
  console.log('Public WOW launch resources',pack.length);
}
