'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../chat/index.html'),'utf8');
const scripts=[...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
const html='<html><body id="wf-owner-activation-bootstrap">واو شات</body></html>';
const bytes=new TextEncoder().encode(html);

// Advance only the launcher's timers. Each delayed network read observes abort.
async function launch({first=100,interval=5,status=200,contentType='text/html; charset=utf-8',stream=true,body=bytes,handoff=false}={}){
  let now=0,key=0,requests=0,output='',warning='';
  const events={};
  const timeouts=new Map(),state={textContent:''},retry={hidden:true};
  const main={querySelector(){},removeAttribute(){}};
  function advance(ms){
    const end=now+ms;
    while(timeouts.size){
      const [id,t]=[...timeouts].sort((a,b)=>a[1].at-b[1].at)[0];
      if(t.at>end)break;
      now=t.at;timeouts.delete(id);t.run();
      if(state.textContent)warning=state.textContent;
    }
    now=end;
  }
  const page={
    TextDecoder,AbortController,localStorage:{getItem(){return null;}},navigator:{language:'ar',onLine:true},
    addEventListener(name,fn){events[name]=fn;},removeEventListener(name){delete events[name];},
    setTimeout(run,ms){timeouts.set(++key,{at:now+ms,run});return key;},
    clearTimeout(id){timeouts.delete(id);},
    requestAnimationFrame(fn){fn();},
    document:{readyState:'complete',documentElement:{},querySelector(){return main;},
      getElementById(id){return id==='state'?state:retry;},open(){},write(text){output=text;},close(){}},
    async fetch(url,init){
      requests++;
      assert.equal(url,'/index.html');
      assert.equal(init.credentials,'same-origin');
      assert.equal(init.redirect,'error');
      assert.equal(init.referrerPolicy,'no-referrer');
      assert.equal(init.headers['X-WOW-Business-Shell'],'1');
      advance(first);init.signal.throwIfAborted();
      let pos=0;
      const reader={async read(){
        if(pos>=body.length)return {done:true};
        if(handoff&&pos===3){events.offline();events.online();}
        advance(handoff&&pos===4?3100:interval);init.signal.throwIfAborted();
        return {value:body.slice(pos,++pos),done:false};
      }};
      return {status,headers:{get:()=>contentType},body:stream?{getReader:()=>reader}:null,
        async text(){return new TextDecoder().decode(body);}};
    }
  };
  page.window=page;
  const context=vm.createContext(page);
  for(const script of scripts)await vm.runInContext(script,context);
  if(status===403){events.online();events.pageshow({persisted:true});}
  assert.equal(requests,1);
  assert.equal(timeouts.size,0);
  assert.equal(retry.hidden,!!output);
  return {output,warning,now};
}

test('cold chat waits for slow progress without duplicating downloads or splitting Arabic text',async()=>{
  const result=await launch({first:11000,interval:300});
  assert(result.now>20000);
  assert.match(result.warning,/الاتصال بطيء/);
  assert.equal(result.output,html);
  assert.equal((await launch({stream:false})).output,html);
  assert.equal((await launch({handoff:true})).output,html,'fresh bytes after reconnect restore the full stall budget');
  assert.equal((await launch()).warning,'');
});

test('chat launch has finite header, stall and overall deadlines and never writes an incomplete page',async()=>{
  for(const opts of [{first:21000},{interval:16000},{interval:1300},{status:206},{status:403},{status:503},
    {contentType:'application/json'},{body:bytes.slice(0,-5)},{body:new TextEncoder().encode('<html>wrong page</html>')}]){
    assert.equal((await launch(opts)).output,'',JSON.stringify(opts));
  }
});
