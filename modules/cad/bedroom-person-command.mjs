import {personDoorClip,personDoorDuration,personDoorFraction} from './bedroom-person-action.mjs?v=538';

// The hand and the real CAD hinge sample the same clock. The selected door
// retains its finished angle after the temporary actor action is detached.
export function startPersonDoorCommand(viewer,candidates,{reduced,onStop}){
  const partId=candidates.find(id=>viewer.availableAnimations.includes(personDoorClip(id)));
  if(!partId)return null;
  const animation=personDoorClip(partId),hinge='mark-leaf-'+partId;
  let frame=0,lastAngle=0,started=false,done=false,settle;
  const finished=new Promise(resolve=>{settle=resolve;});
  const began=performance.now();
  viewer.dataset.personDoorAction='opening';
  function sample(name,time){
    viewer.appendAnimation(name,{time,timeScale:0,weight:1});
  }
  function stop(complete){
    if(done)return;
    done=true;cancelAnimationFrame(frame);
    if(started)viewer.detachAnimation(animation,{fade:false});
    const angle=complete?1:lastAngle;
    sample(hinge,angle);
    viewer.dataset.personDoorAction='idle';
    onStop(partId,angle);
    settle(complete);
  }
  function tick(now){
    const time=Math.max(0,(now-began)/1000);
    if(viewer.ownerDocument.hidden||reduced()||time>=personDoorDuration){stop(true);return;}
    sample(animation,time);started=true;
    lastAngle=personDoorFraction(time);
    sample(hinge,lastAngle);
    frame=requestAnimationFrame(tick);
  }
  if(reduced()||viewer.ownerDocument.hidden)queueMicrotask(()=>stop(true));
  else frame=requestAnimationFrame(tick);
  return {partId,finished,stop};
}
