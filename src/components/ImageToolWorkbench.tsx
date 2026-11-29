import React, { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react';
import NextImage from 'next/image';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';
import {
  calculateResizedDimensions,
  extensionForType,
  IMAGE_MAX_PIXELS,
  isSupportedRasterType,
  PNG_HEADER_BYTES,
  readPngDimensions,
  RASTER_TYPES,
  validateImageDimensions,
  validateImageFile,
} from '../lib/image-tools';
import type { OutputType } from '../lib/image-tools';

type ImageMode = 'compress' | 'resize' | 'convert' | 'crop';
type LoadedImage = { image: HTMLImageElement; width: number; height: number };
type Props = { mode: ImageMode };

const META: Record<ImageMode, {
  title: string; icon: string; description: string; instructions: string[]; related: string; relatedTitle: string;
}> = {
  compress: {
    title: 'Image Compressor', icon: '◌',
    description: 'Reduce JPEG, PNG or WebP image file size by choosing a browser-supported output format and quality.',
    instructions: ['Choose one JPEG, PNG or WebP image up to 20 MB.', 'Select JPEG or WebP and set an output quality.', 'Compress locally, compare file sizes and download the result.'],
    related: '/image/resize', relatedTitle: 'Image Resizer',
  },
  resize: {
    title: 'Image Resizer', icon: '↗',
    description: 'Resize a JPEG, PNG or WebP image to dimensions that fit your project. Processing stays in this browser tab.',
    instructions: ['Choose one supported image.', 'Enter the desired width and height; preserve aspect ratio is on by default.', 'Resize and download the output image.'],
    related: '/image/compress', relatedTitle: 'Image Compressor',
  },
  convert: {
    title: 'Image Format Converter', icon: '⇄',
    description: 'Convert JPEG, PNG and WebP images between formats supported by this browser.',
    instructions: ['Choose one supported raster image.', 'Select JPEG, PNG or WebP as the output format.', 'Convert and download the generated image.'],
    related: '/image/compress', relatedTitle: 'Image Compressor',
  },
  crop: {
    title: 'Image Cropper', icon: '▧',
    description: 'Crop a JPEG, PNG or WebP image by entering a pixel-based rectangle and download the result.',
    instructions: ['Choose one supported image and inspect its pixel dimensions.', 'Set the crop left, top, width and height in source-image pixels.', 'Crop and download the selected area.'],
    related: '/image/resize', relatedTitle: 'Image Resizer',
  },
};

const TYPE_LABELS: Record<OutputType, string> = {
  'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP',
};

function loadImage(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const sourceUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(sourceUrl);
      const error = validateImageDimensions(image.naturalWidth, image.naturalHeight);
      if (error) reject(new Error(error));
      else resolve({ image, width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error('This image could not be decoded. Try a valid JPEG, PNG or WebP file.'));
    };
    image.src = sourceUrl;
  });
}

function asBlob(canvas: HTMLCanvasElement, type: OutputType, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('The browser could not create this image. Try a smaller image or another format.'));
      if (blob.type !== type) return reject(new Error(`${TYPE_LABELS[type]} export is not supported by this browser. Choose a different format.`));
      resolve(blob);
    }, type, type === 'image/png' ? undefined : quality);
  });
}

