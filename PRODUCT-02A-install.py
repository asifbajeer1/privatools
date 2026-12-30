#!/usr/bin/env python3
"""PrivaTools PRODUCT-02A: guarded local installer; no commits or deployments."""
from pathlib import Path
import subprocess, json, re, sys

def run(*args):
    return subprocess.check_output(args, text=True).strip()
root=Path(run('git','rev-parse','--show-toplevel'))
if root.name!='privatools': sys.exit('STOP: run from privatools repository')
if run('git','status','--porcelain','--untracked-files=no'): sys.exit('STOP: tracked changes must be committed first')
subprocess.run(['git','merge-base','--is-ancestor','73a8351','HEAD'],check=True)
if run('git','branch','--show-current')!='product/02a-pdf-foundation': sys.exit('STOP: switch to product/02a-pdf-foundation first')
changes={}
def read(name): return (root/name).read_text(encoding='utf-8')
def add(name, text):
    if (root/name).exists(): raise SystemExit('STOP: file already exists: '+name)
    changes[name]=text.lstrip('\n')
def replace(name, old, new):
    s=changes.get(name,read(name))
    if s.count(old)!=1: raise SystemExit('STOP: unexpected anchor in '+name+': '+old[:100])
    changes[name]=s.replace(old,new,1)

# Catalog changes use the installed TypeScript parser, not guesses about formatting.
# Clone the existing JPG tool entry, preserving any required fields, and replace known semantics.
CATALOG=r'''
const ts=require('typescript'), fs=require('fs');
const path='src/lib/product-tools.ts', s=fs.readFileSync(path,'utf8');
const sf=ts.createSourceFile(path,s,ts.ScriptTarget.Latest,true);
let arr; function visit(n){if(ts.isVariableDeclaration(n)&&n.name.getText(sf)==='productTools'){let i=n.initializer;while(i&&(ts.isAsExpression(i)||ts.isSatisfiesExpression(i)||ts.isParenthesizedExpression(i)))i=i.expression;if(i&&ts.isArrayLiteralExpression(i))arr=i;}ts.forEachChild(n,visit)}visit(sf);
if(!arr||arr.elements.length!==29)throw Error('Expected a 29-entry literal productTools array; inspect source');
const prop=(o,k)=>o.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf).replace(/^['"]|['"]$/g,'')===k);
const jpg=arr.elements.find(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/jpg-to-pdf');
if(!jpg)throw Error('JPG catalog object missing');
const required=['href','title','description','keywords','category'];for(const k of required)if(!prop(jpg,k))throw Error('Missing '+k);
if(prop(jpg,'category').initializer.text!=='PDF tools')throw Error('Unexpected category');
const rows=[['/pdf/to-jpg','PDF to JPG','Convert selected PDF pages into downloadable JPEG images.','pdf to jpg jpeg convert page image'],['/pdf/to-png','PDF to PNG','Render selected PDF pages into downloadable PNG images.','pdf to png convert page image lossless'],['/pdf/to-text','PDF to Text','Extract embedded selectable text from PDF pages into a plain text file.','pdf to text txt extract selectable text']];
const allowed=new Set(['href','title','description','keywords','category','aliases','icon','action']);
for(const p of jpg.properties){if(!ts.isPropertyAssignment(p)||!allowed.has(p.name.getText(sf).replace(/^['"]|['"]$/g,'')))throw Error('Review unexpected catalog property: '+p.getText(sf));}
function object(row){let out=jpg.getText(sf),base=jpg.getStart(sf);let edits=[];for(const [k,v] of Object.entries({href:row[0],title:row[1],description:row[2],keywords:row[3],aliases:'',action:row[0].endsWith('/to-text')?'Extract text':'Convert PDF'})){const p=prop(jpg,k);if(!p)continue;if(!ts.isStringLiteralLike(p.initializer))throw Error('Unexpected value type '+k);edits.push([p.initializer.getStart(sf)-base,p.initializer.end-base,JSON.stringify(v)])}for(const [a,b,v] of edits.sort((x,y)=>y[0]-x[0]))out=out.slice(0,a)+v+out.slice(b);return out}
// Insert after the last PDF tool, without relying on trailing-comma formatting.
const at=jpg.end;
let result=s.slice(0,at)+',\n  '+rows.map(object).join(',\n  ')+s.slice(at);
// Preserve existing JPG title and URL (old tests and users); add discoverable mixed-format keywords and description.
const edits=[];for(const [k,v] of Object.entries({description:'Create a PDF from JPEG images, or use the mixed-image option for PNG and WebP.',keywords:prop(jpg,'keywords').initializer.text+' image to pdf png webp'})){const p=prop(jpg,k);edits.push([p.initializer.getStart(sf),p.initializer.end,JSON.stringify(v)])}for(const [a,b,v] of edits.sort((x,y)=>y[0]-x[0]))result=result.slice(0,a)+v+result.slice(b);
const parsed=ts.createSourceFile(path,result,ts.ScriptTarget.Latest,true);if(parsed.parseDiagnostics.length)throw Error('Catalog edit failed syntax check');process.stdout.write(result);
'''
try: changes['src/lib/product-tools.ts']=subprocess.check_output(['node','-e',CATALOG],cwd=root,text=True)
except subprocess.CalledProcessError: sys.exit('STOP: catalog structure needs inspection; no files written')
for path, example in [('/pdf/to-jpg','Select pages 1-2 of a report and export at 144 DPI for two JPEG images.'),('/pdf/to-png','Choose page 1 of a diagram and save it as a PNG image.'),('/pdf/to-text','Select a text-based PDF and download its embedded text as a TXT file.')]:
    name='src/lib/tool-examples.ts'; s=changes.get(name,read(name)); anchor='export const toolExamples: Record<string, string> = {'
    if s.count(anchor)!=1: sys.exit('STOP: examples schema changed')
    changes[name]=s.replace(anchor,anchor+'\n  '+json.dumps(path)+': '+json.dumps(example)+',',1)
