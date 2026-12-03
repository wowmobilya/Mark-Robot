const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const dir=path.resolve(__dirname,'../mark-designer/web');

test('WebGL renders warm and cool tracked light on the same opaque fabric with clear camera pixels',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent('<canvas width="64" height="64"></canvas>');
  await page.addScriptTag({path:path.join(dir,'orbit.js')});
  await page.evaluate(()=>{window.module={exports:{}};});
  await page.addScriptTag({path:path.join(dir,'room-ar.js')});
  const result=await page.evaluate(async()=>{
    const gl=document.querySelector('canvas').getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
    if(!gl)return null;
    const {renderer,roomLighting}=module.exports;
    const vertices=new Float32Array([-.8,-.8,-.2,0,0,1, .8,-.8,-.2,0,0,1, 0,.8,-.2,0,0,1]);
    const mesh={vertices,color:[.5,.5,.5],finish:{kind:'upholstery',period:[74,74]},grain:new Float32Array([0,0,1,70,0,1,35,70,1])};
    const draw=renderer(gl,[mesh]);
    const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    const view={projectionMatrix:identity,transform:{inverse:{matrix:identity}}};
    const probe={probeSpace:{}},reference={};
    const estimated=roomLighting({requestLightProbe:async()=>probe});await Promise.resolve();
    function sample(intensity,transform=identity){
      const lighting=estimated({
        getLightEstimate:()=>intensity&&({primaryLightDirection:{x:0,y:0,z:1},primaryLightIntensity:intensity,
          sphericalHarmonicsCoefficients:new Float32Array([.5,.5,.5,...Array(24).fill(0)])}),
        getPose:(from,to)=>from===probe.probeSpace&&to===reference?{transform:{matrix:transform}}:null
      },reference);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw.draw(view,identity,lighting);
      const image=new Uint8Array(64*64*4);gl.readPixels(0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,image);
      const pixel=(x,y)=>[...image.slice((y*64+x)*4,(y*64+x+1)*4)];
      let opaque=0;
      for(let at=3;at<image.length;at+=4)if(image[at]===255)opaque++;
      return {center:pixel(32,32),outside:pixel(1,1),opaque,error:gl.getError()};
    }
    const rotate=identity.slice();rotate[0]=-1;rotate[10]=-1;
    const warm=sample({x:2,y:.6,z:.12}),cool=sample({x:.12,y:.6,z:2});
    const away=sample({x:2,y:.6,z:.12},rotate),neutral=sample(null);
    draw.close();return {warm,cool,away,neutral};
  });
  if(!result){t.skip('WebGL context unavailable on this engine');return;}
  const {warm,cool,neutral,away}=result;
  assert.ok(warm.center[0]>warm.center[2]+25&&cool.center[2]>cool.center[0]+25);
  assert.ok(warm.center[0]>away.center[0]+25,'light direction follows the probe reference space');
  assert.ok(Math.abs(neutral.center[0]-neutral.center[2])<=1);
  assert.ok(warm.opaque>700);
  for(const sample of Object.values(result)){
    assert.equal(sample.error,0);assert.equal(sample.opaque,warm.opaque);
    assert.deepEqual(sample.outside,[0,0,0,0]);assert.equal(sample.center[3],255);
  }
});
