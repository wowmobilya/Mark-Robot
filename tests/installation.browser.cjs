const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
test('the app and admin on the same origin reuse one installation across tabs and reload',async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    async function profile(){
      const context=await browser.newContext();
      await context.route('**/*',route=>new URL(route.request().url()).pathname==='/installation.js'
        ?route.fulfill({path:path.resolve(__dirname,'../modules/platform/cloud/installation.js'),contentType:'text/javascript'})
        :route.fulfill({contentType:'text/html',body:'<script src="/installation.js"></script>'}));
      return context;
    }
    const one=await profile(),two=await profile();
    const first=await one.newPage(),admin=await one.newPage(),other=await two.newPage();
    await Promise.all([first.goto('https://wow.test/'),admin.goto('https://wow.test/platform/'),other.goto('https://wow.test/')]);
    const proof=page=>page.evaluate(()=>WFInstallation.proof());
    const [a,b,c]=await Promise.all([proof(first),proof(admin),proof(other)]);
    assert(/^[0-9a-f]{64}$/.test(a));assert.equal(a,b);assert.notEqual(a,c);
    await first.reload();assert.equal(await proof(first),a);
    assert.equal(await first.evaluate(()=>localStorage.length+sessionStorage.length),0);
  }finally{await browser.close();}
});

test('Chromium restores the default employee login after a full browser restart and respects later revocation',async()=>{
  const {randomUUID}=require('node:crypto'),workspaceId=randomUUID(),userId=randomUUID(),origin='https://employee.test',events=[];
  const fs=require('node:fs/promises'),os=require('node:os'),profile=await fs.mkdtemp(path.join(os.tmpdir(),'wf-employee-'));
  let context,refresh='',online=true;
  try{
    const config={enabled:true,endpoint:origin+'/service',workspaceId,publishableKey:'fixture'};
    async function reopenBrowser(){
     context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.CHROMIUM_PATH});
     await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{configurable:true,value:undefined}));
     await context.route('**/*',async route=>{
      const pathName=new URL(route.request().url()).pathname;
      if(pathName==='/service'){
        if(!online)return route.abort('connectionrefused');const body=route.request().postDataJSON();events.push(body.action);
        if(body.action==='auth.refresh'&&body.refreshToken!==refresh)return route.fulfill({status:401,json:{ok:false,error:{code:'SESSION_REVOKED'}}});
        if(body.action==='auth.signOut')return route.fulfill({json:{ok:true}});
        const account={id:userId,name:'Staff',role:'sales',status:'active',sessionVersion:1,permissions:['chat.view']};
        refresh=randomUUID();return route.fulfill({json:{ok:true,workspaceId,identity:{currentAccount:account,accounts:[account],audit:[]},
          session:{access_token:randomUUID(),refresh_token:refresh,expires_at:Math.floor(Date.now()/1000)+3600}}});
      }
      if(pathName==='/cloud.js')return route.fulfill({path:path.resolve(__dirname,'../modules/platform/cloud/wow-cloud-client.js'),contentType:'text/javascript'});
      return route.fulfill({contentType:'text/html',body:'<script>window.WOW_CLOUD_CONFIG='+JSON.stringify(config)+'</script><script src="/cloud.js"></script>'});
    });
     return context.newPage();
    }
    const page=await reopenBrowser();await page.goto(origin+'/?wf-cloud=employee&workspace='+workspaceId);
    assert(await page.evaluate(()=>WFCloud.canRememberMember()));
    await page.evaluate(()=>WFCloud.signIn({username:'fixture',password:'test input'}));
    await context.close();const next=await reopenBrowser();await next.goto(origin+'/');
    assert.equal(await next.evaluate(async()=>{await WFCloud.ready;return WFCloud.getSnapshot().authenticated;}),true);assert(events.includes('auth.refresh'));
    online=false;await next.reload();assert.equal(await next.evaluate(async()=>{await WFCloud.ready;return WFCloud.getSnapshot().authenticated;}),false);
    online=true;await next.reload();await next.evaluate(()=>WFCloud.ready);const second=await context.newPage();await second.goto(origin+'/');await second.evaluate(()=>WFCloud.ready);await second.evaluate(()=>WFCloud.signOut());
    await next.waitForFunction(()=>!WFCloud.getSnapshot().authenticated);assert(!events.includes('session.touch'));
  }finally{await context?.close();await fs.rm(profile,{recursive:true,force:true});}
});

