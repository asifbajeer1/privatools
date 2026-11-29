export const IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const IMAGE_MAX_PIXELS = 20_000_000;
export const IMAGE_MAX_EDGE = 12_000;

export const RASTER_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type RasterType = (typeof RASTER_TYPES)[number];
export type OutputType = RasterType;

export function isSupportedRasterType(type: string): type is RasterType {
  return (RASTER_TYPES as readonly string[]).includes(type.toLowerCase());
}

export function validateImageFile(file: Pick<File, 'size' | 'type'>): string | null {
  if (!isSupportedRasterType(file.type)) return 'Choose a JPEG, PNG or WebP image.';
  if (file.size === 0) return 'This image file is empty.';
  if (file.size > IMAGE_MAX_BYTES) return 'Images must be 20 MB or smaller.';
  return null;
}

export const PNG_HEADER_BYTES = 24;

// Only a PNG signature followed by the mandatory IHDR chunk supplies dimensions.
export function readPngDimensions(header: ArrayBuffer): { width: number; height: number } | null {
  if (header.byteLength < PNG_HEADER_BYTES) return null;
  const view = new DataView(header);
  if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a
    || view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

export function validateImageDimensions(width: number, height: number): string | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    return 'The image dimensions could not be read.';
  }
  if (width > IMAGE_MAX_EDGE || height > IMAGE_MAX_EDGE || width * height > IMAGE_MAX_PIXELS) {
    return 'This image is too large to process safely in this browser. The limit is 20 megapixels and 12,000 pixels on either edge.';
  }
  return null;
}

export function calculateResizedDimensions(
  sourceWidth: number,
  sourceHeight: number,
  requestedWidth: number,
  requestedHeight: number,
  preserveAspect: boolean,
): { width: number; height: number } {
  if (![sourceWidth, sourceHeight, requestedWidth, requestedHeight].every(Number.isFinite)
    || sourceWidth < 1 || sourceHeight < 1 || requestedWidth < 1 || requestedHeight < 1) {
    throw new Error('Enter valid image dimensions greater than zero.');
  }
  if (!preserveAspect) return { width: Math.round(requestedWidth), height: Math.round(requestedHeight) };
  const scale = Math.min(requestedWidth / sourceWidth, requestedHeight / sourceHeight);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

export function extensionForType(type: OutputType): string {
  return type === 'image/jpeg' ? 'jpg' : type === 'image/png' ? 'png' : 'webp';
}
