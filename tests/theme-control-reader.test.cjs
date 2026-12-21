'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function loadFunction(file,name,end,window) {
  const body=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const start=body.indexOf('function '+name+'(');
  const finish=body.indexOf(end,start);
  assert.ok(start>=0&&finish>start,name+' should exist');
  return vm.runInNewContext('('+body.slice(start,finish).trim()+')',window);
}

test('Theme control describes the next action across language changes',()=>{
  const S={},attr={};
  const btn={setAttribute:(name,value)=>{attr[name]=value;}};
  const refresh=loadFunction('index.html','wfUpdateThemeButtonName','function toggleTheme(',{
    S,document:{getElementById:id=>id==='themeBtn'?btn:null}
  });
  const titles=new Set();
  for(const lang of ['ar','en','fr','tr','ru'])for(const theme of ['light','dark']){
    Object.assign(S,{lang,theme});
    refresh();
    assert.ok(attr['aria-label']);
    assert.equal(attr['aria-label'],btn.title);
    if(lang==='en')assert.equal(btn.title,theme==='dark'?'Switch to light mode':'Switch to dark mode');
    if(lang==='ar')assert.equal(btn.title,theme==='dark'?'تفعيل الوضع الفاتح':'تفعيل الوضع الليلي');
    titles.add(btn.title);
  }
  assert.equal(titles.size,10);
});

test('Reader reads theme colours before inherited style writes and skips unchanged properties',()=>{
  const tokens=['paper','wash','canvas','hairline','ink'];
  const calls=[],props=new Map();
  const style={
    getPropertyValue:name=>props.get(name)||'',
    setProperty:(name,value)=>{calls.push('write');props.set(name,value);}
  };
  const workspace={};
  const refresh=loadFunction('robot-report.js','syncCardMaterials','syncCardMaterials();',{
    materialFrame:1,
    document:{querySelector:name=>name==='#mainContent'?workspace:null,body:{style}},
    getComputedStyle:node=>{
      assert.equal(node,workspace);
      return {getPropertyValue:name=>{calls.push('read');return '  '+name+'  ';}};
    }
  });
  refresh();
  assert.deepEqual(calls,[...tokens.map(()=>'read'),...tokens.map(()=>'write')]);
  for(const token of tokens)assert.equal(props.get('--wf-reader-'+token),'--'+token);
  calls.length=0;
  refresh();
  assert.deepEqual(calls,tokens.map(()=>'read'));
});

test('Admin offline launch recognises each logo preset and a single selection revision',()=>{
  const isLaunch=loadFunction('platform/sw.js','isAdminLaunch',"self.addEventListener('fetch'",{});
  const url=value=>new URL('https://example.test/platform/?adminNative=25&adminAccent='+value);
  for(const tone of ['logo','blue','teal','green','amber','slate']){
    assert.ok(isLaunch(url(tone+'&adminAccentRev=17')));
  }
  for(const value of ['other','logo&adminAccent=blue','logo&adminAccentRev=0','teal&adminAccentRev=2&adminAccentRev=1','slate&unrelated=true']){
    assert.equal(isLaunch(url(value)),false);
  }
});

test('Reopening the same Admin launch keeps the newer web choice until the next explicit reset',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../platform/preferences.js'),'utf8');
  const keys=source.slice(source.indexOf('const accentKey='),source.indexOf('const accentNames='));
  const logic=source.slice(source.indexOf('const launcherAccent='),source.indexOf("if(!accents.includes(accent))accent='logo';"));
  const prefs=new Map([['wf.accounting.tone.v1','forest']]);
  const savedTone=(rev)=>vm.runInNewContext(keys+'\n'+logic+"\naccents.includes(accent)?accent:'logo';",{
    read:key=>prefs.get(key),
    save:(key,value)=>prefs.set(key,value),
    launchURL:new URL('https://example.test/platform/?adminNative=25&adminAccent=logo&adminAccentRev='+rev)
  });
  assert.equal(savedTone(1),'logo');
  prefs.set('wow.platform.accent','amber');
  assert.equal(savedTone(1),'amber');
  assert.equal(savedTone(2),'logo');
  assert.equal(prefs.get('wf.accounting.tone.v1'),'forest');
});
