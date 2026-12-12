import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {serializeWardrobeDesign,parseWardrobeDesign,mountWardrobeFiles} from '../modules/cad/bedroom-design-file.mjs';

test('complete sized wardrobe and different bay proportions round-trip across locales',()=>{
  const spec=defaultWardrobe();
  Object.assign(spec,{height:2400,depth:496,back:false,interiorFinish:'american-walnut'});
  Object.assign(spec.bays[0],{weight:.75,doors:2,drawers:2});
  const source=serializeWardrobeDesign(spec);
  assert.deepEqual(parseWardrobeDesign(source),spec);
  assert.deepEqual(parseWardrobeDesign(source).bays[0],spec.bays[0]);
});
test('invalid format, oversized strings, bad geometry and unsupported version fail before restore',()=>{
  const file=JSON.parse(serializeWardrobeDesign(defaultWardrobe()));
  for(const x of [null,'{','[]',' '.repeat(16385),'ا'.repeat(8300),
    JSON.stringify({...file,version:2}),JSON.stringify({...file,units:'cm'}),
    JSON.stringify({...file,spec:{...file.spec,width:450}}),
    JSON.stringify({...file,format:'mark-furniture-cad'})]){
    assert.throws(()=>parseWardrobeDesign(x));
  }
  file.spec.foreignData='unrelated';file.spec.bays[0].foreignData=true;
  assert.deepEqual(parseWardrobeDesign(JSON.stringify(file)),defaultWardrobe());
});
test('automatic and manual fittings round-trip independently for both walls',()=>{
  const spec=defaultWardrobe();
  spec.joinery='zikon-808';
  spec.fittingModes={joinery:'auto'};
  spec.bays[0].hardware={hinge:'none'};
  spec.bays[0].fittingModes={hinge:'manual',shelfSupport:'auto'};
  spec.returnWing={width:1000,bays:[{...spec.bays[1],fittingModes:{runner:'auto'}}]};
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  spec.bays[0].fittingModes.hinge='sometimes';
  assert.throws(()=>serializeWardrobeDesign(spec));
});
test('legacy backs keep their construction and recessed melamine retains only supported machining fields',()=>{
  const cabinet=defaultWardrobe();
  for(const back of [false,true]){
    const clean=parseWardrobeDesign(serializeWardrobeDesign({...cabinet,back}));
    assert.equal(clean.back,back);assert.equal(Object.hasOwn(clean,'backPanel'),false);
  }
  const rebate={type:'melamine-rebate-4.5',recessMm:5.5,overlapMm:8};
  const spec={...cabinet,backPanel:{...rebate,unrelated:'ignored'},returnWing:{width:1000,bays:[{...cabinet.bays[0]}]}};
  const file=JSON.parse(serializeWardrobeDesign(spec));
  assert.deepEqual(parseWardrobeDesign(JSON.stringify(file)).backPanel,rebate);
  for(const altered of [{back:false},{backPanel:{...rebate,recessMm:4}},{backPanel:{...rebate,overlapMm:'8'}}]){
    assert.throws(()=>parseWardrobeDesign(JSON.stringify({...file,spec:{...file.spec,...altered}})));
  }
});
test('closed back groove retains three independent dimensions, apart from the open rebate schema',()=>{
  const groove={type:'melamine-groove-4.5',grooveWidthMm:5.5,grooveDepthMm:9,rearLandMm:12};
  const file=JSON.parse(serializeWardrobeDesign({...defaultWardrobe(),backPanel:{...groove,unrelated:17}}));
  assert.deepEqual(parseWardrobeDesign(JSON.stringify(file)).backPanel,groove);
  for(const invalid of [{grooveDepthMm:18},{grooveWidthMm:4.4},{rearLandMm:0}]){
    assert.throws(()=>parseWardrobeDesign(JSON.stringify({...file,spec:{...file.spec,backPanel:{...groove,...invalid}}})));
  }
});
function mount(){
  class Element{
    constructor(){this.children=[];this.dataset={};this.isConnected=true;}
    append(...kids){this.children.push(...kids);for(const kid of kids)kid.parent=this;}
    contains(child){return this.children.includes(child);}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);}
    setAttribute(){}
  }
  const host=new Element();host.ownerDocument={createElement:()=>new Element()};
  const restored=[],spec=defaultWardrobe();let active=true;
  const tools=mountWardrobeFiles({host,lang:'ar',getSpec:()=>spec,restore:s=>restored.push(s),isCurrent:()=>active});
  const [save,open,input,message]=host.children;
  function change(file){input.files=[file];return input.onchange();}
  return {host,spec,restored,stop:()=>{active=false;},dispose:()=>tools.dispose(),save,open,message,change};
}
test('newer file selection, teardown, detached host and closed session invalidate a pending read',async()=>{
  for(const reason of ['newer','dispose','detach','inactive','edited']){
    const ui=mount(),spec=defaultWardrobe(),file=serializeWardrobeDesign(spec);let receive;
    const pending=ui.change({size:1200,text:()=>new Promise(r=>{receive=r;})});
    if(reason==='newer'){
      spec.width+=100;
      await ui.change({size:1200,text:async()=>serializeWardrobeDesign(spec)});
    }else if(reason==='detach')ui.host.isConnected=false;
    else if(reason==='dispose')ui.dispose();
    else if(reason==='edited')ui.spec.width+=150;
    else ui.stop();
    receive(file);await pending;
    assert.deepEqual(ui.restored,reason==='newer'?[spec]:[]);
  }
});
test('temporary provider errors retry only the selected file without replaying a newer edit',async()=>{
  const ui=mount(),spec=defaultWardrobe(),file=serializeWardrobeDesign(spec);
  let attempts=0;
  await ui.change({size:1200,async text(){
    if(++attempts<3)throw Object.assign(new Error(),{name:attempts===1?'NotFoundError':'NotReadableError'});
    return file;
  }});
  assert.equal(attempts,3);assert.deepEqual(ui.restored,[spec]);
  for(const reason of ['newer','edit','dispose']){
    const panel=mount();
    let reads=0;
    const pending=panel.change({size:1200,async text(){reads++;throw Object.assign(new Error(),{name:'NotFoundError'});}});
    await Promise.resolve();
    if(reason==='newer')await panel.change({size:1200,text:async()=>file});
    else if(reason==='edit')panel.spec.width+=100;
    else panel.dispose();
    await pending;
    assert.equal(reads,1);assert.deepEqual(panel.restored,reason==='newer'?[spec]:[]);
  }
});
test('unavailable file, access denial and invalid JSON are distinct, bounded failures',async()=>{
  for(const [failure,count] of [['NotFoundError',10],['NotAllowedError',1],['bad-json',1]]){
    const ui=mount();let reads=0;
    await ui.change({size:90,async text(){
      reads++;if(failure==='bad-json')return '{';
      throw Object.assign(new Error(),{name:failure});
    }});
    assert.equal(reads,count);assert.deepEqual(ui.restored,[]);
    assert.match(ui.message.textContent,failure==='bad-json'?/صالح/:/قراءة/);
  }
});
test('oversized selections are rejected before reading bytes and invalid input preserves current design',async()=>{
  const ui=mount();
  await ui.change({size:18000,text:()=>assert.fail('file was read')});
  assert.match(ui.message.textContent,/16/);
  await ui.change({size:10,text:async()=>'{bad'});
  assert.match(ui.message.textContent,/صالح/);
  assert.deepEqual(ui.restored,[]);
});

test('optional adaptive paint and time of day round-trip independently of cabinet geometry',()=>{
  const spec=defaultWardrobe();
  for(const period of ['day','night'])for(const colors of [null,{wall:'#aaccee',floor:'#443322'}]){
    const adaptiveRoom={period,colors};
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign({...spec,adaptiveRoom})),{...spec,adaptiveRoom});
  }
  for(const adaptiveRoom of [null,{period:'noon',colors:null},{period:'night',colors:{wall:'red',floor:'#ffffff'}},
    {period:'day',colors:{wall:'#ffffff'}}]){
    assert.throws(()=>serializeWardrobeDesign({...spec,adaptiveRoom}));
  }
});
