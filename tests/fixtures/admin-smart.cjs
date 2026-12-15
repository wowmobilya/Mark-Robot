const path=require("node:path"),{randomUUID}=require("crypto");
const origin="https://admin.fixture.test";
const companies=['واو للأثاث','دار الخشب','رويال موبيليا','المتحدة للصناعة','مفروشات النور','جوري'].map((name,i)=>({id:randomUUID(),name,accounts:[24,12,5,9,21,3][i],status:i===3?'suspended':'active'}));
async function start(page,lang='ar',handle,adminId=randomUUID()){

  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return r.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({workspaceId:companies[0].id,publishableKey:'fixture',endpoint:origin+'/api'})});
    if(u.pathname==='/api/health')return r.fulfill({json:{ok:true,service:'mark-robot'}});
    if(u.pathname==='/api'||u.pathname==='/rest/v1/rpc/tilawa_admin'){
      const b=r.request().postDataJSON();const index=companies.findIndex(c=>c.id===b.workspaceId);
      if(handle&&await handle(b,r))return;
      const data=({'auth.signIn':{workspaceId:companies[0].id,identity:{currentAccount:{id:adminId,name:'مدير',status:'active',sessionVersion:1}},session:{access_token:'local',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600}},
        'platform.company.list':{total:companies.length,companies},'platform.company.subscriptionSummaries':{checkedAt:new Date().toISOString(),subscriptions:companies.map(({id},i)=>({workspaceId:id,hasSubscription:i!==5,planName:'Mark Plus',expiresAt:new Date(Date.now()+[25,-1,1,36,8,0][i]*86400000).toISOString()}))},
        'platform.company.activation':{state:index===0?'awaiting_approval':'active'},'platform.support.list':{cases:[],unreadCases:0},'platform.operationsReport':{healthy:true,checkedAt:new Date().toISOString()},
        'platform.plans.list':{plans:[]},'platform.relay.get':{configured:true,enabled:true,turnEgressBytes:12400000000,includedGb:100},'platform.hostingBilling.get':{billing:{provider:'Supabase',source:'manual-invoice',revision:1,dueDate:'2026-12-30',amount:'30',currency:'USD',remindDays:7,timeZone:'Europe/Istanbul',serverDate:'2026-12-13',daysRemaining:17,checkedAt:'2026-12-13T08:00:00Z'}}})[b.action]||{};
      return r.fulfill({json:{ok:true,...data}});
    }
    let file=u.pathname==='/platform/'?'platform/index.html':u.pathname.slice(1);
    if(!/^[a-zA-Z0-9._/-]+\.(html|js|css|svg|png|jpg|webp|woff2|mjs|webmanifest|json)$/.test(file)||file.includes('..')||file.includes('release-notes-browser'))return r.abort();
    return r.fulfill({path:path.resolve(__dirname,'..','..',file)}).catch(()=>r.abort());
  });
  await page.goto(origin+'/platform/#home');await page.locator('#lang').selectOption(lang,{force:true});
  const shot=n=>page.screenshot({path:'tmp/admin360/'+n+'.png'});

  await page.locator('#content input[type=text]').first().fill('test.user');await page.locator('#content input[type=password]').first().fill('test.demo.pass');
  await page.locator('#content input[type=password]').first().press('Enter');
  await page.waitForSelector('#platform-page-home');
  return shot;
}


const assert=require('node:assert/strict');
function controls(){
  const api={writes:[],drop:false,wrong:false,conflict:false,values:new Map(),reads:0};
  api.route=async(b,r)=>{
    if(!b.action.startsWith('platform.company.apps.'))return false;
    const key=b.workspaceId;
    const row=api.values.get(key)||{ok:true,workspaceId:key,status:'active',roles:{owner:1,manager:2,sales:3,customer:4},
      apps:['mark','chat','showroom','accounting'].map((appId,i)=>({appId,enabled:true,blockedRoles:[],revision:0,history:[],count:[106,12,46,87][i]}))};
    api.values.set(key,row);row.checkedAt=new Date().toISOString();
    if(b.action.endsWith('.set')){
      api.writes.push(b);const item=row.apps.find(x=>x.appId===b.change.appId);
      if(api.conflict){
        item.revision++;item.blockedRoles=['manager'];
        await r.fulfill({status:409,json:{ok:false,error:{code:'CONFLICT'}}});return true;
      }
      const {enabled,blockedRoles}=b.change;
      Object.assign(item,{enabled,blockedRoles,revision:item.revision+1});
      item.history.unshift({enabled,blockedRoles,at:row.checkedAt});
      if(api.drop){await r.abort();return true;}
    }else api.reads++;
    await r.fulfill({json:api.wrong?{...row,workspaceId:companies[4].id}:row});return true;
  };
  return api;
}
async function layout(page){
  const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert.ok(dims[0]<=dims[1]+1,JSON.stringify(dims));
}
module.exports={start,controls,companies,layout,origin};
