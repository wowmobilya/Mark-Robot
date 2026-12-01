importScripts('./vendor/opencv-4.10/opencv.js');
let runtime;
self.onmessage=async ({data})=>{
  let src,gray,binary,contours,hierarchy;
  try{
    runtime=runtime||new Promise((resolve,reject)=>cv.then(()=>resolve(true),reject));
    await runtime;const api=cv;
    const {width,height,pixels}=data;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width*height>1600000||
      !(pixels instanceof ArrayBuffer)||pixels.byteLength!==width*height*4)throw Error('invalid image');
    src=api.matFromArray(height,width,api.CV_8UC4,new Uint8Array(pixels));
    gray=new api.Mat();binary=new api.Mat();contours=new api.MatVector();hierarchy=new api.Mat();
    api.cvtColor(src,gray,api.COLOR_RGBA2GRAY);
    api.threshold(gray,binary,0,255,api.THRESH_BINARY_INV|api.THRESH_OTSU);
    api.findContours(binary,contours,hierarchy,api.RETR_LIST,api.CHAIN_APPROX_SIMPLE);
    const result=[];
    for(let i=0;i<contours.size();i++){
      const contour=contours.get(i),approx=new api.Mat();
      try{
        const area=Math.abs(api.contourArea(contour));
        if(area<36||area>width*height*.92)continue;
        api.approxPolyDP(contour,approx,Math.max(.7,api.arcLength(contour,true)*.002),true);
        if(approx.rows<3||approx.rows>128)continue;
        const points=[];
        for(let j=0;j<approx.rows;j++)points.push([approx.data32S[j*2],approx.data32S[j*2+1]]);
        result.push({points,area});
        if(result.length>256)throw Error('too many contours');
      }finally{contour.delete();approx.delete();}
    }
    result.sort((a,b)=>b.area-a.area);
    self.postMessage({width,height,contours:result});
  }catch(error){self.postMessage({error:String(error)});}
  finally{src?.delete();gray?.delete();binary?.delete();contours?.delete();hierarchy?.delete();}
};
