"use strict";
(() => {
  const fail = message => { throw new Error(message); };
  const colorDistance = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
  const quantile = (values, fraction) => values.sort((a,b) => a-b)[Math.floor((values.length-1)*fraction)];

  function simplify(points, tolerance) {
    const keep = new Set([0, points.length-1]), pending = [[0,points.length-1]];
    while (pending.length) {
      const [start,end] = pending.pop(), [x,y] = points[start];
      const dx = points[end][0]-x, dy = points[end][1]-y, squared = dx*dx+dy*dy;
      let index = -1, maximum = tolerance;
      for (let i=start+1; i<end; i++) {
        const px=points[i][0]-x, py=points[i][1]-y;
        const t=squared ? Math.max(0,Math.min(1,(px*dx+py*dy)/squared)) : 0;
        const distance=Math.hypot(px-t*dx,py-t*dy);
        if (distance>maximum) { maximum=distance; index=i; }
      }
      if (index>=0) { keep.add(index); pending.push([start,index],[index,end]); }
    }
    return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
  }

  function extract(data,width,height) {
    if(width<32 || height<32 || data.length!==width*height*4) fail("الصورة صغيرة جدًا لاستخراج حدود موثوقة.");
    function rgb(i) {
      const a=data[4*i+3]/255;
      return [0,1,2].map(c=>a*data[4*i+c]+255*(1-a));
    }
    const border=[];
    for(let x=0;x<width;x++) border.push(rgb(x),rgb((height-1)*width+x));
    for(let y=1;y<height-1;y++) border.push(rgb(y*width),rgb(y*width+width-1));
    const background=[0,1,2].map(c=>quantile(border.map(v=>v[c]),.5));
    const variations=border.map(p=>colorDistance(p,background));
    const noise=quantile(variations,.96);
    if(noise>34) fail("الخلفية غير موحّدة أو القطعة مقصوصة. صوّر قطعة واحدة كاملة مع هامش حولها.");
    const threshold=Math.max(23,noise*2.1+9), count=width*height;
    const mask=new Uint8Array(count);
    for(let i=0;i<count;i++) mask[i]=colorDistance(rgb(i),background)>threshold ? 1 : 0;
    const queue=new Int32Array(count), components=[];
    for(let seed=0;seed<count;seed++) {
      if(mask[seed]!==1) continue;
      let head=0,tail=1,clipped=false;
      queue[0]=seed; mask[seed]=2;
      while(head<tail) {
        const i=queue[head++],x=i%width,y=Math.floor(i/width);
        if(x<2||x>=width-2||y<2||y>=height-2) clipped=true;
        for(const j of [x?i-1:-1,x<width-1?i+1:-1,y?i-width:-1,y<height-1?i+width:-1]) {
          if(j>=0 && mask[j]===1){queue[tail++]=j; mask[j]=2;}
        }
      }
      if(tail>=Math.max(6,count*.0001)) components.push({pixels:queue.slice(0,tail),clipped});
    }
    if(components.length!==1) fail("يلزم ظهور قطعة واحدة منفصلة وواضحة على خلفية موحّدة.");
    const {pixels,clipped}=components[0];
    if(clipped || pixels.length<count*.012) fail("اترك هامشًا حول القطعة واجعلها تشغل مساحة كافية من الصورة.");
    mask.fill(0); for(const i of pixels) mask[i]=1;
    // Flood the exterior background. Remaining voids cannot be represented by a single outline.
    let h=0,t=1; queue[0]=0; mask[0]=2;
    while(h<t) {
      const i=queue[h++],x=i%width,y=Math.floor(i/width);
      for(const j of [x?i-1:-1,x<width-1?i+1:-1,y?i-width:-1,y<height-1?i+width:-1]) {
        if(j>=0 && mask[j]===0) {mask[j]=2;queue[t++]=j;}
      }
    }
    if(mask.includes(0)) fail("ظهر فراغ داخلي أو ثقب في القطعة. التصدير الحالي يدعم المحيط الخارجي فقط، فراجع القطعة يدويًا.");
    const edges=new Map(),stride=width+1;
    const edge=(a,b)=>{
      if(edges.has(a)) fail("الحدود متلامسة أو غير واضحة. استخدم التتبّع اليدوي.");
      edges.set(a,b);
    };
    for(const i of pixels){
      const x=i%width,y=Math.floor(i/width),a=y*stride+x;
      if(mask[i-width]!==1) edge(a,a+1);
      if(mask[i+1]!==1) edge(a+1,a+1+stride);
      if(mask[i+width]!==1) edge(a+1+stride,a+stride);
      if(mask[i-1]!==1) edge(a+stride,a);
    }
    const first=edges.keys().next().value, ring=[];
    let key=first;
    do {
      if(!edges.has(key)) fail("تعذّر إغلاق محيط القطعة.");
      ring.push([key%stride,Math.floor(key/stride)]);
      const next=edges.get(key);edges.delete(key);key=next;
    }while(key!==first);
    if(edges.size) fail("ظهرت أكثر من حدود منفصلة في الصورة.");
    let pivot=1;
    const distance=p=>Math.hypot(p[0]-ring[0][0],p[1]-ring[0][1]);
    for(let i=2;i<ring.length;i++) if(distance(ring[i])>distance(ring[pivot])) pivot=i;
    const tolerance=Math.max(1.1,Math.max(width,height)*.0017);
    const outline=simplify(ring.slice(0,pivot+1),tolerance).slice(0,-1)
      .concat(simplify(ring.slice(pivot).concat([ring[0]]),tolerance).slice(0,-1));
    if(outline.length<3 || outline.length>512) fail("محيط القطعة معقّد. استخدم التتبّع اليدوي.");
    return outline.map(([x,y])=>[x/width,y/height]);
  }

  function fromImage(image) {
    const scale=Math.min(1,768/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return extract(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  }
  function fromMask(source){
    if(!source?.width || !source?.height) fail("لم يُرجع نموذج العزل قناعًا صالحًا.");
    const scale=Math.min(1,768/Math.max(source.width,source.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    const {data}=ctx.getImageData(0,0,canvas.width,canvas.height),w=canvas.width,h=canvas.height;
    for(let i=0;i<w*h;i++){
      const alpha=data[i*4+3]/255, foreground=data[i*4]*alpha>=128;
      const x=i%w,y=Math.floor(i/w);
      if(foreground && (x<2||x>=w-2||y<2||y>=h-2))fail("القناع يلامس طرف الصورة. ضع القطعة كاملة في المنتصف.");
      data[i*4]=data[i*4+1]=data[i*4+2]=foreground?255:0;data[i*4+3]=255;
    }
    return extract(data,w,h);
  }
  globalThis.MarkAutoOutline={extract,fromImage,fromMask};
})();