# Keep JPEG workbench and tests; expose a separate mixed-format mode in same page.
replace('src/components/PdfToolPage.tsx',"import SiteLayout from './SiteLayout';","import SiteLayout from './SiteLayout';\nimport MixedImagePdf from './MixedImagePdf';")
replace('src/components/PdfToolPage.tsx','</ToolPageFrame>',"{task === 'jpg-to-pdf' && <MixedImagePdf />}\n      </ToolPageFrame>")
# Change existing JPG-only notes so they refer to the original workflow, not the entire page.
s=changes['src/components/PdfToolPage.tsx']
s=s.replace('Only JPEG images are supported. PNG, HEIC and animated images are not converted.','The original JPEG workflow accepts JPEG only. For PNG and WebP, use the mixed-image converter below. HEIC and animated images are not supported.')
changes['src/components/PdfToolPage.tsx']=s
# Update known intentional inventory invariants, not actual behavior assertions.
name='tests/site-url.test.mjs'; s=read(name)
for old,new in [('all 29 tools','all 32 tools'),('routes.length, 40','routes.length, 43'),('new Set(routes).size, 40','new Set(routes).size, 43'),('xml.match(/<url>/g)?.length, 40','xml.match(/<url>/g)?.length, 43')]:
    if s.count(old)!=1: sys.exit('STOP: sitemap count assertion changed: '+old)
    s=s.replace(old,new,1)
