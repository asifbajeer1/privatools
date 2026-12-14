import { canvasBlob } from './render-convert';
export const IMAGE_BYTES = 20*1024*1024;
export const TOTAL_IMAGE_BYTES = 40*1024*1024;
const MAX_IMAGE_PIXELS=12_000_000;
// Inspect dimensions and reject animation before allocating a canvas.
export function imageDimensions(bytes:Uint8Array):{width:number;height:number;format:'jpeg'|'png'|'webp'}{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const tag=(offset:number,length:number)=>String.fromCharCode(...bytes.subarray(offset,offset+length));
  const check=(width:number,height:number,format:'jpeg'|'png'|'webp')=>{
    if(!Number.isSafeInteger(width*height)||width<1||height<1||width>10000||height>10000||width*height>MAX_IMAGE_PIXELS)throw Error('Image exceeds 12 megapixels or 10,000 pixels per edge.');
    return {width,height,format};
  };
  if(bytes.length>=33&&bytes[0]===137&&tag(1,3)==='PNG'&&tag(12,4)==='IHDR'){
    let p=8;while(p+12<=bytes.length){const len=view.getUint32(p);if(len>bytes.length-p-12)throw Error('Malformed PNG.');if(tag(p+4,4)==='acTL')throw Error('Animated PNG is not supported.');p+=len+12;}
    return check(view.getUint32(16),view.getUint32(20),'png');
  }
  if(bytes.length>=30&&tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'){
    if(tag(12,4)==='VP8X'){
      if(bytes[20]&2)throw Error('Animated WebP is not supported.');
      return check(1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16),'webp');
    }
    if(tag(12,4)==='VP8 '&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42)return check(view.getUint16(26,true)&16383,view.getUint16(28,true)&16383,'webp');
    if(tag(12,4)==='VP8L'&&bytes[20]===47){const bits=view.getUint32(21,true);return check(1+(bits&16383),1+((bits>>>14)&16383),'webp');}
  }
  if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216){
    let p=2;while(p+4<=bytes.length){if(bytes[p++]!==255)break;while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===217||marker===218)break;if(marker===1||(marker>=208&&marker<=215))continue;if(p+2>bytes.length)break;const len=view.getUint16(p);if(len<2||p+len>bytes.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=7)return check(view.getUint16(p+5),view.getUint16(p+3),'jpeg');p+=len;}
  }
  throw Error('Use valid static JPEG, PNG or WebP images.');
}
export async function mixedImagePdf(files:File[],signal:AbortSignal,progress:(done:number,total:number)=>void):Promise<Blob>{
  if(files.length<1||files.length>20||files.some(f=>!f.size||f.size>IMAGE_BYTES)||files.reduce((a,f)=>a+f.size,0)>TOTAL_IMAGE_BYTES)throw Error('Choose 1–20 images, up to 20 MB each and 40 MB combined.');
  const {PDFDocument}=await import('pdf-lib');const pdf=await PDFDocument.create();let pixels=0,encodedBytes=0;
  for(const [index,file] of files.entries()){
    signal.throwIfAborted();const bytes=new Uint8Array(await file.arrayBuffer());const header=imageDimensions(bytes);pixels+=header.width*header.height;if(pixels>40_000_000)throw Error('Combined images exceed 40 megapixels.');
    const image=await createImageBitmap(new Blob([bytes],{type:`image/${header.format}`}));
    const canvas=document.createElement('canvas');
    try{
      signal.throwIfAborted();if(image.width*image.height>MAX_IMAGE_PIXELS)throw Error('Decoded image exceeds size limit.');
      canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas is unavailable.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
      const mime=header.format==='jpeg'?'image/jpeg':'image/png';const blob=await canvasBlob(canvas,mime,0.95);encodedBytes+=blob.size;if(encodedBytes>50*1024*1024)throw Error('Combined image output exceeds 50 MB.');
      const data=await blob.arrayBuffer();const embedded=mime==='image/jpeg'?await pdf.embedJpg(data):await pdf.embedPng(data);
      // Keep original proportions; cap long page edge to 1440 points for reader compatibility.
      const scale=Math.min(1,1440/Math.max(image.width,image.height));const width=image.width*scale,height=image.height*scale;const page=pdf.addPage([width,height]);page.drawImage(embedded,{x:0,y:0,width,height});
    }finally{image.close();canvas.width=0;canvas.height=0;}
    progress(index+1,files.length);
  }
  signal.throwIfAborted();const result=await pdf.save();signal.throwIfAborted();if(result.length>55*1024*1024)throw Error('PDF output exceeds 55 MB.');
  return new Blob([new Uint8Array(result).buffer],{type:'application/pdf'});
}
