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