changes[name]=s
# Find the specific catalog test, and change only count assertions inside that test.
found=[]
for path in (root/'tests').glob('*.mjs'):
    s=path.read_text(encoding='utf-8')
    if 'product catalog preserves 29 tools across six complete categories' not in s: continue
    a=s.index('product catalog preserves 29 tools across six complete categories'); b=s.find('\n});',a)
    if b<0: sys.exit('STOP: cannot locate catalog test end')
    block=s[a:b]; block=block.replace('29 tools','32 tools')
    block,n=re.subn(r'(productTools\.length\s*,\s*)29\b',r'\g<1>32',block)
    # Some catalog tests also assert unique hrefs and PDF category size.
    block=re.sub(r'(\.size\s*,\s*)29\b',r'\g<1>32',block)
    block=re.sub(r"(['\"]PDF tools['\"]\s*:\s*)6\b",r'\g<1>9',block)
    block=re.sub(r"(['\"]PDF tools['\"]\s*,\s*)6\b",r'\g<1>9',block)
    if re.search(r'\b29\b',block): sys.exit('STOP: unrecognized catalog count assertion: '+block)
    changes[str(path.relative_to(root))]=s[:a]+block+s[b:];found.append(path)
if len(found)!=1: sys.exit('STOP: expected one catalog inventory test')

add('scripts/prepare-pdfjs-assets.mjs',r'''
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const root=join(process.cwd(),'node_modules','pdfjs-dist');
const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
if(version!=='6.5.438') throw Error('Review PDF.js version before changing locked assets: '+version);
const target=join(process.cwd(),'public','pdfjs-assets');
rmSync(target,{recursive:true,force:true});mkdirSync(target,{recursive:true});
for(const name of ['cmaps','standard_fonts','iccs','wasm','LICENSE']) {
  if(existsSync(join(root,name))) cpSync(join(root,name),join(target,name),{recursive:true});
}
for(const name of ['pdf.worker.min.mjs','pdf.sandbox.min.mjs']) {
  if(name.includes('sandbox')) continue; // no scripting runtime
  cpSync(join(root,'build',name),join(target,name));
}
console.log('PDF.js same-origin assets prepared:',version);
''')
# Add prebuild/predev hooks without overriding existing commands.
pkg=json.loads(read('package.json'))
if 'pdfjs-dist' in pkg.get('dependencies',{}): sys.exit('STOP: PDF.js already installed; review')
for hook in ['prebuild','predev']:
    old=pkg['scripts'].get(hook,''); pkg['scripts'][hook]=(old+' && ' if old else '')+'node scripts/prepare-pdfjs-assets.mjs'
changes['package.json']=json.dumps(pkg,indent=2,ensure_ascii=False)+'\n'
changes['.gitignore']=read('.gitignore').rstrip()+'\n\n# Generated from locked PDF.js dependency\n/public/pdfjs-assets/\n'

