import { PDFDocument } from 'pdf-lib';
import { PDF_LIMIT, MAX_DOCUMENT_PAGES, MAX_RENDER_PAGES, canvasBlob } from './render-convert';
export type CompressionMode = 'light' | 'balanced' | 'strong';
export type CompressionResult = { blob: Blob | null; originalSize: number; resultSize: number; pages: number; mode: CompressionMode };
const MAX_PAGE_PIXELS=12_000_000, MAX_TOTAL_PIXELS=60_000_000;
const MAX_OUTPUT=50*1024*1024;
function check(signal:AbortSignal){if(signal.aborted)throw new DOMException('Cancelled','AbortError');}
function result(bytes:Uint8Array,originalSize:number,pages:number,mode:CompressionMode):CompressionResult{
  const smaller=bytes.byteLength<originalSize;
  return {blob:smaller?new Blob([new Uint8Array(bytes)],{type:'application/pdf'}):null,originalSize,resultSize:smaller?bytes.byteLength:originalSize,pages,mode};
}
export async function compressPdf(file:File,mode:CompressionMode,consent:boolean,signal:AbortSignal,progress:(message:string)=>void):Promise<CompressionResult>{
  if(!['light','balanced','strong'].includes(mode))throw Error('Choose a valid compression mode.');
  if(mode!=='light'&&!consent)throw Error('Confirm image-based compression first.');
  if(!file.size||file.size>PDF_LIMIT)throw Error('Choose a nonempty PDF up to 25 MB.');
  check(signal);const data=new Uint8Array(await file.arrayBuffer());check(signal);
  if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw Error('Choose a valid PDF file.');
  progress('Checking PDF…');
  let original:PDFDocument;
  try{original=await PDFDocument.load(data,{updateMetadata:false,throwOnInvalidObject:true});}catch{throw Error('Cannot open this PDF. Encrypted, password-protected or damaged files are not supported.');}
  check(signal);const count=original.getPageCount();
  if(count<1||count>MAX_DOCUMENT_PAGES)throw Error('Use a PDF with 1–250 pages.');
  if(mode==='light'){
    progress('Optimizing document structure…');
    const bytes=await original.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});check(signal);
    // Round-trip page count before making any output available.
    const verified=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});check(signal);
    if(verified.getPageCount()!==count)throw Error('Output page count did not match the source.');
    return result(bytes,file.size,count,mode);
  }
  if(count>MAX_RENDER_PAGES)throw Error('Image-based compression supports up to 25 pages. Use Light for longer documents.');
  const settings=mode==='balanced'?{dpi:144,quality:0.75}:{dpi:72,quality:0.5};
  const pdfjs=await import('pdfjs-dist');check(signal);
  pdfjs.GlobalWorkerOptions.workerSrc='/pdfjs-assets/pdf.worker.min.mjs';
  const task=pdfjs.getDocument({data,cMapUrl:'/pdfjs-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs-assets/standard_fonts/',iccUrl:'/pdfjs-assets/iccs/',wasmUrl:'/pdfjs-assets/wasm/',useWasm:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,enableXfa:false,stopAtErrors:true,canvasMaxAreaInBytes:48_000_000});
  let destroyed:Promise<void>|undefined;const destroy=()=>{destroyed??=task.destroy();return destroyed;};
  const cancel=()=>{void destroy().catch(()=>{});};signal.addEventListener('abort',cancel,{once:true});task.onPassword=cancel;
  try{
    const doc=await task.promise;check(signal);
    if(doc.numPages!==count)throw Error('PDF engines disagree on page count.');
    const out=await PDFDocument.create();let pixels=0,output=0;
    for(let n=1;n<=count;n++){
      check(signal);const page=await doc.getPage(n);check(signal);
      try{
        const originalViewport=page.getViewport({scale:1}),viewport=page.getViewport({scale:settings.dpi/72});
        const w=Math.ceil(viewport.width),h=Math.ceil(viewport.height);
        if(!Number.isSafeInteger(w*h)||w<1||h<1||w>10000||h>10000||w*h>MAX_PAGE_PIXELS||(pixels+=w*h)>MAX_TOTAL_PIXELS)throw Error('Page size exceeds safe browser limits. Try Strong or Light compression.');
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        try{
          const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('Canvas is unavailable.');
          const render=page.render({canvas,canvasContext:context,viewport,background:'#ffffff'});
          const stop=()=>render.cancel();signal.addEventListener('abort',stop,{once:true});
          try{await render.promise;check(signal);}finally{signal.removeEventListener('abort',stop);}
          const image=await canvasBlob(canvas,'image/jpeg',settings.quality);check(signal);
          output+=image.size;if(output>MAX_OUTPUT)throw Error('Output exceeds browser safety limits.');
          const embedded=await out.embedJpg(await image.arrayBuffer());check(signal);
          const target=out.addPage([originalViewport.width,originalViewport.height]);
          target.drawImage(embedded,{x:0,y:0,width:originalViewport.width,height:originalViewport.height});
        }finally{canvas.width=0;canvas.height=0;}
      }finally{page.cleanup();}
      progress(`Processed ${n} of ${count} pages.`);
    }
    const bytes=await out.save({useObjectStreams:true,addDefaultPage:false});check(signal);
    const verified=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});check(signal);
    if(verified.getPageCount()!==count)throw Error('Output page count did not match the source.');
    return result(bytes,file.size,count,mode);
  }finally{signal.removeEventListener('abort',cancel);await destroy().catch(()=>{});}
}
