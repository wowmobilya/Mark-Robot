(() => {
  "use strict";
  const rev="6b7c523703ae26e39be4b03774966f8571c7f523";
  const url="https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/"+rev+"/onnx/model_quantized.onnx";
  const cacheName="mark-designer-clip-"+rev,bytesExpected=153695702;
  const checksum="0898a3facfdb27f0a041e57649b4989cfd094e4a0040d6ae75ed69917dfc7328";
  let loading,model,installing;
  async function hasModel(){try{return !!(await (await caches.open(cacheName)).match(url));}catch{return false;}}
  function install(progress){
    if(!installing)installing=(async()=>{
      if(await hasModel())return true;
      const res=await fetch(url,{credentials:"omit"});if(!res.ok)throw Error("تعذّر تنزيل النموذج");
      const reader=res.body.getReader(),buffer=new Uint8Array(bytesExpected);
      let received=0;
      while(true){const {value,done}=await reader.read();if(done)break;
        buffer.set(value,received);received+=value.length;progress?.(Math.floor(100*received/bytesExpected));}
      if(received!==bytesExpected)throw Error("تنزيل النموذج غير مكتمل");
      const sum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),x=>x.toString(16).padStart(2,"0")).join("");
      if(sum!==checksum)throw Error("بصمة النموذج غير مطابقة");
      await (await caches.open(cacheName)).put(url,new Response(buffer));return true;
    })().finally(()=>{installing=null;});
    return installing;
  }
  async function prepare(){
    if(model)return model;
    if(!loading)loading=(async()=>{
      const cached=await (await caches.open(cacheName)).match(url);if(!cached)return null;
      const base=new URL("./runtime/",document.baseURI);
      const ort=await import(new URL("ort.wasm.min.mjs",base).href);
      ort.env.wasm.wasmPaths=base.href;ort.env.wasm.numThreads=1;
      const response=await fetch("./clip-prompts.json");
      if(!response.ok)throw Error("تعذّر تحميل تصنيفات النموذج");
      const {ids,mask,labels}=await response.json();
      const width=ids?.[0]?.length;
      const validRows=(rows,validValue)=>Array.isArray(rows)&&rows.length===labels.length&&
        rows.every(row=>Array.isArray(row)&&row.length===width&&row.every(validValue));
      if(!Number.isSafeInteger(width)||width<1||!Array.isArray(labels)||!labels.length||
        !labels.every(label=>typeof label==="string"&&label.trim())||
        !validRows(ids,value=>Number.isSafeInteger(value)&&value>=0)||
        !validRows(mask,value=>value===0||value===1))throw Error("تصنيفات النموذج غير صالحة");
      const ints=rows=>new ort.Tensor("int64",BigInt64Array.from(rows.flat(),BigInt),[rows.length,width]);
      let input_ids,attention_mask,session;
      try{
        input_ids=ints(ids);
        attention_mask=ints(mask);
        session=await ort.InferenceSession.create(await cached.arrayBuffer(),{executionProviders:["wasm"]});
        if(!["input_ids","attention_mask","pixel_values"].every(name=>session.inputNames.includes(name))||
          !session.outputNames.includes("logits_per_image"))throw Error("مدخلات النموذج أو مخرجاته غير متوافقة");
        return model={ort,session,labels,input_ids,attention_mask};
      }catch(error){
        try{await session?.release();}finally{input_ids?.dispose();attention_mask?.dispose();}
        throw error;
      }
    })().finally(()=>{loading=null;});
    return loading;
  }
  async function classify(file){
    const m=await prepare();if(!m)return null;
    const img=new Image(),src=URL.createObjectURL(file);
    let pixels,outs;
    try {img.src=src;await img.decode();
      const canvas=document.createElement("canvas");canvas.width=canvas.height=224;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      const size=Math.min(img.naturalWidth,img.naturalHeight);
      ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,224,224);
      const rgba=ctx.getImageData(0,0,224,224).data,np=224*224,arr=new Float32Array(np*3);
      const mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711];
      for(let c=0;c<3;c++)for(let i=0;i<np;i++)arr[c*np+i]=(rgba[i*4+c]/255-mean[c])/std[c];
      pixels=new m.ort.Tensor("float32",arr,[1,3,224,224]);
      const feeds={input_ids:m.input_ids,attention_mask:m.attention_mask,pixel_values:pixels};
      outs=await m.session.run(feeds,["logits_per_image"]);
      const logits=Array.from(outs.logits_per_image.data);
      if(logits.length!==m.labels.length||!logits.every(Number.isFinite))throw Error("مخرجات التصنيف غير صالحة");
      const peak=Math.max(...logits),groups=new Map();
      m.labels.forEach((family,i)=>{
        const group=groups.get(family)||{sum:0,count:0};
        group.sum+=Math.exp(logits[i]-peak);group.count++;groups.set(family,group);
      });
      const ranked=Array.from(groups,([family,group])=>[family,group.sum/group.count]).sort((a,b)=>b[1]-a[1]);
      const score=ranked[0][1]/ranked.reduce((sum,entry)=>sum+entry[1],0);
      return {family:score>=.23?ranked[0][0]:"unknown",score,source:"local_ai"};
    }finally{
      pixels?.dispose();
      for(const output of Object.values(outs||{}))output.dispose();
      URL.revokeObjectURL(src);
    }
  }
  window.MarkDesignerLocalAI=Object.freeze({install,hasModel,classify});
})();
