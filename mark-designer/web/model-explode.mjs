// model-viewer 4.4.0 exposes the glTF node associations on its local renderer.
// Translate only the draw matrix during each draw call. The actual node TRS,
// buffers, saved files and exported room remain assembled at every slider value.
export function createExplodedParts(viewer){
  const scene=viewer[Object.getOwnPropertySymbols(viewer).find(key=>key.description==='scene')];
  const model=scene?.model,correlation=scene?.currentGLTF?.correlatedSceneGraph;
  const source=viewer.originalGltfJson;
  if(!model||!correlation||!source||source.animations?.length||source.skins?.length)return;
  const limit=source.scenes?.[source.scene??0]?.extras?.markShowroomProductNodes;
  if(limit!==undefined&&(!Number.isInteger(limit)||limit<1||limit>source.nodes.length))return;
  model.updateWorldMatrix(true,true);
  const inverse=model.matrixWorld.clone().invert(),groups=new Map();
  let unsupported=false,modelBounds;
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    let owner=mesh,index;
    while(owner&&owner!==model){
      index=correlation.threeObjectMap.get(owner)?.nodes;
      if(Number.isInteger(index)&&source.nodes[index]?.mesh!==undefined)break;
      owner=owner.parent;
    }
    if(!owner||owner===model){unsupported=true;return;}
    if(limit!==undefined&&index>=limit)return;
    if(mesh.isInstancedMesh||mesh.isSkinnedMesh||mesh.morphTargetInfluences?.length){unsupported=true;return;}
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const bounds=geometry.boundingBox?.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    if(!bounds||bounds.isEmpty()){unsupported=true;return;}
    let group=groups.get(index);
    if(!group){group={bounds:bounds.clone(),meshes:[]};groups.set(index,group);}
    group.bounds.union(bounds);group.meshes.push(mesh);
    if(modelBounds)modelBounds.union(bounds);else modelBounds=bounds.clone();
  });
  if(unsupported||groups.size<2||!modelBounds)return;
  const center=modelBounds.getCenter(model.position.clone()),offsets=[];
  for(const group of groups.values()){
    const delta=group.bounds.getCenter(model.position.clone()).sub(center);
    for(const mesh of group.meshes)offsets.push({mesh,delta});
  }
  if(!offsets.some(part=>part.delta.lengthSq()>1e-12))return;
  let fraction=0,uninstall=[];
  function install(mesh,delta){
    const before=mesh.onBeforeRender,after=mesh.onAfterRender,frustum=mesh.frustumCulled;
    let savedX,savedY,savedZ;
    mesh.frustumCulled=false;
    mesh.onBeforeRender=function(...args){
      before.apply(this,args);
      const m=this.matrixWorld.elements,r=model.matrixWorld.elements;
      savedX=m[12];savedY=m[13];savedZ=m[14];
      const {x,y,z}=delta;
      m[12]+=fraction*(r[0]*x+r[4]*y+r[8]*z);
      m[13]+=fraction*(r[1]*x+r[5]*y+r[9]*z);
      m[14]+=fraction*(r[2]*x+r[6]*y+r[10]*z);
    };
    mesh.onAfterRender=function(...args){
      const m=this.matrixWorld.elements;
      m[12]=savedX;m[13]=savedY;m[14]=savedZ;
      after.apply(this,args);
    };
    return ()=>{mesh.onBeforeRender=before;mesh.onAfterRender=after;mesh.frustumCulled=frustum;};
  }
  return {count:groups.size,set(value){
    fraction=value/100;
    if(value&&!uninstall.length)uninstall=offsets.map(({mesh,delta})=>install(mesh,delta));
    if(!value&&uninstall.length){for(const restore of uninstall)restore();uninstall=[];}
    scene.queueRender();
  }};
}
const labels={
  ar:['تفكيك الموديل','تباعد القطع','قطعة'],en:['Exploded view','Part spacing','parts'],
  tr:['Patlatılmış görünüm','Parça aralığı','parça'],fr:['Vue éclatée','Espacement des pièces','pièces'],
  ru:['Разнесённый вид','Расстояние между деталями','деталей']
};
function owner(){
  try{let frame=window;for(;;){if(new URL(frame.location.href).searchParams.get('guest')==='1')return false;if(frame===frame.parent)return true;frame=frame.parent;}}
  catch{return false;}
}
export function explodedView(){
  const control=document.getElementById('explode-view'),slider=document.getElementById('explode-range'),value=document.getElementById('explode-value');
  const stage=document.getElementById('stage'),room=document.getElementById('showroom-dialog');
  const showroomStage=document.getElementById('showroom-stage');
  let parts=null,productParts=null,roomParts=null,viewer=null,roomViewer=null,frame=0;
  const copy=labels[document.documentElement.lang]||labels.en,format=new Intl.NumberFormat(document.documentElement.lang);
  control.querySelector('summary').textContent=copy[0];slider.setAttribute('aria-label',copy[1]);
  function apply(){
    cancelAnimationFrame(frame);frame=0;
    const amount=Number(slider.value);
    parts?.set(amount);value.textContent=format.format(amount)+'%';
    slider.setAttribute('aria-valuetext',value.textContent);
  }
  function reset(){slider.value='0';apply();}
  function sync(){
    const selected=room.hidden?
      (viewer?.isConnected&&!stage.hidden&&!stage.hasAttribute('data-camera-room')?productParts:null):
      (roomViewer?.isConnected&&!showroomStage.hidden?roomParts:null);
    if(selected!==parts){reset();parts=selected;control.open=false;}
    control.hidden=!parts||!owner();
    if(control.hidden){reset();control.open=false;}
    else control.querySelector('small').textContent=format.format(parts.count)+' '+copy[2];
  }
  slider.oninput=()=>{if(!control.hidden&&!frame)frame=requestAnimationFrame(apply);};
  const watch=new MutationObserver(sync);
  watch.observe(stage,{attributes:true,attributeFilter:['hidden','data-camera-room']});
  watch.observe(room,{attributes:true,attributeFilter:['hidden']});
  watch.observe(showroomStage,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('mark-showroom-clear',()=>{roomParts=null;roomViewer=null;sync();});
  document.addEventListener('mark-showroom-ready',()=>{
    roomViewer=showroomStage.querySelector('model-viewer');roomParts=null;
    if(productParts&&roomViewer?.loaded&&owner())try{roomParts=createExplodedParts(roomViewer);}catch{}
    sync();
  });
  for(const id of ['launch','camera-fallback'])document.getElementById(id).addEventListener('click',reset,true);
  window.addEventListener('pagehide',event=>{if(!event.persisted)reset();});
  return item=>{
    reset();control.open=false;viewer=item?.element;productParts=null;roomParts=null;roomViewer=null;
    if(viewer&&owner())try{productParts=createExplodedParts(viewer);}catch{/* Other renderer versions can still show the assembled model. */}
    sync();
  };
}
