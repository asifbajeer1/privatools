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
