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
