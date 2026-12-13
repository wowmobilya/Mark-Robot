'use strict';
// Local desktop companion, outside the public browser bundle. No listening socket.
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const settings='https://markrobot.wowfurniture.com.tr/platform/#settings';

function localWorker(python,models){
  let child=null,current=null,next=null,timer=null;
  const failure=Object.freeze({error:'unavailable'});
  function stop(){
    clearTimeout(timer);
    const running=child;
    child=null;
    current?.resolve(failure);next?.resolve(failure);current=next=null;
    if(running&&!running.killed)running.kill();
  }
  function send(job){
    const worker=child;
    current=job;
    timer=setTimeout(stop,job.op==='status'?12000:150000);
    worker.stdin.write(job.body+'\n');
  }
  function launch(){
    const worker=child=spawn(python,['-B','-X','utf8','-E','-s',path.join(__dirname,'stdio_engine.py'),'--models',models],{
      windowsHide:true,cwd:__dirname,stdio:['pipe','pipe','ignore']
    });
    const failed=()=>{if(child===worker)stop();};
    worker.once('error',failed);worker.once('close',failed);
    worker.stdin.on('error',failed);worker.stdout.on('error',failed);
    createInterface({input:worker.stdout}).on('line',line=>{
      if(worker!==child||!current)return;
      clearTimeout(timer);
      try{current.resolve(JSON.parse(line));}catch{stop();return;}
      current=null;
      if(next){const queued=next;next=null;send(queued);}
    });
  }
  function request(req){
    if(req?.op==='stop'){stop();return Promise.resolve({stopped:true});}
    if(!['status','translate','rank'].includes(req?.op))return Promise.resolve(failure);
    const body=JSON.stringify(req);
    if(Buffer.byteLength(body)>384*1024)return Promise.resolve(failure);
    return new Promise(resolve=>{
      const job={op:req.op,body,resolve};
      if(!child)launch();
      if(!current)send(job);
      else{next?.resolve(failure);next=job;}
    });
  }
  return {request,stop};
}

async function attach(page,worker){
  // Bind only to the dedicated tab. The settings section is mounted by the
  // verified founder flow. No auth headers, cookies or identity enter Python.
  await page.exposeBinding('WFDesktopLanguage',async({frame},req)=>{
    if(frame!==page.mainFrame())return {error:'denied'};
    if(req?.op==='stop')return worker.request({op:'stop'});
    if(frame.url()!==settings)return {error:'denied'};
    const visible=await frame.evaluate(()=>{
      const tool=document.querySelector('#platform-page-settings .wf-local-language details[open]');
      return !!tool&&!tool.closest('[hidden],[inert]')&&tool.getClientRects().length>0;
    }).catch(()=>false);
    if(!visible||frame.url()!==settings)return {error:'denied'};
    return worker.request(req);
  });
  page.on('framenavigated',frame=>{if(frame===page.mainFrame()&&frame.url()!==settings)worker.stop();});
  page.on('close',worker.stop);page.on('crash',worker.stop);
}

async function main(){
  const {chromium}=require('playwright');
  const home=path.join(process.env.LOCALAPPDATA,'WOW','PrivateLanguage');
  const python=[path.join(home,'runtime','Scripts','python.exe'),
    path.join(require('node:os').homedir(),'Documents','Codex','tools','development-kit','python-ml','Scripts','python.exe'),
    path.join(process.env.LOCALAPPDATA,'Programs','Python','Python312','python.exe')].find(file=>fs.existsSync(file));
  if(!python)throw Error('runtime');
  const models=path.join(home,'models');
  fs.mkdirSync(models,{recursive:true});
  const worker=localWorker(python,models);
  const context=await chromium.launchPersistentContext(path.join(home,'profile'),{
    channel:'msedge',headless:false,chromiumSandbox:true,viewport:null,
    args:['--disable-sync','--disable-extensions','--disable-translate','--no-first-run','--disable-background-networking']
  });
  const page=context.pages()[0]||await context.newPage();
  context.on('close',worker.stop);
  page.on('close',()=>context.close().catch(()=>{}));
  await attach(page,worker);
  try{await page.goto(settings,{waitUntil:'domcontentloaded',timeout:60000});}
  catch{if(!page.isClosed())await context.close();throw Error('connection');}
}
module.exports={localWorker,attach,settings};
if(require.main===module)main().catch(()=>{console.error('تعذّر فتح الإدارة. تأكد من الاتصال وأغلق نافذة الإدارة المحلية السابقة.');process.exitCode=1;});