add('src/lib/pdf/render-convert.ts',r'''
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
''')
add('src/components/PdfConversionWorkbench.tsx',r'''
import { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';
import { convertPdf, PDF_LIMIT, type Format } from '../lib/pdf/render-convert';
const meta={
  jpg:{title:'PDF to JPG',description:'Convert selected PDF pages into downloadable JPEG images.'},
  png:{title:'PDF to PNG',description:'Render selected PDF pages into downloadable PNG images.'},
  text:{title:'PDF to Text',description:'Extract embedded selectable text from PDF pages into a plain text file.'},
};
type LinkOutput={name:string;url:string;size:number};
export default function PdfConversionWorkbench({format}:{format:Format}){
  const m=meta[format]; const [file,setFile]=useState<File|null>(null);
  const [range,setRange]=useState(''),[dpi,setDpi]=useState(144),[quality,setQuality]=useState(0.9);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [outputs,setOutputs]=useState<LinkOutput[]>([]);
  const operation=useRef<AbortController|null>(null), urls=useRef<string[]>([]),picker=useRef<HTMLInputElement>(null);
  function release(){for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];}
  function resetOutput(){release();setOutputs([]);setError('');setMessage('');}
  useEffect(()=>()=>{operation.current?.abort();for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];},[]);
  async function run(){
    if(!file||operation.current)return;
    resetOutput();const controller=new AbortController();operation.current=controller;setBusy(true);setMessage('Opening PDF locally…');
    try{
      const result=await convertPdf(file,format,range,dpi,quality,controller.signal,(n,total)=>setMessage(`Processed ${n} of ${total} pages.`));
      if(controller.signal.aborted)return;
      const links=result.outputs.map(({name,blob})=>{const url=URL.createObjectURL(blob);urls.current.push(url);return {name,url,size:blob.size};});
      setOutputs(links);setMessage(`Ready to download.${result.blankPages?` ${result.blankPages} selected pages contained no extractable text.`:''}`);
    }catch(e){if(!controller.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Conversion failed. Try a smaller PDF.');}}
    finally{if(operation.current===controller){operation.current=null;if(controller.signal.aborted)setMessage('Cancelled.');setBusy(false);}}
  }
  return <SiteLayout prototype footerNote="PDF conversion uses your browser; files are not sent to a conversion service.">
    <Head><title>{m.title} | PrivaTools</title><meta name="description" content={m.description}/></Head>
    <ToolPageFrame title={m.title} category="PDF tools" icon="▤" description={m.description}
      instructions={['Choose one unencrypted PDF.','Choose a page range and export settings.','Convert locally and download the result.']}
      relatedHref={format==='jpg'?'/pdf/to-png':'/pdf/to-jpg'} relatedTitle={format==='jpg'?'PDF to PNG':'PDF to JPG'}
      faqs={[{question:'Are my files uploaded?',answer:'The conversion reads your PDF in this browser. It loads processing code and resources from this site; the tool does not upload your PDF to a processing service.'},{question:'Can I convert scanned PDFs?',answer:format==='text'?'Only embedded text is extracted. Scans without a text layer require OCR, which is not included. Reading order and formatting may differ.':'Scanned pages can be rendered as images. Password-protected PDFs and some unusual PDF features are not supported.'}]}>
      <LocalProcessingNote>Conversion happens locally in this browser.</LocalProcessingNote>
      <section className="tool-interface pdf-workbench space-y-5" aria-label={`${m.title} controls`} aria-busy={busy}>
        <label className="block font-semibold" htmlFor="conversion-pdf">Choose PDF</label>
        <input ref={picker} id="conversion-pdf" type="file" accept=".pdf,application/pdf" disabled={busy} className="block w-full rounded-lg border p-3" onChange={e=>{resetOutput();const f=e.currentTarget.files?.[0]??null;if(f&&(!f.size||f.size>PDF_LIMIT)){setFile(null);setError('Choose a nonempty PDF up to 25 MB.');e.currentTarget.value='';}else setFile(f);}}/>
        <p className="text-sm">25 MB per PDF, up to 250 document pages. {format==='text'?'Text only; no OCR.':'Export up to 25 selected pages per operation.'}</p>
        <label htmlFor="conversion-pages" className="block font-semibold">Pages (optional)</label>
        <input id="conversion-pages" value={range} disabled={busy} placeholder="1, 3-5" onChange={e=>{setRange(e.target.value);resetOutput();}} className="w-full rounded-lg border p-2"/>
        <p className="text-sm">Leave blank for all pages within the operation limit.</p>
        {format!=='text'&&<label className="block font-semibold">Resolution
          <select disabled={busy} value={dpi} onChange={e=>{setDpi(Number(e.target.value));resetOutput();}} className="ml-2 rounded-lg border p-2"><option value={72}>72 DPI</option><option value={144}>144 DPI</option><option value={216}>216 DPI</option></select></label>}
        {format==='jpg'&&<label className="block font-semibold">JPEG quality: {Math.round(quality*100)}%
          <input className="block w-full" type="range" min="0.5" max="1" step="0.05" disabled={busy} value={quality} onChange={e=>{setQuality(Number(e.target.value));resetOutput();}}/></label>}
        <div className="flex flex-wrap gap-3"><button type="button" disabled={!file||busy} className="button-primary disabled:opacity-50" onClick={()=>void run()}>{format==='text'?'Extract text':'Convert PDF'}</button>
          {busy?<button type="button" className="category-tab" onClick={()=>operation.current?.abort()}>Cancel</button>:<button type="button" className="category-tab" onClick={()=>{resetOutput();setFile(null);if(picker.current)picker.current.value='';}}>Clear</button>}</div>
        <p role="status" aria-live="polite">{message}</p>{error&&<p role="alert" className="workbench-error">{error}</p>}
        {outputs.length>0&&<section aria-label="Conversion downloads" className="space-y-3"><h2 className="font-semibold">Download results</h2><ul className="space-y-2">{outputs.map(o=><li key={o.name} className="flex flex-wrap items-center gap-3"><span className="break-all">{o.name} ({Math.max(1,Math.round(o.size/1024))} KB)</span><a className="button-primary" download={o.name} href={o.url}>Download {format==='text'?'TXT':format.toUpperCase()}</a></li>)}</ul></section>}
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
''')
for fmt in ['jpg','png','text']:
    add(f'src/pages/pdf/to-{fmt}.tsx',f"import PdfConversionWorkbench from '../../components/PdfConversionWorkbench';\nexport default function Page() {{ return <PdfConversionWorkbench format=\"{fmt}\" />; }}\n")