export default function ImageToolWorkbench({ mode }: Props) {
  const meta = META[mode];
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [outputUrl, setOutputUrl] = useState('');
  const [outputDimensions, setOutputDimensions] = useState<{ width: number; height: number } | null>(null);
  const [outputName, setOutputName] = useState('');
  const [outputBytes, setOutputBytes] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [quality, setQuality] = useState(80);
  const [outputType, setOutputType] = useState<OutputType>('image/webp');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [keepAspect, setKeepAspect] = useState(true);
  const [left, setLeft] = useState('0');
  const [top, setTop] = useState('0');
  const [cropWidth, setCropWidth] = useState('');
  const [cropHeight, setCropHeight] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const operationRef = useRef(0);

  useEffect(() => () => { operationRef.current += 1; }, []);
  useEffect(() => () => { if (outputUrl) URL.revokeObjectURL(outputUrl); }, [outputUrl]);

  const invalidateOutput = () => {
    operationRef.current += 1;
    setBusy(false);
    setOutputUrl('');
    setOutputDimensions(null);
    setOutputName('');
    setOutputBytes(0);
    setNotice('');
    setError('');
  };

  const chooseFile = async (candidate?: File) => {
    if (!candidate) return;
    if (inputRef.current) inputRef.current.value = '';
    const operation = ++operationRef.current;
    setBusy(false);
    setError(''); setNotice(''); setLoaded(null); setFile(null);
    setOutputUrl(''); setOutputDimensions(null); setOutputName(''); setOutputBytes(0);
    const issue = validateImageFile(candidate);
    if (issue) { setError(issue); return; }
    try {
      const dimensions = readPngDimensions(await candidate.slice(0, PNG_HEADER_BYTES).arrayBuffer());
      if (operation !== operationRef.current) return;
      if (dimensions) {
        const error = validateImageDimensions(dimensions.width, dimensions.height);
        if (error) throw new Error(error);
      }
      const decoded = await loadImage(candidate);
      if (operation !== operationRef.current) return;
      setFile(candidate); setLoaded(decoded);
      setWidth(String(decoded.width)); setHeight(String(decoded.height));
      setLeft('0'); setTop('0');
      setCropWidth(String(decoded.width)); setCropHeight(String(decoded.height));
      setNotice(`Loaded ${decoded.width} × ${decoded.height} pixels (${(candidate.size / 1024).toFixed(1)} KB).`);
    } catch (cause) {
      if (operation === operationRef.current) setError(cause instanceof Error ? cause.message : 'This image could not be loaded.');
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => { void chooseFile(event.target.files?.[0]); };
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault(); setDragging(false); void chooseFile(event.dataTransfer.files?.[0]);
  };

  const process = async () => {
    if (!file || !loaded) return;
    setError(''); setNotice(''); setOutputUrl(''); setOutputDimensions(null); setBusy(true);
    const operation = ++operationRef.current;
    const canvas = document.createElement('canvas');
    try {
      let targetWidth = loaded.width;
      let targetHeight = loaded.height;
      let sourceX = 0; let sourceY = 0; let sourceWidth = loaded.width; let sourceHeight = loaded.height;
      if (mode === 'resize') {
        const dimensions = calculateResizedDimensions(loaded.width, loaded.height, Number(width), Number(height), keepAspect);
        targetWidth = dimensions.width; targetHeight = dimensions.height;
      }
      if (mode === 'crop') {
        sourceX = Number(left); sourceY = Number(top); sourceWidth = Number(cropWidth); sourceHeight = Number(cropHeight);
        if (![sourceX, sourceY, sourceWidth, sourceHeight].every((value) => Number.isInteger(value))) {
          throw new Error('Crop values must be whole pixels.');
        }
        if (sourceX < 0 || sourceY < 0 || sourceWidth < 1 || sourceHeight < 1
          || sourceX + sourceWidth > loaded.width || sourceY + sourceHeight > loaded.height) {
          throw new Error(`Crop area must fit inside the image (${loaded.width} × ${loaded.height} pixels).`);
        }
        targetWidth = sourceWidth; targetHeight = sourceHeight;
      }
      if (targetWidth > 12_000 || targetHeight > 12_000 || targetWidth * targetHeight > IMAGE_MAX_PIXELS) {
        throw new Error('The requested output exceeds the 20 megapixel or 12,000-pixel edge limit.');
      }
      canvas.width = targetWidth; canvas.height = targetHeight;
      const context = canvas.getContext('2d', { alpha: outputType !== 'image/jpeg' });
      if (!context) throw new Error('Canvas processing is unavailable in this browser.');
      if (outputType === 'image/jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, targetWidth, targetHeight); }
      context.drawImage(loaded.image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, targetWidth, targetHeight);
      const blob = await asBlob(canvas, outputType, quality / 100);
      if (operation !== operationRef.current) return;
      const url = URL.createObjectURL(blob);
      const base = file.name.replace(/\.[^.]+$/, '') || 'image';
      setOutputName(`${base}-${mode}.${extensionForType(outputType)}`);
      setOutputBytes(blob.size); setOutputDimensions({ width: targetWidth, height: targetHeight }); setOutputUrl(url);
      const delta = file.size - blob.size;
      setNotice(mode === 'compress'
        ? delta > 0 ? `Output is ${(delta / 1024).toFixed(1)} KB smaller (${Math.round(delta / file.size * 100)}% reduction).` : 'This output is not smaller than the original. Try another format or quality.'
        : `Created ${targetWidth} × ${targetHeight} pixels (${(blob.size / 1024).toFixed(1)} KB).`);
    } catch (cause) {
      if (operation === operationRef.current) setError(cause instanceof Error ? cause.message : 'Image processing failed.');
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      if (operation === operationRef.current) setBusy(false);
    }
  };

  const reset = () => {
    operationRef.current += 1; setFile(null); setLoaded(null); setOutputUrl(''); setOutputDimensions(null); setOutputName(''); setOutputBytes(0);
    setError(''); setNotice(''); setBusy(false); if (inputRef.current) inputRef.current.value = '';
  };

  const sourceType = file?.type.toLowerCase() ?? '';
  const sourceFormat = isSupportedRasterType(sourceType) ? TYPE_LABELS[sourceType] : '';
  const cropGroups = [
    { legend: 'Position', fields: [
      { label: 'Left', value: left, setter: setLeft, min: 0, max: loaded?.width },
      { label: 'Top', value: top, setter: setTop, min: 0, max: loaded?.height },
    ] },
    { legend: 'Size', fields: [
      { label: 'Width', value: cropWidth, setter: setCropWidth, min: 1, max: loaded?.width },
      { label: 'Height', value: cropHeight, setter: setCropHeight, min: 1, max: loaded?.height },
    ] },
  ];

  return <ToolPageFrame title={meta.title} category="Image tools" icon={meta.icon} description={meta.description}
    instructions={meta.instructions} relatedHref={meta.related} relatedTitle={meta.relatedTitle}
    faqs={[
      { question: 'Which formats are supported?', answer: 'This tool accepts static JPEG, PNG and WebP images. Animated images, SVG, HEIC and other formats are not supported.' },
      { question: 'Are my images uploaded?', answer: 'The image is decoded and transformed in this browser tab. The tool code does not send image contents to an application processing service; deployed network behavior has not been independently verified.' },
      { question: 'Why is there a size limit?', answer: 'Image decoding and canvas output use browser memory. Files are limited to 20 MB and 20 megapixels, with an edge limit of 12,000 pixels.' },
    ]}>
    <LocalProcessingNote>Images are decoded and processed in this tab.</LocalProcessingNote>
    <section className="tool-interface image-workbench space-y-5" aria-label={`${meta.title} controls`} aria-busy={busy}>
      <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-4 sm:p-6 text-center transition ${dragging ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}>
        <input ref={inputRef} id={`image-file-${mode}`} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} className="peer sr-only" />
        <label htmlFor={`image-file-${mode}`} className="cursor-pointer rounded-sm font-semibold pilot-link underline underline-offset-2 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-4 peer-focus-visible:outline-blue-700">Choose an image</label>
        <p className="mt-2 text-sm text-slate-600">or drop a JPEG, PNG or WebP here · 20 MB maximum</p>
        <p className="mt-1 text-xs text-slate-600">Static images up to 20 megapixels; SVG, HEIC and animated images are not supported.</p>
      </div>

      {file && loaded && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm" role="status">
        <span className="min-w-0"><strong className="[overflow-wrap:anywhere]">{file.name}</strong> · {sourceFormat} · <span className="whitespace-nowrap">{loaded.width} × {loaded.height} px</span> · <span className="whitespace-nowrap">{(file.size / 1024).toFixed(1)} KB</span></span>
        <button type="button" onClick={reset} className="pilot-link">Remove image</button>
      </div>}

      {mode === 'resize' && loaded && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Width (pixels)<input className="mt-1 block w-full rounded-lg border p-3" type="number" min="1" max="12000" value={width} onChange={(event) => { setWidth(event.target.value); invalidateOutput(); }} /></label>
        <label className="text-sm font-semibold">Height (pixels)<input className="mt-1 block w-full rounded-lg border p-3" type="number" min="1" max="12000" value={height} onChange={(event) => { setHeight(event.target.value); invalidateOutput(); }} /></label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={keepAspect} onChange={(event) => { setKeepAspect(event.target.checked); invalidateOutput(); }} /> Fit within dimensions and preserve aspect ratio</label>
        <p className="text-xs text-slate-600 sm:col-span-2">{keepAspect ? 'The dimensions are maximums. The result keeps the source proportions.' : 'The result uses the entered dimensions exactly. This can stretch the image.'}</p>
      </div>}

      {mode === 'crop' && loaded && <div className="space-y-3">
        <p className="workbench-hint">Source area: {loaded.width} × {loaded.height} px. Position starts from the top-left corner.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {cropGroups.map(({ legend, fields }) => (
            <fieldset key={legend} className="min-w-0 rounded-lg border border-slate-200 px-3 pb-3">
              <legend className="px-1 text-sm font-semibold">{legend}</legend>
              <div className="grid grid-cols-2 gap-2">
                {fields.map(({ label, value, setter, min, max }) => (
                  <label key={label} className="workbench-field">{label} (px)
                    <input type="number" min={min} max={max} value={value} onChange={(event) => { setter(event.target.value); invalidateOutput(); }} />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>}

      <div className="workbench-stack border-t border-slate-100 pt-4">
        <label className="workbench-field max-w-xs">Output format<select aria-label="Output format" value={outputType} onChange={(event) => { setOutputType(event.target.value as OutputType); invalidateOutput(); }}>
          {RASTER_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
        </select></label>
        {outputType === 'image/jpeg' && <p className="text-xs text-slate-600">JPEG does not support transparency; transparent areas will be filled with white.</p>}
        {mode === 'compress' && <label className="block text-sm font-semibold">Output quality: {quality}%<input type="range" min="20" max="100" step="1" value={quality} onChange={(event) => { setQuality(Number(event.target.value)); invalidateOutput(); }} className="mt-2 block w-full" /><span className="mt-1 block text-xs font-normal text-slate-600">JPEG and WebP use this setting. PNG is lossless.</span></label>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => void process()} disabled={!file || busy} className="button-primary">{busy ? 'Processing image…' : mode === 'compress' ? 'Compress image' : mode === 'resize' ? 'Resize image' : mode === 'crop' ? 'Crop image' : 'Convert image'}</button>
          <button type="button" onClick={reset} disabled={!file && !error && !outputUrl} className="pilot-secondary">Clear</button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
      {notice && !error && <p role="status" aria-live="polite" className="text-sm workbench-hint">{notice}</p>}
      {busy && <p role="status" aria-live="polite" className="text-sm workbench-hint">Processing this image locally. Keep this tab open until it finishes.</p>}
      {outputUrl && <div className="grid gap-4 workbench-result sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <h2 className="font-semibold">Output preview</h2>
          {mode === 'compress' && file && <dl className="my-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div><dt>Original size</dt><dd className="tabular-nums">{(file.size / 1024).toFixed(1)} KB</dd></div>
            <div><dt>Output size</dt><dd className="tabular-nums">{(outputBytes / 1024).toFixed(1)} KB</dd></div>
          </dl>}
          {outputDimensions && <p className="workbench-hint">{TYPE_LABELS[outputType]} · {outputDimensions.width} × {outputDimensions.height} px{mode !== 'compress' && ` · ${(outputBytes / 1024).toFixed(1)} KB`}</p>}
          {outputDimensions && <NextImage src={outputUrl} width={outputDimensions.width} height={outputDimensions.height} unoptimized alt="Processed image preview" className="mt-3 max-h-72 max-w-full rounded-lg border bg-white object-contain" />}
        </div>
        <a className="button-primary workbench-download" href={outputUrl} download={outputName}>Download {outputName}</a>
      </div>}

      <p className="text-xs text-slate-600">Processing is limited to 20 MB, 20 megapixels and 12,000 pixels per edge to reduce browser memory pressure. Very large images may still be slow on low-memory devices.</p>
    </section>
  </ToolPageFrame>;
}
