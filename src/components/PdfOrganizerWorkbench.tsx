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
