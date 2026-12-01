self.onmessage=async ({data})=>{
  try{
    const {warpPixels}=await import('./cad-photo-perspective.mjs');
    const source=new Uint8ClampedArray(data.buffer);
    const result=warpPixels(source,data.sourceWidth,data.sourceHeight,data.width,data.height,data.inverse);
    self.postMessage({buffer:result.buffer},[result.buffer]);
  }catch(error){self.postMessage({error:String(error)});}
};
