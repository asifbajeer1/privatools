#!/usr/bin/env python3
"""Guarded PRODUCT-02B installer. No dependency changes, commits or deploys."""
from pathlib import Path
import subprocess, json, re, sys

def run(*args): return subprocess.check_output(args,text=True).strip()
root=Path(run('git','rev-parse','--show-toplevel'))
if root.name!='privatools' or Path.cwd()!=root: sys.exit('STOP: run from the privatools root')
if run('git','status','--porcelain','--untracked-files=no'): sys.exit('STOP: commit tracked changes first')
if run('git','branch','--show-current')!='product/02b-pdf-compressor': sys.exit('STOP: switch to product/02b-pdf-compressor')
for f in ['src/lib/pdf/render-convert.ts','src/pages/pdf/to-jpg.tsx','src/pages/pdf/to-png.tsx','src/pages/pdf/to-text.tsx','src/components/PdfConversionWorkbench.tsx']:
    if not (root/f).is_file(): sys.exit('STOP: PRODUCT-02A missing '+f)
pkg=json.loads((root/'package.json').read_text())
if not all(k in pkg.get('dependencies',{}) for k in ['pdf-lib','pdfjs-dist']): sys.exit('STOP: existing PDF dependencies missing')
changes={}
def read(name): return (root/name).read_text(encoding='utf-8')
def add(name,s):
    if (root/name).exists(): sys.exit('STOP: existing file '+name)
    changes[name]=s.lstrip('\n')
cat=r'''
const ts=require('typescript'),fs=require('fs'),path='src/lib/product-tools.ts',s=fs.readFileSync(path,'utf8');
const sf=ts.createSourceFile(path,s,ts.ScriptTarget.Latest,true);let arr;
function walk(n){if(ts.isVariableDeclaration(n)&&n.name.getText(sf)==='productTools'){let i=n.initializer;while(i&&(ts.isAsExpression(i)||ts.isSatisfiesExpression(i)||ts.isParenthesizedExpression(i)))i=i.expression;if(i&&ts.isArrayLiteralExpression(i))arr=i;}ts.forEachChild(n,walk)}walk(sf);
if(!arr||arr.elements.length!==32)throw Error('Expected 32 catalog tools after PRODUCT-02A');
const prop=(o,k)=>o.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf).replace(/^['"]|['"]$/g,'')===k);
const row=arr.elements.find(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/to-jpg');
if(!row)throw Error('Missing PDF to JPG catalog row');
if(arr.elements.some(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/compress'))throw Error('Compressor already exists');
const values={href:'/pdf/compress',title:'Compress PDF',description:'Reduce PDF file size locally with structural optimization or optional image-based compression.',keywords:'compress pdf reduce pdf file size smaller pdf shrink pdf kb mb',aliases:'',action:'Compress PDF'};
const allowed=new Set([...Object.keys(values),'category','icon']);
for(const p of row.properties)if(!ts.isPropertyAssignment(p)||!allowed.has(p.name.getText(sf).replace(/^['"]|['"]$/g,'')))throw Error('Review catalog property '+p.getText(sf));
let out=row.getText(sf),base=row.getStart(sf),edits=[];
for(const [k,v] of Object.entries(values)){const p=prop(row,k);if(!p){if(['href','title','description','keywords'].includes(k))throw Error('Missing '+k);continue;}if(!ts.isStringLiteralLike(p.initializer))throw Error('Unexpected '+k);edits.push([p.initializer.getStart(sf)-base,p.initializer.end-base,JSON.stringify(v)]);}
for(const [a,b,v] of edits.sort((x,y)=>y[0]-x[0]))out=out.slice(0,a)+v+out.slice(b);
const result=s.slice(0,row.end)+',\n  '+out+s.slice(row.end);if(ts.createSourceFile(path,result,ts.ScriptTarget.Latest,true).parseDiagnostics.length)throw Error('Invalid catalog edit');process.stdout.write(result);
'''
try: changes['src/lib/product-tools.ts']=subprocess.check_output(['node','-e',cat],text=True)
except subprocess.CalledProcessError: sys.exit('STOP: catalog structure needs inspection; no files written')
name='src/lib/tool-examples.ts'; s=read(name); anchor='export const toolExamples: Record<string, string> = {'
if s.count(anchor)!=1 or '/pdf/compress' in s: sys.exit('STOP: examples schema changed')
changes[name]=s.replace(anchor,anchor+'\n  "/pdf/compress": "Choose a scanned PDF, select Balanced compression and compare the resulting file size before downloading.",',1)
name='tests/site-url.test.mjs'; s=read(name)
for a,b in [('all 32 tools','all 33 tools'),('routes.length, 43','routes.length, 44'),('new Set(routes).size, 43','new Set(routes).size, 44'),('xml.match(/<url>/g)?.length, 43','xml.match(/<url>/g)?.length, 44')]:
    if s.count(a)!=1: sys.exit('STOP: sitemap count assertion changed: '+a)
    s=s.replace(a,b,1)
