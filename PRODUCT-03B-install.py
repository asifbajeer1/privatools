#!/usr/bin/env python3
"""Guarded PRODUCT-03B installer. No dependency changes, commits or deploys."""
from pathlib import Path
import subprocess, json, re, sys

def run(*args): return subprocess.check_output(args,text=True).strip()
root=Path(run('git','rev-parse','--show-toplevel'))
if root.name!='privatools' or Path.cwd()!=root: sys.exit('STOP: run from the privatools root')
if run('git','status','--porcelain','--untracked-files=no'): sys.exit('STOP: commit tracked changes first')
if run('git','branch','--show-current')!='product/03b-pdf-watermark': sys.exit('STOP: switch to product/03b-pdf-watermark')
for f in ['src/lib/pdf/render-convert.ts','src/pages/pdf/to-jpg.tsx','src/pages/pdf/to-png.tsx','src/pages/pdf/to-text.tsx','src/components/PdfConversionWorkbench.tsx','src/pages/pdf/compress.tsx','src/pages/pdf/organize.tsx','src/lib/pdf/organize.ts']:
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
if(!arr||arr.elements.length!==34)throw Error('Expected 34 catalog tools after PRODUCT-03A');
const prop=(o,k)=>o.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf).replace(/^['"]|['"]$/g,'')===k);
const row=arr.elements.find(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/organize');
if(!row)throw Error('Missing organizer catalog row');
if(arr.elements.some(o=>ts.isObjectLiteralExpression(o)&&prop(o,'href')?.initializer.text==='/pdf/watermark'))throw Error('Watermark already exists');
const values={href:'/pdf/watermark',title:'Watermark PDF',description:'Add customizable text watermarks to selected PDF pages locally.',keywords:'watermark pdf add text stamp confidential draft opacity',aliases:'',action:'Add watermark'};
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
if s.count(anchor)!=1 or '/pdf/watermark' in s: sys.exit('STOP: examples schema changed')
changes[name]=s.replace(anchor,anchor+'\n  "/pdf/watermark": "Add a translucent CONFIDENTIAL watermark to pages 1–3 of a report.",',1)
name='tests/site-url.test.mjs'; s=read(name)
for a,b in [('all 34 tools','all 35 tools'),('routes.length, 45','routes.length, 46'),('new Set(routes).size, 45','new Set(routes).size, 46'),('xml.match(/<url>/g)?.length, 45','xml.match(/<url>/g)?.length, 46')]:
    if s.count(a)!=1: sys.exit('STOP: sitemap count assertion changed: '+a)
    s=s.replace(a,b,1)
changes[name]=s
found=0
for p in (root/'tests').glob('*.mjs'):
    name=str(p.relative_to(root));s=changes.get(name,p.read_text(encoding='utf-8'))
    marker='product catalog preserves 34 tools across six complete categories'
    if marker not in s: continue
    a=s.index(marker);b=s.find('\n});',a)
    if b<0: sys.exit('STOP: catalog test end not found')
    block=s[a:b].replace('34 tools','35 tools')
    block=re.sub(r'(productTools\.length\s*,\s*)34\b',r'\g<1>35',block)
    block=re.sub(r'(\.size\s*,\s*)34\b',r'\g<1>35',block)
    block=re.sub(r"(['\"]PDF tools['\"]\s*[:,]\s*)11\b",r'\g<1>12',block)
    if re.search(r'\b34\b',block): sys.exit('STOP: unrecognized catalog count: '+block)
    changes[name]=s[:a]+block+s[b:];found+=1
if found!=1: sys.exit('STOP: expected one inventory test')
add('src/lib/pdf/watermark.ts',r'''
import {PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage} from 'pdf-lib';
import {PDF_LIMIT, MAX_DOCUMENT_PAGES, selectedPages} from './render-convert';
export type WatermarkPosition='center'|'top'|'bottom';
export type WatermarkOptions={text:string;range:string;size:number;opacity:number;angle:number;color:string;position:WatermarkPosition};
function check(signal:AbortSignal){if(signal.aborted)throw new DOMException('Cancelled','AbortError');}
function geometry(page:PDFPage,font:PDFFont,text:string,options:WatermarkOptions){
 const crop=page.getCropBox(),media=page.getMediaBox();
 const left=Math.max(crop.x,media.x),bottom=Math.max(crop.y,media.y),w=Math.min(crop.x+crop.width,media.x+media.width)-left,h=Math.min(crop.y+crop.height,media.y+media.height)-bottom;
 const rotation=((page.getRotation().angle%360)+360)%360;
 if(![left,bottom,w,h].every(Number.isFinite)||w<=0||h<=0||![0,90,180,270].includes(rotation))throw Error('Unsupported page geometry.');
 const vw=rotation===90||rotation===270?h:w,vh=rotation===90||rotation===270?w:h;
 const a=options.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),margin=Math.min(18,vw*0.05,vh*0.05);
 const tw=font.widthOfTextAtSize(text,1),th=font.heightAtSize(1),asc=font.heightAtSize(1,{descender:false}),des=th-asc;
 const bw=Math.abs(c)*tw+Math.abs(s)*th,bh=Math.abs(s)*tw+Math.abs(c)*th;
 const size=Math.min(options.size,(vw-2*margin)/bw,(vh-2*margin)/bh);
 if(!Number.isFinite(size)||size<4)throw Error('Watermark cannot fit on a selected page. Use shorter text.');
 const cx=vw/2,cy=options.position==='top'?vh-margin-bh*size/2:options.position==='bottom'?margin+bh*size/2:vh/2;
 const bx=cx-c*tw*size/2+s*(asc-des)*size/2,by=cy-s*tw*size/2-c*(asc-des)*size/2;
 let x=bx,y=by;
 if(rotation===90){x=w-by;y=bx;}else if(rotation===180){x=w-bx;y=h-by;}else if(rotation===270){x=by;y=h-bx;}
 return {x:x+left,y:y+bottom,size,rotate:degrees(options.angle+rotation)};
}
export async function watermarkPdf(file:File,options:WatermarkOptions,signal:AbortSignal,progress:(done:number,total:number)=>void):Promise<{blob:Blob;count:number}>{
 const text=options.text.trim();
 if(!text||text.length>100||/[\x00-\x1f\x7f-\x9f]/.test(text))throw Error('Enter one line of watermark text, 1–100 characters.');
 if(!Number.isFinite(options.size)||options.size<12||options.size>120||!Number.isFinite(options.opacity)||options.opacity<0.05||options.opacity>1||!Number.isFinite(options.angle)||options.angle< -90||options.angle>90||!/^#[0-9a-f]{6}$/i.test(options.color)||!['top','center','bottom'].includes(options.position))throw Error('Invalid watermark settings.');
 if(!file.size||file.size>PDF_LIMIT)throw Error('Choose a nonempty PDF up to 25 MB.');
 check(signal);const data=new Uint8Array(await file.arrayBuffer());check(signal);
 if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw Error('Choose a valid PDF file.');
 let doc:PDFDocument;
 try{doc=await PDFDocument.load(data,{updateMetadata:false,throwOnInvalidObject:true});}catch{throw Error('Cannot open this PDF. Encrypted or damaged PDFs are not supported.');}
 check(signal);const count=doc.getPageCount(),selection=selectedPages(options.range,count,MAX_DOCUMENT_PAGES);
 const font=await doc.embedFont(StandardFonts.HelveticaBold);
 try{font.encodeText(text);}catch{throw Error('This version supports standard Latin text only. Unsupported characters must be removed.');}
 const color=rgb(parseInt(options.color.slice(1,3),16)/255,parseInt(options.color.slice(3,5),16)/255,parseInt(options.color.slice(5,7),16)/255);
 const pages=doc.getPages();const original=pages.map(p=>({media:p.getMediaBox(),crop:p.getCropBox(),rotation:p.getRotation().angle}));
 for(const [i,n] of selection.entries()){
  check(signal);const page=pages[n-1];page.drawText(text,{...geometry(page,font,text,options),font,color,opacity:options.opacity});progress(i+1,selection.length);
  if(i%8===0)await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 check(signal);const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});check(signal);
 if(bytes.length>50*1024*1024)throw Error('Output exceeds the 50 MB safety limit.');
 const verified=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});check(signal);
 if(verified.getPageCount()!==count||verified.getPages().some((p,i)=>JSON.stringify({media:p.getMediaBox(),crop:p.getCropBox(),rotation:p.getRotation().angle})!==JSON.stringify(original[i])))throw Error('Output verification failed.');
 return {blob:new Blob([new Uint8Array(bytes)],{type:'application/pdf'}),count:selection.length};
}
''')
add('src/components/PdfWatermarkWorkbench.tsx',r'''
import {useEffect,useRef,useState} from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame,{LocalProcessingNote} from './ToolPageFrame';
import {watermarkPdf,type WatermarkOptions,type WatermarkPosition} from '../lib/pdf/watermark';
const title='Watermark PDF',description='Add customizable text watermarks to selected PDF pages locally.';
const defaults:WatermarkOptions={text:'CONFIDENTIAL',range:'',size:48,opacity:0.25,angle:45,color:'#808080',position:'center'};
export default function PdfWatermarkWorkbench(){
 const [file,setFile]=useState<File|null>(null),[options,setOptions]=useState(defaults),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[download,setDownload]=useState('');
 const result=useRef(''),operation=useRef<AbortController|null>(null),picker=useRef<HTMLInputElement>(null);
 function invalidate(){if(result.current)URL.revokeObjectURL(result.current);result.current='';setDownload('');setMessage('');setError('');}
 function change<K extends keyof WatermarkOptions>(key:K,value:WatermarkOptions[K]){invalidate();setOptions(old=>({...old,[key]:value}));}
 function clear(){invalidate();setFile(null);setOptions(defaults);setConsent(false);if(picker.current)picker.current.value='';}
 useEffect(()=>()=>{operation.current?.abort();if(result.current)URL.revokeObjectURL(result.current);},[]);
 async function save(){if(!file||!consent||operation.current)return;invalidate();const c=new AbortController();operation.current=c;setBusy(true);setMessage('Opening PDF…');
  try{const out=await watermarkPdf(file,options,c.signal,(done,total)=>setMessage(`Applying watermark: ${done}/${total}`));if(c.signal.aborted)return;result.current=URL.createObjectURL(out.blob);setDownload(result.current);setMessage(`Watermarked ${out.count} page(s). Review your new PDF before sharing.`);}
  catch(e){if(!c.signal.aborted){setMessage('');setError(e instanceof Error?e.message:'Unable to watermark PDF.');}}
  finally{if(operation.current===c){operation.current=null;setBusy(false);if(c.signal.aborted)setMessage('Cancelled.');}}
 }
 const name=(file?.name.replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90)||'document')+'-watermarked.pdf';
 return <SiteLayout prototype footerNote="PDF watermarking happens locally in your browser.">
 <Head><title>{title} | PrivaTools</title><meta name="description" content={description}/></Head>
 <ToolPageFrame title={title} category="PDF tools" icon="▤" description={description} instructions={['Choose an unencrypted PDF.','Customize the text, placement and selected pages.','Apply and download your watermarked PDF.']} relatedHref="/pdf/organize" relatedTitle="Organize PDF" faqs={[{question:'Does this flatten my PDF?',answer:'No. Text is drawn over existing pages; ordinary existing text remains searchable. Complex documents should be checked after export.'},{question:'Does a watermark protect a document?',answer:'No. Watermarks are visual labels, not encryption, redaction or protection against editing.'},{question:'Can I use any language?',answer:'This version uses a standard PDF font and supports Latin text. Other scripts and image watermarks are not supported yet.'},{question:'Are my files uploaded?',answer:'No. Documents are processed in this browser.'}]}>
 <LocalProcessingNote>PDF watermarking happens locally in this browser.</LocalProcessingNote>
 <section className="tool-interface pdf-workbench space-y-5" aria-label="PDF watermark controls" aria-busy={busy}>
 <label htmlFor="watermark-pdf" className="block font-semibold">Choose PDF</label><input id="watermark-pdf" ref={picker} type="file" accept=".pdf,application/pdf" disabled={busy} className="block w-full rounded-lg border p-3" onChange={e=>{invalidate();setConsent(false);setFile(e.currentTarget.files?.[0]??null);}}/>
 <p className="text-sm">Up to 25 MB and 250 pages. Original file stays unchanged.</p>
 {file&&<p className="break-all text-sm">{file.name}</p>}
 <fieldset disabled={busy} className="space-y-4"><legend className="font-semibold">Watermark settings</legend>
 <div className="flex flex-wrap gap-2">{['CONFIDENTIAL','DRAFT','SAMPLE','COPY'].map(t=><button key={t} type="button" className="category-tab" onClick={()=>change('text',t)}>{t}</button>)}</div>
 <label className="block">Watermark text<input className="block w-full rounded-lg border p-2" value={options.text} maxLength={100} onChange={e=>change('text',e.target.value)}/></label>
 <label className="block">Pages (leave blank for all)<input className="block w-full rounded-lg border p-2" placeholder="1, 3-5" maxLength={2000} value={options.range} onChange={e=>change('range',e.target.value)}/></label>
 <div className="grid gap-3 sm:grid-cols-2"><label className="block">Position<select className="block w-full rounded-lg border p-2" value={options.position} onChange={e=>change('position',e.target.value as WatermarkPosition)}><option value="center">Center</option><option value="top">Top center</option><option value="bottom">Bottom center</option></select></label>
 <label className="block">Color<input type="color" className="block h-10 w-full rounded-lg border" value={options.color} onChange={e=>change('color',e.target.value)}/></label></div>
 <label className="block">Font size: {options.size} pt (auto-fit if needed)<input type="range" className="block w-full" min={12} max={120} step={2} value={options.size} onChange={e=>change('size',Number(e.target.value))}/></label>
 <label className="block">Opacity: {Math.round(options.opacity*100)}%<input type="range" className="block w-full" min={5} max={100} value={Math.round(options.opacity*100)} onChange={e=>change('opacity',Number(e.target.value)/100)}/></label>
 <label className="block">Rotation: {options.angle}°<input type="range" className="block w-full" min={-90} max={90} step={5} value={options.angle} onChange={e=>change('angle',Number(e.target.value))}/></label>
 <label className="block rounded-lg border p-3"><input type="checkbox" checked={consent} onChange={e=>{invalidate();setConsent(e.target.checked);}}/> I understand that rewriting a PDF may invalidate signatures or alter complex document features. Watermarks are not document security.</label>
 </fieldset>
 <p role="status" aria-live="polite">{message}</p>{error&&<p role="alert" className="workbench-error">{error}</p>}
 <div className="flex flex-wrap gap-2"><button type="button" className="button-primary disabled:opacity-50" disabled={!file||!options.text.trim()||!consent||busy} onClick={()=>void save()}>Apply watermark</button>{busy?<button type="button" className="category-tab" onClick={()=>operation.current?.abort()}>Cancel</button>:<button type="button" className="category-tab" onClick={clear}>Clear</button>}</div>
 {download&&<a className="button-primary" href={download} download={name}>Download watermarked PDF</a>}
 </section></ToolPageFrame></SiteLayout>;
}
''')
add('src/pages/pdf/watermark.tsx',"import PdfWatermarkWorkbench from '../../components/PdfWatermarkWorkbench';\nexport default function Page(){return <PdfWatermarkWorkbench/>;}\n")
add('tests/e2e/product-03b.spec.ts',r'''
import {test,expect} from '@playwright/test';
import {PDFDocument,PDFArray,degrees,StandardFonts} from 'pdf-lib';
import {readFile} from 'node:fs/promises';
async function fixture(){const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);for(let i=0;i<3;i++){const p=doc.addPage([300,400]);p.drawText(`Original page ${i+1}`,{font,x:30,y:70,size:12});if(i===1){p.setRotation(degrees(90));p.setCropBox(20,30,260,340);}}return Buffer.from(await doc.save());}
function streams(doc:PDFDocument){return doc.getPages().map(p=>{const contents=p.node.Contents();return contents instanceof PDFArray?contents.size():contents?1:0;});}
test('selected rotated page receives watermark; original page count and crop retained',async({page})=>{const source=await fixture();const before=await PDFDocument.load(source);await page.goto('/pdf/watermark');const posts:string[]=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});await page.locator('#watermark-pdf').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:source});await page.getByLabel('Watermark text').fill('REVIEW COPY');await page.getByLabel('Pages (leave blank for all)').fill('2');const apply=page.getByRole('button',{name:'Apply watermark'});await expect(apply).toBeDisabled();await page.getByRole('checkbox',{name:/I understand/}).check();await apply.click();const link=page.getByRole('link',{name:'Download watermarked PDF'});await expect(link).toBeVisible({timeout:30000});await expect(page.getByRole('status')).toContainText('Watermarked 1 page');const pending=page.waitForEvent('download');await link.click();const after=await PDFDocument.load(await readFile((await (await pending).path())!));expect(after.getPageCount()).toBe(3);expect(after.getPages().map(p=>[p.getCropBox(),p.getRotation().angle])).toEqual(before.getPages().map(p=>[p.getCropBox(),p.getRotation().angle]));const a=streams(after),b=streams(before);expect(a[0]).toBe(b[0]);expect(a[2]).toBe(b[2]);expect(a[1]).toBeGreaterThan(b[1]);expect(posts).toEqual([]);await page.getByLabel('Watermark text').fill('DRAFT');await expect(link).toHaveCount(0);});
test('invalid range and unsupported characters are rejected',async({page})=>{await page.goto('/pdf/watermark');await page.locator('#watermark-pdf').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:await fixture()});await page.getByRole('checkbox',{name:/I understand/}).check();await page.getByLabel('Pages (leave blank for all)').fill('4');await page.getByRole('button',{name:'Apply watermark'}).click();await expect(page.getByRole('alert')).toContainText('within 1–3');await page.getByLabel('Pages (leave blank for all)').fill('');await page.getByLabel('Watermark text').fill('اردو');await page.getByRole('button',{name:'Apply watermark'}).click();await expect(page.getByRole('alert')).toContainText('standard Latin text');await expect(page.getByRole('link',{name:'Download watermarked PDF'})).toHaveCount(0);});
test('invalid PDF gives safe error',async({page})=>{await page.goto('/pdf/watermark');await page.locator('#watermark-pdf').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')});await page.getByRole('checkbox',{name:/I understand/}).check();await page.getByRole('button',{name:'Apply watermark'}).click();await expect(page.getByRole('alert')).toContainText('valid PDF');});
''')
add('docs/product/PRODUCT-03B.md',r'''
# PRODUCT-03B — Watermark PDF
Candidate `/pdf/watermark`: 35 catalog tools, 12 PDF tools, 46 sitemap URLs. Requires committed PRODUCT-03A. Local PDF-lib overlay, no new dependencies, no CSP changes, no upload endpoint. Text presets and custom Latin text (1–100 characters), color, opacity, rotation, auto-fit font size, center/top/bottom placement and page ranges. Up to 25 MB input, 250 pages, 50 MB output. Page geometry uses visible CropBox/MediaBox intersection and accounts for existing quarter-turn rotations. Existing pages are edited rather than rasterized; count, media and crop geometry, and rotation checked after serialization. Signatures may become invalid; complex features may change. Watermark is editable and not security/redaction. No logo/image watermark, tiled watermark, actual PDF preview, or custom Unicode font in this release. Cooperative cancellation while iterating, not during a synchronous PDF parse/save. Browser tests cover selected page changes, geometry retention, invalid inputs and stale output invalidation. They do not constitute a visual output test or prove exact text positioning. Before release visually inspect rotated/cropped pages and extract original text from the saved PDF; confirm no external processing requests. Installer checked against simulated repository, not actual source.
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
