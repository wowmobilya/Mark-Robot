// Decode locally, strip image metadata and bound the texture stored with the drawing.
export async function readCustomFinish(file) {
  if (!file || file.size > 20 * 1024 * 1024) throw Error('tooLarge');
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = (start, end) => String.fromCharCode(...header.slice(start, end));
  const supported = header[0] === 255 && header[1] === 216 && header[2] === 255 ||
    header[0] === 137 && ascii(1, 4) === 'PNG' ||
    ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (!supported) throw Error('invalidFile');
  if(header.length>=24 && ascii(1,4)==='PNG'){
    const dimensions=new DataView(header.buffer);
    if(dimensions.getUint32(16)*dimensions.getUint32(20)>64000000)throw Error('tooLarge');
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw Error('invalidFile');
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d', {alpha:false});
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const data = canvas.toDataURL('image/jpeg',0.80);
    if (!data.startsWith('data:image/jpeg;base64,')) throw Error('invalidFile');
    if (data.length > 256000) throw Error('tooLarge');
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
