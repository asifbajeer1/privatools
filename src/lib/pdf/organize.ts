import { PDFDocument, degrees } from 'pdf-lib';
import { PDF_LIMIT, canvasBlob } from './render-convert';
export const ORGANIZER_LIMIT=50;
export type PageEdit={index:number;rotation:number};
export type PagePreview={index:number;blob:Blob|null};
function check(signal:AbortSignal){if(signal.aborted)throw new DOMException('Cancelled','AbortError');}
export function normalizeRotation(value:number){return ((value%360)+360)%360;}
async function load(file:File,signal:AbortSignal){
 if(!file.size||file.size>PDF_LIMIT)throw Error('Choose a nonempty PDF up to 25 MB.');
 check(signal);const data=new Uint8Array(await file.arrayBuffer());check(signal);
 if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw Error('Choose a valid PDF file.');
 let doc:PDFDocument;
 try{doc=await PDFDocument.load(data,{updateMetadata:false,throwOnInvalidObject:true});}catch{throw Error('Cannot open this PDF. Encrypted, password-protected or damaged PDFs are not supported.');}
 check(signal);const count=doc.getPageCount();
 if(count<1||count>ORGANIZER_LIMIT)throw Error('Choose a PDF with 1–50 pages.');
 return {data,doc,count};
}
export async function previewPages(file:File,signal:AbortSignal,progress:(done:number,total:number)=>void):Promise<PagePreview[]>{
 const {data,count}=await load(file,signal);
 const pdfjs=await import('pdfjs-dist');check(signal);
 pdfjs.GlobalWorkerOptions.workerSrc='/pdfjs-assets/pdf.worker.min.mjs';
 const task=pdfjs.getDocument({data,cMapUrl:'/pdfjs-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs-assets/standard_fonts/',iccUrl:'/pdfjs-assets/iccs/',wasmUrl:'/pdfjs-assets/wasm/',useWasm:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,enableXfa:false,stopAtErrors:true,canvasMaxAreaInBytes:48_000_000});
 let destroyed:Promise<void>|undefined;const destroy=()=>{destroyed??=task.destroy();return destroyed;};
 const cancel=()=>{void destroy().catch(()=>{});};signal.addEventListener('abort',cancel,{once:true});task.onPassword=cancel;
 try{
  const pdf=await task.promise;check(signal);if(pdf.numPages!==count)throw Error('PDF engines disagree on page count.');
  const result:PagePreview[]=[];
  for(let i=0;i<count;i++){
   check(signal);let blob:Blob|null=null;const page=await pdf.getPage(i+1);
   try{
    const base=page.getViewport({scale:1});const scale=240/Math.max(base.width,base.height);
    if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid page geometry.');
    const viewport=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
    try{
     const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('Canvas unavailable.');
     const render=page.render({canvas,canvasContext:context,viewport,background:'#ffffff'});
     const stop=()=>render.cancel();signal.addEventListener('abort',stop,{once:true});
     try{await render.promise;check(signal);}finally{signal.removeEventListener('abort',stop);}
     blob=await canvasBlob(canvas,'image/jpeg',0.8);check(signal);
    }finally{canvas.width=0;canvas.height=0;}
   }catch{check(signal);}finally{page.cleanup();}
   result.push({index:i,blob});progress(i+1,count);
  }
  return result;
 }finally{signal.removeEventListener('abort',cancel);await destroy().catch(()=>{});}
}
export async function organizePdf(file:File,edits:PageEdit[],signal:AbortSignal):Promise<Blob>{
 const {doc,count}=await load(file,signal);
 if(!edits.length||edits.length>count||new Set(edits.map(e=>e.index)).size!==edits.length||edits.some(e=>!Number.isInteger(e.index)||e.index<0||e.index>=count||![0,90,180,270].includes(e.rotation)))throw Error('Invalid page selection. Keep at least one page.');
 const out=await PDFDocument.create();const pages=await out.copyPages(doc,edits.map(e=>e.index));check(signal);
 const expected=pages.map((p,i)=>{const angle=normalizeRotation(p.getRotation().angle+edits[i].rotation);p.setRotation(degrees(angle));out.addPage(p);return {angle,...p.getSize()};});
 const bytes=await out.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});check(signal);
 if(bytes.length>50*1024*1024)throw Error('Output exceeds the 50 MB safety limit.');
 const verified=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});check(signal);
 if(verified.getPageCount()!==edits.length||verified.getPages().some((p,i)=>{const e=expected[i],s=p.getSize();return normalizeRotation(p.getRotation().angle)!==e.angle||s.width!==e.width||s.height!==e.height;}))throw Error('Output verification failed.');
 return new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
}
