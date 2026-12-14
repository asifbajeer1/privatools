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
