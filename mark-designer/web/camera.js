"use strict";
(()=>{
  const header=document.querySelector(".studio-stage .section-head");
  if(!header)return;
  function button(text){const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=text;return b;}
  const open=button("تصوير"),dialog=document.createElement("dialog");
  open.id="studioCamera";open.setAttribute("aria-label","تصوير الموديل بالكاميرا");header.append(open);
  const scan=document.createElement("a");scan.href="./camera-reconstruction.html";scan.target="_blank";scan.rel="noopener";scan.textContent="بناء مجسّم من صور القطعة";
  (document.querySelector(".designer-display-links")||header).append(scan);
  const title=document.createElement("h2"),video=document.createElement("video"),still=document.createElement("canvas"),message=document.createElement("p"),actions=document.createElement("div");
  title.id="cameraDialogTitle";title.textContent="تصوير الموديل";dialog.setAttribute("aria-labelledby",title.id);dialog.id="cameraDialog";
  video.muted=true;video.autoplay=true;video.playsInline=true;message.setAttribute("role","status");
  const snap=button("التقاط صورة"),retake=button("إعادة التصوير"),use=button("استخدام الصورة"),file=button("اختيار صورة"),cancel=button("إلغاء");
  actions.append(snap,retake,use,file,cancel);dialog.append(title,video,still,message,actions);document.body.append(dialog);
  let stream=null,version=0;
  function stop(){version++;for(const t of stream?.getTracks()||[])t.stop();stream=null;video.srcObject=null;}
  function close(){stop();if(dialog.open)dialog.close();}
  function review(show){still.hidden=!show;video.hidden=show;snap.hidden=show;retake.hidden=!show;use.hidden=!show;}
  async function start(){
    stop();const request=version;review(false);snap.disabled=true;use.disabled=false;file.hidden=false;message.textContent="بانتظار الكاميرا…";
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error();
      const device=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}}});
      if(request!==version||!dialog.open){device.getTracks().forEach(t=>t.stop());return;}
      stream=device;video.srcObject=device;await video.play();
      if(request!==version)return;
      snap.disabled=false;message.textContent="";
    }catch{
      if(request!==version)return;stop();snap.hidden=true;video.hidden=true;message.textContent="تعذّر فتح الكاميرا. اسمح باستخدامها في المتصفح أو اختر صورة من الجهاز.";
    }
  }
  open.onclick=()=>{
    if(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)){document.getElementById("cameraFile").click();return;}
    if(typeof dialog.showModal!=="function"){document.getElementById("file").click();return;}
    dialog.showModal();start();
  };
  snap.onclick=()=>{
    if(!video.videoWidth||!video.videoHeight)return;
    still.width=video.videoWidth;still.height=video.videoHeight;still.getContext("2d").drawImage(video,0,0);
    stop();review(true);use.focus();
  };
  retake.onclick=start;cancel.onclick=close;file.onclick=()=>{close();document.getElementById("file").click();};
  use.onclick=async()=>{
    use.disabled=true;const request=version;
    const blob=await new Promise(resolve=>still.toBlob(resolve,"image/jpeg",.94));
    if(request!==version||!dialog.open)return;
    if(!blob){use.disabled=false;message.textContent="تعذر حفظ الصورة. أعد التصوير.";return;}
    close();const details=document.querySelector(".analysis")?.closest("details");if(details)details.open=true;
    await selectImage(new File([blob],"camera-"+Date.now()+".jpg",{type:"image/jpeg"}));
  };
  dialog.addEventListener("cancel",stop);dialog.addEventListener("close",()=>{if(!dialog.open)stop();});window.addEventListener("pagehide",close);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&dialog.open)close();});
})();
