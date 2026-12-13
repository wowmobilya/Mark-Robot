// The release build owns discovery. Do not register links, test fixtures or nested manifests.
import {readdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const builtins=['mark','chat','showroom','accounting','platform'];
const labels={
  mark:['مارك روبوت','Mark Robot','Mark Robot','Mark Robot','Mark Robot'],
  showroom:['مبيع الصالة','Showroom sales','Mağaza satışları','Ventes en magasin','Продажи в салоне'],
  accounting:['المحاسبة وإدارة المعمل','Accounting & production','Muhasebe ve üretim','Comptabilité et production','Учёт и производство'],
  platform:['إدارة مارك','Mark Admin','Mark Yönetimi','Administration Mark','Администрирование Марк']
};
const langs=['ar','en','tr','fr','ru'];
const file=async p=>{try{return (await lstat(p)).isFile();}catch(e){if(e.code==='ENOENT')return false;throw e;}};
export async function discoverApps(base=root){
  const apps=[];
  for(const folder of ['',...(await readdir(base,{withFileTypes:true})).filter(d=>d.isDirectory()&&/^[a-z][a-z0-9-]{0,39}$/.test(d.name)).map(d=>d.name).sort()]){
    const dir=path.join(base,folder),manifest=path.join(dir,folder?'manifest.webmanifest':'manifest.json');
    if(!await file(manifest)||!await file(path.join(dir,'index.html')))continue;
    const data=JSON.parse(await readFile(manifest,'utf8')),id=folder||'mark',scope=folder?'/'+folder+'/':'/';
    if(data.id!==scope||data.scope!==scope||![scope,scope+'index.html'].includes(data.start_url)||apps.some(a=>a.id===id))
      throw Error('Review app scope or duplicate ID: '+id);
    const names=langs.map((lang,i)=>{
      const localized=data.name_localized?.[lang];
      const text=typeof localized==='string'?localized:localized?.value;
      return labels[id]?.[i]||text||data.name;
    });
    if(names.some(v=>typeof v!=='string'||!v.trim()||v.length>100||/[\p{Cc}\u202a-\u202e]/u.test(v)))throw Error('Invalid app title: '+id);
    const icon=data.icons?.find(i=>i.sizes==='192x192')?.src?.split('?')[0];
    const src=icon?.startsWith('/')?icon:scope+icon?.replace(/^\.\//,'');
    const valid=icon&&src.startsWith(scope)&&/^[a-zA-Z0-9_-]+\.png$/.test(src.slice(scope.length))&&await file(path.join(base,src));
    apps.push({id,names,icon:valid?src:null});
  }
  const rank=id=>builtins.includes(id)?builtins.indexOf(id):4;
  return apps.sort((a,b)=>rank(a.id)-rank(b.id)||Number(a.id==='platform')-Number(b.id==='platform'));
}

export async function buildRegistry(check=false){
  const apps=await discoverApps();
  if(!apps.some(a=>a.id==='mark')||!apps.some(a=>a.id==='platform'))throw Error('Missing main or admin app');
  const ids=apps.map(a=>a.id).filter(id=>id!=='platform');
  const outputs=[
    ['platform/app-catalog.js','/* Generated from install manifests. Run scripts/build-release-notes.mjs. */\nwindow.WFPlatformCatalog=Object.freeze('+JSON.stringify(apps,null,2)+');\n'],
    ['supabase/modules/platform-app-catalog.sql',"-- Generated from install manifests. New applications require explicit activation.\nbegin;\nupdate wow_apps.catalog set listed=false where listed;\ninsert into wow_apps.catalog(app_id,listed,initially_enabled) values\n"+
      ids.map(id=>"  ('"+id+"',true,"+builtins.includes(id)+")").join(',\n')+"\non conflict (app_id) do update set listed=true;\ncommit;\n"]
  ];
  for(const [name,source] of outputs){
    const dest=path.join(root,name);
    if(await file(dest)&&(await readFile(dest,'utf8')).replaceAll('\r\n','\n')===source)continue;
    if(check)throw Error('Regenerate '+name+' before release');
    await writeFile(dest,source);
  }
  return apps;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildRegistry(process.argv.includes('--check'));
