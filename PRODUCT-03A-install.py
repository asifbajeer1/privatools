#!/usr/bin/env python3
"""Guarded PRODUCT-03A installer. No dependency changes, commits or deploys."""
from pathlib import Path
import subprocess, json, re, sys

def run(*args): return subprocess.check_output(args,text=True).strip()
root=Path(run('git','rev-parse','--show-toplevel'))
if root.name!='privatools' or Path.cwd()!=root: sys.exit('STOP: run from the privatools root')
if run('git','status','--porcelain','--untracked-files=no'): sys.exit('STOP: commit tracked changes first')
if run('git','branch','--show-current')!='product/03a-pdf-organizer': sys.exit('STOP: switch to product/03a-pdf-organizer')
for f in ['src/lib/pdf/render-convert.ts','src/pages/pdf/to-jpg.tsx','src/pages/pdf/to-png.tsx','src/pages/pdf/to-text.tsx','src/components/PdfConversionWorkbench.tsx','src/pages/pdf/compress.tsx']:
    if not (root/f).is_file(): sys.exit('STOP: Prerequisite missing '+f)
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
if(!arr||arr.elements.length!==33)throw Error('Expected 33 catalog tools after PRODUCT-02B');
const prop=(o,k)=>o.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf).replace(/^['"]|['"]$/g,'')===k);
const row=arr.elements.find(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/compress');
if(!row)throw Error('Missing compressor catalog row');
if(arr.elements.some(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/organize'))throw Error('Organizer already exists');
const values={href:'/pdf/organize',title:'Organize PDF',description:'Preview, reorder, rotate and remove PDF pages locally.',keywords:'organize pdf rearrange reorder rotate remove pages pdf',aliases:'',action:'Organize PDF'};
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
if s.count(anchor)!=1 or '/pdf/organize' in s: sys.exit('STOP: examples schema changed')
changes[name]=s.replace(anchor,anchor+'\n  "/pdf/organize": "Preview a PDF, move its last page to the front and export a new document.",',1)
name='tests/site-url.test.mjs'; s=read(name)
for a,b in [('all 33 tools','all 34 tools'),('routes.length, 44','routes.length, 45'),('new Set(routes).size, 44','new Set(routes).size, 45'),('xml.match(/<url>/g)?.length, 44','xml.match(/<url>/g)?.length, 45')]:
    if s.count(a)!=1: sys.exit('STOP: sitemap count assertion changed: '+a)
    s=s.replace(a,b,1)
changes[name]=s
found=0
for p in (root/'tests').glob('*.mjs'):
    name=str(p.relative_to(root));s=changes.get(name,p.read_text(encoding='utf-8'))
    marker='product catalog preserves 33 tools across six complete categories'
    if marker not in s: continue
    a=s.index(marker);b=s.find('\n});',a)
    if b<0: sys.exit('STOP: catalog test end not found')
    block=s[a:b].replace('33 tools','34 tools')
    block=re.sub(r'(productTools\.length\s*,\s*)33\b',r'\g<1>34',block)
    block=re.sub(r'(\.size\s*,\s*)33\b',r'\g<1>34',block)
    block=re.sub(r"(['\"]PDF tools['\"]\s*[:,]\s*)10\b",r'\g<1>11',block)
    if re.search(r'\b33\b',block): sys.exit('STOP: unrecognized catalog count: '+block)
    changes[name]=s[:a]+block+s[b:];found+=1
if found!=1: sys.exit('STOP: expected one inventory test')
add('src/lib/pdf/organize.ts',r'''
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
''')
add('src/components/PdfOrganizerWorkbench.tsx',r'''
import {useEffect,useRef,useState} from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame,{LocalProcessingNote} from './ToolPageFrame';
import {previewPages,organizePdf,normalizeRotation,type PageEdit} from '../lib/pdf/organize';
const title='Organize PDF',description='Preview, reorder, rotate and remove PDF pages locally.';
type Item=PageEdit&{url:string};
export default function PdfOrganizerWorkbench(){
 const [file,setFile]=useState<File|null>(null),[items,setItems]=useState<Item[]>([]),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[download,setDownload]=useState('');
 const source=useRef<Item[]>([]),links=useRef<string[]>([]),result=useRef(''),operation=useRef<AbortController|null>(null),picker=useRef<HTMLInputElement>(null);
 function invalidate(){if(result.current)URL.revokeObjectURL(result.current);result.current='';setDownload('');setMessage('');setError('');}
 function clear(){invalidate();for(const u of links.current)URL.revokeObjectURL(u);links.current=[];source.current=[];setItems([]);setFile(null);setConsent(false);if(picker.current)picker.current.value='';}
 useEffect(()=>()=>{operation.current?.abort();for(const u of links.current)URL.revokeObjectURL(u);if(result.current)URL.revokeObjectURL(result.current);},[]);
 async function open(f:File){if(operation.current)return;clear();const c=new AbortController();operation.current=c;setBusy(true);setMessage('Opening PDF…');
  try{const previews=await previewPages(f,c.signal,(done,total)=>setMessage(`Preparing previews: ${done}/${total}`));if(c.signal.aborted)return;const rows=previews.map(p=>{const url=p.blob?URL.createObjectURL(p.blob):'';if(url)links.current.push(url);return {index:p.index,rotation:0,url};});source.current=rows;setItems(rows);setFile(f);setMessage(`${rows.length} pages loaded.`);}
  catch(e){if(!c.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Unable to open PDF.');}}
  finally{if(operation.current===c){operation.current=null;setBusy(false);if(c.signal.aborted)setMessage('Cancelled.');}}
 }
 function change(rows:Item[]){invalidate();setItems(rows);}
 function move(i:number,delta:number){const j=i+delta;if(j<0||j>=items.length)return;const next=[...items];[next[i],next[j]]=[next[j],next[i]];change(next);}
 async function save(){if(!file||!items.length||!consent||operation.current)return;invalidate();const c=new AbortController();operation.current=c;setBusy(true);setMessage('Creating organized PDF…');
  try{const blob=await organizePdf(file,items,c.signal);if(c.signal.aborted)return;result.current=URL.createObjectURL(blob);setDownload(result.current);setMessage(`${items.length} pages ready. Review the new PDF before sharing.`);}
  catch(e){if(!c.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Unable to save PDF.');}}
  finally{if(operation.current===c){operation.current=null;setBusy(false);if(c.signal.aborted)setMessage('Cancelled.');}}
 }
 const name=(file?.name.replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90)||'document')+'-organized.pdf';
 return <SiteLayout prototype footerNote="PDF organization happens locally in your browser.">
 <Head><title>{title} | PrivaTools</title><meta name="description" content={description}/></Head>
 <ToolPageFrame title={title} category="PDF tools" icon="▤" description={description} instructions={['Choose an unencrypted PDF.','Reorder, rotate or remove pages.','Review the changes and download a new PDF.']} relatedHref="/pdf/merge" relatedTitle="Merge PDF" faqs={[{question:'Will my text remain searchable?',answer:'Pages are copied, not rasterized. Ordinary text and graphics are retained, but complex document features may not survive.'},{question:'Can I restore removed pages?',answer:'Reset edits restores the original page order and rotation before export. Your source file is never modified.'},{question:'Are my files uploaded?',answer:'No. The organizer loads its processing resources from this website and processes documents locally.'}]}>
 <LocalProcessingNote>PDF organization happens locally in this browser.</LocalProcessingNote>
 <section className="tool-interface pdf-workbench space-y-5" aria-label="PDF organizer controls" aria-busy={busy}>
 <label htmlFor="organizer-pdf" className="block font-semibold">Choose PDF</label><input id="organizer-pdf" ref={picker} type="file" accept=".pdf,application/pdf" disabled={busy} className="block w-full rounded-lg border p-3" onChange={e=>{const f=e.currentTarget.files?.[0];if(f)void open(f);}}/>
 <p className="text-sm">Up to 25 MB and 50 pages. The original file stays unchanged.</p>
 {file&&<p className="break-all text-sm">{file.name} — {items.length} of {source.current.length} pages retained</p>}
 <p role="status" aria-live="polite">{message}</p>{error&&<p role="alert" className="workbench-error">{error}</p>}
 {items.length>0&&<><div className="flex flex-wrap gap-2"><button type="button" className="category-tab" disabled={busy} onClick={()=>change([...items].reverse())}>Reverse order</button><button type="button" className="category-tab" disabled={busy} onClick={()=>change([...source.current])}>Reset edits</button><button type="button" className="category-tab" disabled={busy} onClick={()=>change(items.map(p=>({...p,rotation:normalizeRotation(p.rotation+90)})))}>Rotate all right</button></div>
 <ol aria-label="Page order" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((p,i)=><li key={p.index} className="rounded-lg border p-3 space-y-2" data-source-page={p.index+1}>
 <p className="font-semibold">Position {i+1} · Original page {p.index+1}</p><div className="flex h-48 items-center justify-center overflow-hidden rounded bg-slate-100">
 {p.url?
 // eslint-disable-next-line @next/next/no-img-element
 <img src={p.url} alt={`Preview of original page ${p.index+1}`} className="max-h-32 max-w-[70%] object-contain" style={{transform:`rotate(${p.rotation}deg)`}}/>:<span className="text-slate-700 text-sm">Preview unavailable</span>}
 </div><p className="text-sm">Added rotation: {p.rotation}°</p><div className="grid grid-cols-2 gap-2">
 <button type="button" className="category-tab" disabled={busy||i===0} aria-label={`Move page ${p.index+1} earlier`} onClick={()=>move(i,-1)}>Earlier</button><button type="button" className="category-tab" disabled={busy||i===items.length-1} aria-label={`Move page ${p.index+1} later`} onClick={()=>move(i,1)}>Later</button>
 <button type="button" className="category-tab" disabled={busy} aria-label={`Rotate page ${p.index+1} left`} onClick={()=>change(items.map(q=>q.index===p.index?{...q,rotation:normalizeRotation(q.rotation-90)}:q))}>Rotate left</button><button type="button" className="category-tab" disabled={busy} aria-label={`Rotate page ${p.index+1} right`} onClick={()=>change(items.map(q=>q.index===p.index?{...q,rotation:normalizeRotation(q.rotation+90)}:q))}>Rotate right</button>
 <button type="button" className="category-tab col-span-2" disabled={busy||items.length===1} aria-label={`Remove page ${p.index+1}`} onClick={()=>change(items.filter(q=>q.index!==p.index))}>Remove</button></div></li>)}</ol>
 <label className="block rounded-lg border p-3"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>{invalidate();setConsent(e.target.checked);}}/> I understand that forms, bookmarks, links, signatures, accessibility tags and other document features may be lost or changed. This is not a secure redaction tool.</label>
 <button type="button" className="button-primary disabled:opacity-50" disabled={busy||!consent} onClick={()=>void save()}>Save organized PDF</button></>}
 {busy?<button type="button" className="category-tab" onClick={()=>operation.current?.abort()}>Cancel</button>:<button type="button" className="category-tab" onClick={clear}>Clear</button>}
 {download&&<a className="button-primary" href={download} download={name}>Download organized PDF</a>}
 </section></ToolPageFrame></SiteLayout>;
}
''')
add('src/pages/pdf/organize.tsx',"import PdfOrganizerWorkbench from '../../components/PdfOrganizerWorkbench';\nexport default function Page(){return <PdfOrganizerWorkbench/>;}\n")
add('tests/e2e/product-03a.spec.ts',r'''
import {test,expect} from '@playwright/test';
import {PDFDocument,degrees,StandardFonts} from 'pdf-lib';
import {readFile} from 'node:fs/promises';
async function fixture(){const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);for(const [i,width] of [100,200,300].entries()){const p=doc.addPage([width,400]);p.drawText(`Page ${i+1}`,{font,x:10,y:50,size:12});if(i===2)p.setRotation(degrees(90));}return Buffer.from(await doc.save());}
test('organizer previews, reorders, rotates and removes without uploading',async({page})=>{await page.goto('/pdf/organize');const requests:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&(r.method()==='POST'||new URL(r.url()).origin!==new URL(page.url()).origin))requests.push(r.url());});await page.locator('#organizer-pdf').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:await fixture()});await expect(page.locator('[data-source-page]')).toHaveCount(3,{timeout:30000});await expect(page.getByAltText('Preview of original page 1')).toBeVisible();await page.getByRole('button',{name:'Reverse order'}).click();await page.getByRole('button',{name:'Rotate page 3 right'}).click();await page.getByRole('button',{name:'Remove page 2'}).click();await expect(page.locator('[data-source-page]').first()).toHaveAttribute('data-source-page','3');const save=page.getByRole('button',{name:'Save organized PDF'});await expect(save).toBeDisabled();await page.getByRole('checkbox',{name:/I understand/}).check();await save.click();const link=page.getByRole('link',{name:'Download organized PDF'});await expect(link).toBeVisible({timeout:30000});const pending=page.waitForEvent('download');await link.click();const doc=await PDFDocument.load(await readFile((await (await pending).path())!));expect(doc.getPages().map(p=>[p.getWidth(),p.getRotation().angle])).toEqual([[300,180],[100,0]]);expect(doc.getPages().every(p=>!!p.node.Contents())).toBeTruthy();expect(requests).toEqual([]);await page.getByRole('button',{name:'Reset edits'}).click();await expect(page.locator('[data-source-page]')).toHaveCount(3);await expect(link).toHaveCount(0);});
test('cannot delete last page; reset restores source',async({page})=>{await page.goto('/pdf/organize');await page.locator('#organizer-pdf').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:await fixture()});await expect(page.locator('[data-source-page]')).toHaveCount(3,{timeout:30000});await page.getByRole('button',{name:'Remove page 1'}).click();await page.getByRole('button',{name:'Remove page 2'}).click();await expect(page.getByRole('button',{name:'Remove page 3'})).toBeDisabled();await page.getByRole('button',{name:'Reset edits'}).click();await expect(page.locator('[data-source-page]').first()).toHaveAttribute('data-source-page','1');await expect(page.locator('[data-source-page]')).toHaveCount(3);});
test('invalid PDF gives safe error',async({page})=>{await page.goto('/pdf/organize');await page.locator('#organizer-pdf').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')});await expect(page.getByRole('alert')).toContainText('valid PDF');await expect(page.getByRole('link',{name:'Download organized PDF'})).toHaveCount(0);});
''')
add('docs/product/PRODUCT-03A.md',r'''
# PRODUCT-03A — Organize PDF
Candidate route `/pdf/organize`: 34 tools, 11 PDF tools, 45 sitemap URLs. Requires committed PRODUCT-02A/B. Reuses same-origin PDF.js resources and PDF-lib. No new dependencies, billing, CSP or conversion endpoint. 25 MB input, 50 pages, 50 MB output cap. Sequential thumbnails with 240 px maximum edge; unavailable thumbnail shown rather than silently substituting an image. Move earlier/later, reverse, rotate per page/all, remove, reset and export. Last page cannot be removed. No drag-and-drop in this batch; keyboard-accessible buttons are provided. Copy pages into a new PDF with relative rotation; page count, media dimensions and rotation checked after serialization. Not a redaction, sanitization, archival or signature-preservation tool. Complex forms, links, annotations, bookmarks, attachments, accessibility and metadata may not be retained. Review output before use. Original remains untouched. Cancellation cooperative during PDF parsing and saving. Before release run browser tests on real application, inspect previews on narrow screens, check text extraction in exported documents and try rotated/cropped pages. The installer author has not executed the actual repo.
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
