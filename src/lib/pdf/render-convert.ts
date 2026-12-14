// Browser-only PDF renderer. No document upload or remote PDF URL support.
export const PDF_LIMIT = 25 * 1024 * 1024;
export const MAX_DOCUMENT_PAGES = 250;
export const MAX_RENDER_PAGES = 25;
const MAX_PIXELS = 12_000_000;
const MAX_TOTAL_PIXELS = 60_000_000;
const MAX_OUTPUT_BYTES = 50 * 1024 * 1024;
export type Output = { name: string; blob: Blob };
export type Format = 'jpg' | 'png' | 'text';
export function selectedPages(range: string, total: number, limit: number): number[] {
  if (!Number.isInteger(total) || total < 1 || total > MAX_DOCUMENT_PAGES) throw Error('Use a PDF with 1–250 pages.');
  if (!range.trim()) {
    if(total > limit) throw Error(`Choose up to ${limit} pages using a range.`);
    return Array.from({length:total},(_,i)=>i+1);
  }
  if(range.length>2000) throw Error('Page selection is too long.');
  const pages=new Set<number>();
  for(const part of range.split(',')) {
    const m=part.trim().match(/^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
    if(!m) throw Error('Enter page numbers such as 1, 3-5.');
    const a=Number(m[1]),b=Number(m[2]??m[1]);
    if(a<1||b<a||b>total) throw Error(`Page selection must be within 1–${total}.`);
    for(let n=a;n<=b;n++){pages.add(n);if(pages.size>limit)throw Error(`Choose up to ${limit} pages.`);}
  }
  return [...pages].sort((a,b)=>a-b);
}
export function canvasBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(!blob||blob.type!==mime)reject(Error('The browser could not create the requested image format.'));
    else resolve(blob);
  },mime,quality));
}
function check(signal: AbortSignal){if(signal.aborted)throw new DOMException('Cancelled','AbortError');}
export async function convertPdf(file: File, format: Format, range: string, dpi: number, quality: number, signal: AbortSignal, progress: (done:number,total:number)=>void): Promise<{outputs:Output[]; blankPages:number}> {
  if(!file.size||file.size>PDF_LIMIT) throw Error('Choose a PDF up to 25 MB.');
  const data=new Uint8Array(await file.arrayBuffer()); check(signal);
  if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-')) throw Error('Choose a valid PDF file.');
  const pdfjs=await import('pdfjs-dist');check(signal);
  pdfjs.GlobalWorkerOptions.workerSrc='/pdfjs-assets/pdf.worker.min.mjs';
  const task=pdfjs.getDocument({data,cMapUrl:'/pdfjs-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs-assets/standard_fonts/',iccUrl:'/pdfjs-assets/iccs/',wasmUrl:'/pdfjs-assets/wasm/',useWasm:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,enableXfa:false,stopAtErrors:true,canvasMaxAreaInBytes:48_000_000});
  let destroyed:Promise<void>|undefined;
  const destroy=()=>{destroyed??=task.destroy();return destroyed;};
  const cancel=()=>{void destroy().catch(()=>{});}; signal.addEventListener('abort',cancel,{once:true});
  // Do not prompt for passwords or run document actions/scripts.
  task.onPassword=()=>{void destroy().catch(()=>{});};
  try {
    const doc=await task.promise;check(signal);
    const pages=selectedPages(range,doc.numPages,format==='text'?MAX_DOCUMENT_PAGES:MAX_RENDER_PAGES);
    if(format!=='text'&&(![72,144,216].includes(dpi)||quality<0.5||quality>1))throw Error('Invalid export settings.');
    const outputs:Output[]=[], parts:string[]=[];let blankPages=0,pixels=0,bytes=0,chars=0;
    const base=file.name.replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90)||'document';
    for(const [index,n] of pages.entries()) {
      check(signal); const page=await doc.getPage(n);check(signal);
      try {
        if(format==='text'){
          const content=await page.getTextContent();
          const text=content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join('').trim();
          if(!text)blankPages++;
          chars+=text.length;if(chars>5_000_000)throw Error('Extracted text is too large. Choose fewer pages.');
          parts.push(`--- Page ${n} ---\n${text}`);
        }else{
          const viewport=page.getViewport({scale:dpi/72});
          const w=Math.ceil(viewport.width),h=Math.ceil(viewport.height);
          if(!Number.isSafeInteger(w*h)||w<1||h<1||w>10000||h>10000||w*h>MAX_PIXELS||(pixels+=w*h)>MAX_TOTAL_PIXELS)throw Error('Image size limit exceeded. Choose fewer pages or a lower resolution.');
          const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          try {
            const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('Canvas is unavailable.');
            const render=page.render({canvas,canvasContext:context,viewport,background:'#ffffff'});
            const stop=()=>render.cancel();signal.addEventListener('abort',stop,{once:true});
            try{await render.promise;check(signal);}finally{signal.removeEventListener('abort',stop);}
            const blob=await canvasBlob(canvas,format==='jpg'?'image/jpeg':'image/png',quality);check(signal);
            bytes+=blob.size;if(bytes>MAX_OUTPUT_BYTES)throw Error('Output exceeds 50 MB. Choose fewer pages or a lower resolution.');
            outputs.push({name:`${base}-page-${String(n).padStart(3,'0')}.${format}`,blob});
          }finally{canvas.width=0;canvas.height=0;}
        }
      }finally{page.cleanup();}
      progress(index+1,pages.length);
    }
    if(format==='text'){
      if(blankPages===pages.length)throw Error('No selectable text found. Scanned documents require OCR (not included yet).');
      outputs.push({name:`${base}.txt`,blob:new Blob([parts.join('\n\n')],{type:'text/plain;charset=utf-8'})});
    }
    return {outputs,blankPages};
  } catch(error){
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    if(error instanceof Error && /password|destroyed/i.test(error.message))throw Error('Password-protected PDFs are not supported.');
    throw error;
  } finally {signal.removeEventListener('abort',cancel);await destroy().catch(()=>{});}
}
