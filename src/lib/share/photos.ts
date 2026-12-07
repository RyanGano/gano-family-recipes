/** Longest side of a photo after shrinking: enough to read a card, small enough for mobile data. */
const MAX_SIDE = 1600;
const MAX_BYTES = 1.9 * 1024 * 1024;

/** Shrinks a photo on the phone before upload, as a JPEG under the API's 2 MB limit. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let side = MAX_SIDE;
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (blob && blob.size <= MAX_BYTES) return blob;
    side = Math.round(side * 0.75);
  }
  throw new Error('That photo is too big even after shrinking it.');
}
