'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'../mark-designer/web/clip-web.js'),'utf8')
  .replace('await import(new URL("ort.wasm.min.mjs",base).href)','ortStub');

function fixture(){
  const stats={requests:0,sessions:0,released:0,runs:0,disposed:[]};
  const state={responseOk:true,compatible:true,logits:[5,0]};
  class Tensor{
    constructor(type){this.type=type;}
    dispose(){stats.disposed.push(this.type);}
  }
  class Image{
    naturalWidth=224;
    naturalHeight=224;
    async decode(){}
  }
  const ortStub={env:{wasm:{}},Tensor,InferenceSession:{async create(){
    stats.sessions++;
    return {
      inputNames:state.compatible?['input_ids','attention_mask','pixel_values']:[],
      outputNames:['logits_per_image'],
      async release(){stats.released++;},
      async run(){stats.runs++;return {logits_per_image:{
        data:state.logits,dispose(){stats.disposed.push('logits');}
      }};}
    };
  }}};
  const runtimeURL=class extends URL{
    static createObjectURL(){return 'blob:test';}
    static revokeObjectURL(){}
  };
  const window={};
  const document={baseURI:'https://designer.test/',createElement(){return {
    getContext(){return {drawImage(){},getImageData(){return {data:new Uint8Array(224*224*4)};}};}
  };}};
  const cache={async match(){return {async arrayBuffer(){return new ArrayBuffer(8);}};}};
  const fetch=async()=>{
    stats.requests++;
    return {ok:state.responseOk,async json(){return {ids:[[1],[2]],mask:[[1],[1]],labels:['chair','table']};}};
  };
  vm.runInNewContext(source,{window,document,fetch,caches:{async open(){return cache;}},Image,URL:runtimeURL,ortStub});
  return {classify:()=>window.MarkDesignerLocalAI.classify({}),state,stats};
}

test('CLIP shares failed prompt initialization and retries without allocating a session for the failed attempt',async()=>{
  const {classify,state,stats}=fixture();
  state.responseOk=false;
  const failed=await Promise.allSettled([classify(),classify()]);
  assert.deepEqual(failed.map(result=>result.status),['rejected','rejected']);
  assert.equal(stats.requests,1);
  assert.equal(stats.sessions,0);
  state.responseOk=true;
  assert.equal((await classify()).family,'chair');
  assert.equal((await classify()).family,'chair');
  assert.equal(stats.requests,2);
  assert.equal(stats.sessions,1);
  assert.deepEqual(stats.disposed,['float32','logits','float32','logits']);
});

test('CLIP releases incompatible sessions and disposes temporary tensors even for invalid output',async()=>{
  const {classify,state,stats}=fixture();
  state.compatible=false;
  await assert.rejects(classify);
  assert.equal(stats.sessions,1);
  assert.equal(stats.released,1);
  assert.deepEqual(stats.disposed,['int64','int64']);
  state.compatible=true;
  state.logits=[NaN,0];
  await assert.rejects(classify);
  assert.deepEqual(stats.disposed,['int64','int64','float32','logits']);
  state.logits=[5,0];
  assert.equal((await classify()).family,'chair');
  assert.equal(stats.sessions,2);
});
