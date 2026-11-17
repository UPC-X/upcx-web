/** Decode once in the browser, correct orientation, and upload metadata-free JPEGs. */
export async function prepareImage(file: File, sizes: { max: number; quality: number }[]) {
  let source: CanvasImageSource;
  let width: number;
  let height: number;
  let release: () => void;
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
    release = () => bitmap.close();
  } else {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    source = image;
    width = image.naturalWidth;
    height = image.naturalHeight;
    release = () => URL.revokeObjectURL(url);
  }
  try {
    if (width < 1 || height < 1 || width * height > 20_000_000)
      throw new Error('Invalid image dimensions');
    const files: File[] = [];
    for (const { max, quality } of sizes) {
      const scale = Math.min(1, max / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image preparation unavailable');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) => (value ? resolve(value) : reject(new Error('Image compression failed'))),
          'image/jpeg',
          quality,
        ),
      );
      files.push(
        new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }),
      );
      canvas.width = canvas.height = 0;
    }
    return files;
  } finally {
    release();
  }
}
/** A chat photo travels whole but reduced and without metadata; it has no thumbnail. */
export async function prepareChatPhoto(file: File) {
  const [full] = await prepareImage(file, [{ max: 1600, quality: 0.8 }]);
  return full!;
}
export async function prepareListingPhoto(file: File) {
  const [full, thumb] = await prepareImage(file, [
    { max: 1600, quality: 0.8 },
    { max: 480, quality: 0.7 },
  ]);
  return { full: full!, thumb: thumb! };
}
