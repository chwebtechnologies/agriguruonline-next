const imageExtensions: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
};

export function smartDocsImageFilename(name: string, mimeType: string): string {
  const extension = imageExtensions[mimeType.toLowerCase()];
  return extension ? `${name.replace(/\.[^.]+$/, '')}.${extension}` : name;
}

export function smartDocsImageFile(dataUrl: string, name: string): File | null {
  const match = /^data:(image\/[\w.+-]+);base64,([\s\S]+)$/i.exec(dataUrl);
  if (!match) return null;

  const [, type, encoded] = match;
  try {
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    if (!bytes.length) return null;
    return new File([bytes], smartDocsImageFilename(name, type), { type });
  } catch {
    return null;
  }
}

// Decode the selected file and encode a real PNG or JPEG. The API validates both
// the file extension and the image content. Canvas also handles WebP and SVG.
export async function prepareSmartDocsImage(file: File, maxDimension: number): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Choose an image file such as PNG, JPG or WebP.');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image');

    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');

    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return file.type === 'image/jpeg'
      ? canvas.toDataURL('image/jpeg', 0.9)
      : canvas.toDataURL('image/png');
  } catch {
    throw new Error('Could not open this image. Choose a PNG, JPG or WebP file.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