changes[name]=s
found=0
for p in (root/'tests').glob('*.mjs'):
    name=str(p.relative_to(root));s=changes.get(name,p.read_text(encoding='utf-8'))
    marker='product catalog preserves 32 tools across six complete categories'
    if marker not in s: continue
    a=s.index(marker);b=s.find('\n});',a)
    if b<0: sys.exit('STOP: catalog test end not found')
    block=s[a:b].replace('32 tools','33 tools')
    block=re.sub(r'(productTools\.length\s*,\s*)32\b',r'\g<1>33',block)
    block=re.sub(r'(\.size\s*,\s*)32\b',r'\g<1>33',block)
    block=re.sub(r"(['\"]PDF tools['\"]\s*[:,]\s*)9\b",r'\g<1>10',block)
    if re.search(r'\b32\b',block): sys.exit('STOP: unrecognized catalog count: '+block)
    changes[name]=s[:a]+block+s[b:];found+=1
if found!=1: sys.exit('STOP: expected one inventory test')
add('src/lib/pdf/compress.ts',r'''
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
''')
add('src/components/PdfCompressWorkbench.tsx',r'''
import {useEffect,useRef,useState} from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame,{LocalProcessingNote} from './ToolPageFrame';
import {compressPdf,type CompressionMode,type CompressionResult} from '../lib/pdf/compress';
import {PDF_LIMIT} from '../lib/pdf/render-convert';
const title='Compress PDF',description='Reduce PDF file size locally with structural optimization or optional image-based compression.';
const modes:{id:CompressionMode;label:string;detail:string}[]=[{id:'light',label:'Light — preserve text',detail:'Optimize PDF structure without rasterizing pages. Savings may be small.'},{id:'balanced',label:'Balanced — 144 DPI',detail:'Convert pages to JPEG images at 75% quality. Text and interactive features are lost.'},{id:'strong',label:'Strong — 72 DPI',detail:'Convert pages to lower-resolution JPEG images at 50% quality. Fine text may become difficult to read.'}];
function size(bytes:number){return bytes>=1024*1024?`${(bytes/(1024*1024)).toFixed(2)} MB`:`${(bytes/1024).toFixed(1)} KB`;}
export default function PdfCompressWorkbench(){
 const [file,setFile]=useState<File|null>(null),[mode,setMode]=useState<CompressionMode>('light'),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[result,setResult]=useState<CompressionResult|null>(null),[url,setUrl]=useState('');
 const operation=useRef<AbortController|null>(null),link=useRef(''),picker=useRef<HTMLInputElement>(null);
 function reset(){if(link.current)URL.revokeObjectURL(link.current);link.current='';setUrl('');setResult(null);setMessage('');setError('');}
 useEffect(()=>()=>{operation.current?.abort();if(link.current)URL.revokeObjectURL(link.current);},[]);
 async function run(){if(!file||operation.current||(mode!=='light'&&!consent))return;reset();const controller=new AbortController();operation.current=controller;setBusy(true);
  try{const r=await compressPdf(file,mode,consent,controller.signal,setMessage);if(controller.signal.aborted)return;setResult(r);if(r.blob){link.current=URL.createObjectURL(r.blob);setUrl(link.current);setMessage('Smaller PDF ready. Review the output before sharing.');}else setMessage('No smaller result. Your original PDF is unchanged.');}
  catch(e){if(!controller.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Compression failed.');}}
  finally{if(operation.current===controller){operation.current=null;setBusy(false);if(controller.signal.aborted)setMessage('Cancelled.');}}
 }
 const filename=(file?.name.replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90)||'document')+'-compressed.pdf';
 return <SiteLayout prototype footerNote="PDF compression takes place in your browser; the tool does not upload your PDF.">
 <Head><title>{title} | PrivaTools</title><meta name="description" content={description}/></Head>
 <ToolPageFrame title={title} category="PDF tools" icon="▤" description={description} instructions={['Choose one unencrypted PDF.','Select compression mode and review its trade-offs.','Compare file sizes and download only if the result is smaller.']} relatedHref="/pdf/to-jpg" relatedTitle="PDF to JPG" faqs={[{question:'Will my PDF remain searchable?',answer:'Light does not rasterize pages. Balanced and Strong create image-only PDFs without searchable text, interactive fields or links.'},{question:'Can every PDF become smaller?',answer:'No. Already optimized PDFs may not shrink. This tool offers a download only when the output is smaller.'},{question:'Are my files uploaded?',answer:'The compressor runs locally and loads its processing resources from this website. It does not send your PDF to a conversion server.'}]}>
 <LocalProcessingNote>Compression happens locally in this browser.</LocalProcessingNote>
 <section className="tool-interface pdf-workbench space-y-5" aria-label="PDF compression controls" aria-busy={busy}>
 <label htmlFor="compress-pdf" className="block font-semibold">Choose PDF</label><input ref={picker} id="compress-pdf" type="file" accept=".pdf,application/pdf" disabled={busy} className="block w-full rounded-lg border p-3" onChange={e=>{reset();setConsent(false);const f=e.currentTarget.files?.[0]??null;if(f&&(!f.size||f.size>PDF_LIMIT)){setFile(null);setError('Choose a nonempty PDF up to 25 MB.');e.currentTarget.value='';}else setFile(f);}}/>
 {file&&<p className="break-all text-sm">{file.name} — {size(file.size)}</p>}
 <fieldset disabled={busy} className="space-y-3"><legend className="font-semibold">Compression level</legend>{modes.map(m=><label key={m.id} className="block rounded-lg border p-3"><input type="radio" name="compression-mode" value={m.id} checked={mode===m.id} onChange={()=>{reset();setMode(m.id);setConsent(false);}}/> <span className="font-semibold">{m.label}</span><span className="block text-sm">{m.detail}</span></label>)}</fieldset>
 <p className="text-sm">25 MB input. Light: up to 250 pages. Balanced and Strong: up to 25 pages, subject to pixel limits. Rewriting any PDF may invalidate digital signatures; do not use this tool for signed originals or documents requiring exact archival fidelity.</p>
 {mode!=='light'&&<label className="block rounded-lg border p-3"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>{reset();setConsent(e.target.checked);}}/> I understand that this creates an image-only PDF and may lose text, accessibility, links, forms, attachments, bookmarks, annotations or other document features.</label>}
 <div className="flex flex-wrap gap-3"><button type="button" className="button-primary disabled:opacity-50" disabled={!file||busy||(mode!=='light'&&!consent)} onClick={()=>void run()}>Compress PDF</button>{busy?<button type="button" className="category-tab" onClick={()=>operation.current?.abort()}>Cancel</button>:<button type="button" className="category-tab" onClick={()=>{reset();setFile(null);setConsent(false);if(picker.current)picker.current.value='';}}>Clear</button>}</div>
 <p role="status" aria-live="polite">{message}</p>{error&&<p role="alert" className="workbench-error">{error}</p>}
 {result&&<section aria-label="Compression result" className="space-y-3 rounded-lg border p-4"><h2 className="font-semibold">Compression result</h2><dl className="grid grid-cols-2 gap-2"><dt>Original size</dt><dd>{size(result.originalSize)}</dd><dt>Result size</dt><dd>{size(result.resultSize)}</dd><dt>Reduction</dt><dd>{((1-result.resultSize/result.originalSize)*100).toFixed(1)}%</dd><dt>Pages</dt><dd>{result.pages}</dd></dl>{url?<a className="button-primary" href={url} download={filename}>Download compressed PDF</a>:<p>No smaller file produced. Keep your original.</p>}</section>}
 </section></ToolPageFrame></SiteLayout>;
}
''')
add('src/pages/pdf/compress.tsx',"import PdfCompressWorkbench from '../../components/PdfCompressWorkbench';\nexport default function Page(){return <PdfCompressWorkbench/>;}\n")
add('tests/e2e/product-02b.spec.ts',r'''
import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts,PDFName,PDFString} from 'pdf-lib';
import {readFile} from 'node:fs/promises';
async function fixture(){const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);for(let i=0;i<8;i++){const p=doc.addPage([200,100]);p.drawText(`Sample ${i+1}`,{x:10,y:40,font,size:12});for(let j=0;j<20;j++){const dict=doc.context.obj({Label:PDFString.of('Repeated structural test data'),Value:j});const ref=doc.context.register(dict);p.node.set(PDFName.of(`Test${j}`),ref);}}return Buffer.from(await doc.save({useObjectStreams:false}));}
test('light optimizes structure, retains page count, never uploads PDF',async({page})=>{const bytes=await fixture();await page.goto('/pdf/compress');const requests:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&(r.method()==='POST'||new URL(r.url()).origin!==new URL(page.url()).origin))requests.push(r.url());});await page.locator('#compress-pdf').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:bytes});await page.getByRole('button',{name:'Compress PDF',exact:true}).click();const link=page.getByRole('link',{name:'Download compressed PDF'});await expect(link).toBeVisible({timeout:25_000});const pending=page.waitForEvent('download');await link.click();const output=await readFile((await (await pending).path())!);expect(output.length).toBeLessThan(bytes.length);const doc=await PDFDocument.load(output);expect(doc.getPageCount()).toBe(8);expect(doc.getPage(0).node.Contents()).toBeTruthy();expect(requests).toEqual([]);});
for(const preset of ['Balanced','Strong'])test(`${preset} requires consent and preserves visible page size`,async({page})=>{await page.goto('/pdf/compress');const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=900;const ctx=c.getContext('2d')!;const d=ctx.createImageData(900,900);let x=12345;for(let i=0;i<d.data.length;i+=4){x=(Math.imul(x,1664525)+1013904223)>>>0;d.data[i]=x>>>24;d.data[i+1]=x>>>16;d.data[i+2]=x>>>8;d.data[i+3]=255;}ctx.putImageData(d,0,0);return c.toDataURL('image/png');});const doc=await PDFDocument.create();const image=await doc.embedPng(data);doc.addPage([200,100]).drawImage(image,{x:0,y:0,width:200,height:100});const bytes=Buffer.from(await doc.save());await page.locator('#compress-pdf').setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:bytes});await page.getByRole('radio',{name:new RegExp(preset)}).check();const button=page.getByRole('button',{name:'Compress PDF',exact:true});await expect(button).toBeDisabled();await page.getByRole('checkbox',{name:/I understand/}).check();await button.click();const link=page.getByRole('link',{name:'Download compressed PDF'});await expect(link).toBeVisible({timeout:30_000});const pending=page.waitForEvent('download');await link.click();const output=await readFile((await (await pending).path())!);expect(output.length).toBeLessThan(bytes.length);const verified=await PDFDocument.load(output);expect(verified.getPageCount()).toBe(1);expect(verified.getPage(0).getSize()).toEqual({width:200,height:100});});
test('malformed PDF rejected without download',async({page})=>{await page.goto('/pdf/compress');await page.locator('#compress-pdf').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a PDF')});await page.getByRole('button',{name:'Compress PDF',exact:true}).click();await expect(page.getByRole('alert')).toContainText('valid PDF');await expect(page.getByRole('link',{name:'Download compressed PDF'})).toHaveCount(0);});
test('already small PDF never offers an inflated output',async({page})=>{const doc=await PDFDocument.create();doc.addPage([100,100]);const bytes=Buffer.from(await doc.save());await page.goto('/pdf/compress');await page.locator('#compress-pdf').setInputFiles({name:'small.pdf',mimeType:'application/pdf',buffer:bytes});await page.getByRole('button',{name:'Compress PDF',exact:true}).click();await expect(page.getByRole('region',{name:'Compression result'})).toBeVisible({timeout:25_000});const link=page.getByRole('link',{name:'Download compressed PDF'});if(await link.count()){const pending=page.waitForEvent('download');await link.click();expect((await readFile((await (await pending).path())!)).length).toBeLessThan(bytes.length);}else await expect(page.getByRole('status')).toContainText('No smaller result');});
''')
add('docs/product/PRODUCT-02B.md',r'''
# PRODUCT-02B — Compress PDF
Candidate: /pdf/compress; 33 tools, 10 PDF tools, 44 sitemap URLs. Requires validated PRODUCT-02A. No dependencies, CSP changes, upload service or billing. Light rewrites with object streams; it does not re-encode existing images and cannot guarantee fidelity for every complex PDF. Balanced (144 DPI, JPEG quality .75) and Strong (72 DPI, quality .5) rasterize visible pages, with consent; searchable text, interactive features and document structure are lost. All modes can invalidate signatures. Raster mode is not a redaction or sanitization tool. Original file never overwritten; only smaller output offered. No exact target-size promise. Input 25 MB; 250 pages Light; 25 pages raster; 12M pixels/page and 60M pixels/run. Cancellation cooperative; parsing/saving may not stop immediately. Unusual codecs/forms may render incorrectly; verify visual output and page geometry on real documents. Browser tests include structure, consent, reduction, page dimensions, malformed and no-gain cases, but are not a full fidelity audit. Before deploy test both raster modes, text extraction on Light output, rotated/cropped pages, encrypted PDF rejection, mobile memory and no data upload. No source repo execution by installer author.
''')
# Parse all generated TS/TSX before writing anything.
for name,content in changes.items():
    if name.endswith(('.ts','.tsx')):
        p=subprocess.run(['node','-e',"const ts=require('typescript'),fs=require('fs');const f=ts.createSourceFile(process.argv[1],fs.readFileSync(0,'utf8'),ts.ScriptTarget.Latest,true);if(f.parseDiagnostics.length){console.error(f.parseDiagnostics.map(x=>x.messageText));process.exit(1)}",name],input=content,text=True)
        if p.returncode: sys.exit('STOP: generated source syntax check failed: '+name)
print('Planned changes:');print('\n'.join('  '+n for n in sorted(changes)))
if '--apply' not in sys.argv: print('DRY RUN ONLY; pass --apply to write changes');sys.exit(0)
for name,content in changes.items():
    path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(content,encoding='utf-8')
print('PASS: installed candidate source. Run validation; no commit or deployment performed.')
