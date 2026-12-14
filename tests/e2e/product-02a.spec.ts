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
test('PRODUCT-02A rejects malformed PDF',async({page})=>{await page.goto('/pdf/to-text');await page.locator('#conversion-pdf').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a pdf')});await page.getByRole('button',{name:'Extract text',exact:true}).click();await expect(page.locator('.workbench-error[role="alert"]')).toContainText('valid PDF');});
test('PRODUCT-02A text extraction does not mislabel blank PDF as OCR',async({page})=>{const pdf=await PDFDocument.create();pdf.addPage();await page.goto('/pdf/to-text');await page.locator('#conversion-pdf').setInputFiles({name:'blank.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});await page.getByRole('button',{name:'Extract text',exact:true}).click();await expect(page.locator('.workbench-error[role="alert"]')).toContainText('No selectable text',{timeout:25_000});});
test('PRODUCT-02A invalid page selection cannot create output',async({page})=>{await page.goto('/pdf/to-png');await page.locator('#conversion-pdf').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:await fixture()});await page.locator('#conversion-pages').fill('3');await page.getByRole('button',{name:'Convert PDF',exact:true}).click();await expect(page.locator('.workbench-error[role="alert"]')).toContainText('within 1–2',{timeout:25_000});await expect(page.getByRole('link',{name:'Download PNG',exact:true})).toHaveCount(0);});
test('PRODUCT-02A mixed PNG and WebP creates ordered PDF',async({page})=>{
  await page.goto('/pdf/jpg-to-pdf');
  const generated=[Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGP8z0BbwERj80ctGLVg1IJRC0YtoAoAAHBbAR/iw2C0AAAAAElFTkSuQmCC','base64'),Buffer.from('UklGRkgAAABXRUJQVlA4IDwAAAAwAwCdASoQACAAPm0skUWkIqGYBABABsSgC7LoB+AACEUAAP7wm0P/kFywuuRr/8gP+QH/ID/+PgIkAAA=','base64')];
  await page.locator('#mixed-image-files').setInputFiles([{name:'one.png',mimeType:'image/png',buffer:Buffer.from(generated[0])},{name:'two.webp',mimeType:'image/webp',buffer:Buffer.from(generated[1])}]);
  await page.getByRole('button',{name:'Move mixed image 2 up'}).click();await page.getByRole('button',{name:'Create mixed-image PDF'}).click();const a=page.getByRole('link',{name:'Download mixed-image PDF'});await expect(a).toBeVisible({timeout:25_000});const pending=page.waitForEvent('download');await a.click();const d=await pending;const doc=await PDFDocument.load(await readFile((await d.path())!));expect(doc.getPageCount()).toBe(2);expect(doc.getPage(0).getSize()).toEqual({width:16,height:32});expect(doc.getPage(1).getSize()).toEqual({width:32,height:16});
});