add('src/lib/pdf/mixed-image-pdf.ts',r'''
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
''')
add('src/components/MixedImagePdf.tsx',r'''
import {useEffect,useRef,useState} from 'react';
import {mixedImagePdf} from '../lib/pdf/mixed-image-pdf';
export default function MixedImagePdf(){
  const [files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[url,setUrl]=useState('');
  const controller=useRef<AbortController|null>(null),link=useRef(''),input=useRef<HTMLInputElement>(null);
  function clearResult(){if(link.current)URL.revokeObjectURL(link.current);link.current='';setUrl('');setError('');setMessage('');}
  useEffect(()=>()=>{controller.current?.abort();if(link.current)URL.revokeObjectURL(link.current);},[]);
  function change(list:File[]){clearResult();setFiles(list);}
  function move(index:number,delta:number){const next=[...files];[next[index],next[index+delta]]=[next[index+delta],next[index]];change(next);}
  async function run(){if(controller.current||!files.length)return;clearResult();const abort=new AbortController();controller.current=abort;setBusy(true);setMessage('Preparing images…');try{const blob=await mixedImagePdf(files,abort.signal,(n,total)=>setMessage(`Processed ${n} of ${total} images.`));if(!abort.signal.aborted){link.current=URL.createObjectURL(blob);setUrl(link.current);setMessage('Mixed-image PDF ready to download.');}}catch(e){if(!abort.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Could not convert these images.');}}finally{controller.current=null;setBusy(false);if(abort.signal.aborted)setMessage('Cancelled.');}}
  return <section className="tool-interface pdf-workbench space-y-4" aria-labelledby="mixed-image-heading" aria-busy={busy}>
    <h2 id="mixed-image-heading" className="font-semibold">Image to PDF — JPG, PNG &amp; WebP</h2>
    <p>Combine mixed static image formats into one PDF. One image per page, in your chosen order. Transparent areas become white. The original JPEG-only workflow above remains available.</p>
    <label htmlFor="mixed-image-files" className="block font-semibold">Choose mixed images</label>
    <input id="mixed-image-files" ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple disabled={busy} className="block w-full rounded-lg border p-3" onChange={e=>change(Array.from(e.currentTarget.files??[]))}/>
    <p className="text-sm">1–20 images; 20 MB each, 40 MB combined, 12 megapixels each, 40 megapixels combined.</p>
    <ol className="space-y-2">{files.map((f,i)=><li key={`${f.name}-${i}`} className="flex flex-wrap items-center gap-2"><span className="break-all">{i+1}. {f.name}</span><button type="button" className="category-tab" disabled={busy||i===0} onClick={()=>move(i,-1)} aria-label={`Move mixed image ${i+1} up`}>↑</button><button type="button" className="category-tab" disabled={busy||i===files.length-1} onClick={()=>move(i,1)} aria-label={`Move mixed image ${i+1} down`}>↓</button><button type="button" className="category-tab" disabled={busy} onClick={()=>change(files.filter((_,index)=>index!==i))}>Remove</button></li>)}</ol>
    <div className="flex flex-wrap gap-3"><button type="button" className="button-primary disabled:opacity-50" disabled={busy||files.length===0} onClick={()=>void run()}>Create mixed-image PDF</button>{busy?<button type="button" className="category-tab" onClick={()=>controller.current?.abort()}>Cancel mixed conversion</button>:<button type="button" className="category-tab" onClick={()=>{change([]);if(input.current)input.current.value='';}}>Clear mixed images</button>}</div>
    <p role="status" aria-live="polite">{message}</p>{error&&<p role="alert" className="workbench-error">{error}</p>}{url&&<a className="button-primary" href={url} download="images.pdf">Download mixed-image PDF</a>}
  </section>;
}
''')
add('tests/e2e/product-02a.spec.ts',r'''
import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {readFile} from 'node:fs/promises';
async function fixture(){const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);for(const text of ['Alpha example','Beta example']){const p=pdf.addPage([200,100]);p.drawText(text,{x:10,y:50,font,size:12});}return Buffer.from(await pdf.save());}
for(const format of ['jpg','png','text'] as const){test(`PRODUCT-02A PDF to ${format} produces local output`,async({page})=>{
  await page.goto(`/pdf/to-${format}`);const requests:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&(r.method()==='POST'||!r.url().startsWith(new URL(page.url()).origin+'/')))requests.push(r.url());});
  await page.locator('#conversion-pdf').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:await fixture()});
  await page.locator('#conversion-pages').fill('2');
  await page.getByRole('button',{name:format==='text'?'Extract text':'Convert PDF',exact:true}).click();
  const a=page.getByRole('link',{name:format==='text'?'Download TXT':`Download ${format.toUpperCase()}`,exact:true});await expect(a).toBeVisible({timeout:25_000});
  const download=page.waitForEvent('download');await a.click();const d=await download;const path=await d.path();const bytes=await readFile(path!);
  if(format==='text'){expect(bytes.toString()).toContain('Beta example');expect(bytes.toString()).not.toContain('Alpha example');}
  else if(format==='png'){expect(bytes.subarray(0,8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));expect(bytes.readUInt32BE(16)).toBe(400);expect(bytes.readUInt32BE(20)).toBe(200);}
  else expect(bytes.subarray(0,2)).toEqual(Buffer.from([255,216]));
  expect(requests).toEqual([]);
});}
test('PRODUCT-02A rejects malformed PDF',async({page})=>{await page.goto('/pdf/to-text');await page.locator('#conversion-pdf').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a pdf')});await page.getByRole('button',{name:'Extract text',exact:true}).click();await expect(page.getByRole('alert')).toContainText('valid PDF');});
test('PRODUCT-02A text extraction does not mislabel blank PDF as OCR',async({page})=>{const pdf=await PDFDocument.create();pdf.addPage();await page.goto('/pdf/to-text');await page.locator('#conversion-pdf').setInputFiles({name:'blank.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});await page.getByRole('button',{name:'Extract text',exact:true}).click();await expect(page.getByRole('alert')).toContainText('No selectable text',{timeout:25_000});});
test('PRODUCT-02A invalid page selection cannot create output',async({page})=>{await page.goto('/pdf/to-png');await page.locator('#conversion-pdf').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:await fixture()});await page.locator('#conversion-pages').fill('3');await page.getByRole('button',{name:'Convert PDF',exact:true}).click();await expect(page.getByRole('alert')).toContainText('within 1–2',{timeout:25_000});await expect(page.getByRole('link',{name:'Download PNG',exact:true})).toHaveCount(0);});
test('PRODUCT-02A mixed PNG and WebP creates ordered PDF',async({page})=>{
  await page.goto('/pdf/jpg-to-pdf');
  const generated=[Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGP8z0BbwERj80ctGLVg1IJRC0YtoAoAAHBbAR/iw2C0AAAAAElFTkSuQmCC','base64'),Buffer.from('UklGRkgAAABXRUJQVlA4IDwAAAAwAwCdASoQACAAPm0skUWkIqGYBABABsSgC7LoB+AACEUAAP7wm0P/kFywuuRr/8gP+QH/ID/+PgIkAAA=','base64')];
  await page.locator('#mixed-image-files').setInputFiles([{name:'one.png',mimeType:'image/png',buffer:Buffer.from(generated[0])},{name:'two.webp',mimeType:'image/webp',buffer:Buffer.from(generated[1])}]);
  await page.getByRole('button',{name:'Move mixed image 2 up'}).click();await page.getByRole('button',{name:'Create mixed-image PDF'}).click();const a=page.getByRole('link',{name:'Download mixed-image PDF'});await expect(a).toBeVisible({timeout:25_000});const pending=page.waitForEvent('download');await a.click();const d=await pending;const doc=await PDFDocument.load(await readFile((await d.path())!));expect(doc.getPageCount()).toBe(2);expect(doc.getPage(0).getSize()).toEqual({width:16,height:32});expect(doc.getPage(1).getSize()).toEqual({width:32,height:16});
});
''')
add('docs/product/PRODUCT-02A.md',r'''
# PRODUCT-02A — PDF rendering & conversion foundation

Candidate implementation, pending actual Codespaces validation. Adds /pdf/to-jpg, /pdf/to-png and /pdf/to-text. Retains /pdf/jpg-to-pdf and its original JPEG workflow; adds a mixed JPG/PNG/WebP converter on the same page. No removal, billing, design rewrite, analytics changes or production deploy. 32 catalog entries; expected sitemap 43 entries.

PDF.js 6.5.438 is pinned separately with npm install --save-exact. See https://www.npmjs.com/package/pdfjs-dist and https://github.com/mozilla/pdf.js/security/advisories/GHSA-hq66-cqwq-w95j (patched in 6.2.108). No PDF scripting viewer is loaded. Same-origin generated worker and resources, no CDN dependency, no CSP weakening. WASM disabled initially; rare image codecs and unusual PDFs may fail. Test complex documents before release. Embedded text only; no OCR, no layout-preserving Word output. PDF to image exports separate files, not ZIP. Mixed-image mode flattens transparency to white, uses original aspect ratio, bounds dimensions and has no margins/paper presets yet. The legacy JPEG route remains available without a second catalog listing. All processing limits are safety limits, not paid tiers.

Run unit/type/lint/build and new plus existing PDF/browser tests with correct preview SITE_URL. Verify catalog search, sitemap, examples and cross-browser output, including no file upload. Review npm audit and copied asset size/license; don't run npm audit fix automatically. Confirm same-origin worker MIME, CSP and actual deployed behavior before production. Update hard-coded inventory checks only when they represent catalog counts; never weaken functional checks. If an anchor or test fails, inspect before commit. No actual repository execution performed by installer author.
''')
# All guard checks precede filesystem writes. Inspect planned patch before applying.
print('Prepared files:')
for name in sorted(changes): print(' ',name)
if '--apply' not in sys.argv:
    print('DRY RUN ONLY: use --apply after reviewing paths');sys.exit(0)
for name,text in changes.items():
    path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text,encoding='utf-8')
print('PASS: source installed. Next install exact PDF.js dependency, then run tests. No commit or deploy.')
