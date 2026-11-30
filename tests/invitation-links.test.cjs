const test=require('node:test');
const assert=require('node:assert/strict');
const {invitationLinks,androidIntent,classify}=require('../owner-invite');
const base='https://markrobot.wowfurniture.com.tr/';
const workspace='11111111-2222-4333-8444-555555555555';
const fragment='#invite='+'a'.repeat(64);
const web=base+'platform/?setup='+workspace+fragment;
const app=base+'platform/index.html?setup='+workspace+fragment;

test('one owner proof produces separate browser and Android invitation paths',()=>{
  for(const original of [web,app]){
    assert.deepEqual(invitationLinks(original,base),{web,app,workspace});
    assert.equal(classify(original,base).url,web);
  }
  const nested='https://fixture.test/installation/';
  const nestedWeb=nested+'platform/?setup='+workspace+fragment;
  assert.deepEqual(invitationLinks(nestedWeb,nested),{
    web:nestedWeb,app:nestedWeb.replace('/platform/?','/platform/index.html?'),workspace
  });
});

test('Android handoff preserves fragment and uses a fixed package with the browser sibling as fallback',()=>{
  for(const original of [web,app]){
    const value=androidIntent(original,base);
    const marker=value.lastIndexOf('#Intent;');
    assert.equal('https:'+value.slice('intent:'.length,marker),app);
    assert.equal(value.slice(marker),'#Intent;scheme=https;package=tr.com.wowfurniture.markrobot;S.browser_fallback_url='+encodeURIComponent(web)+';end');
    const fallback=/;S\.browser_fallback_url=([^;]+);/.exec(value)[1];
    assert.equal(decodeURIComponent(fallback),web);
    assert.equal(new URL(decodeURIComponent(fallback)).search,'?setup='+workspace);
  }
});

test('invalid, mixed-purpose and foreign links never create an app launch',()=>{
  for(const value of [undefined,'',web+'x',web.replace(fragment,''),web.replace('?setup=','?next=evil&setup='),
    web.replace('?setup=','?setup='+workspace+'&setup='),web.replace(fragment,fragment+'#Intent;package=evil;end'),
    web.replace('markrobot.wowfurniture.com.tr','other.example'),web.replace('https://','https://person@'),
    web.replace('https:','http:'),web.replace('/platform/','/platform/../platform/'),
    base+'?wf-cloud=employee&workspace='+workspace+'&join=1','intent://markrobot.wowfurniture.com.tr/#Intent;end']){
    assert.equal(invitationLinks(value,base),null);
    assert.equal(androidIntent(value,base),null);
  }
  const other='https://fixture.test/';
  assert.equal(androidIntent(web.replace(base,other),other),null);
  assert.equal(androidIntent(web.replace(base,base+'nested/'),base+'nested/'),null);
});
