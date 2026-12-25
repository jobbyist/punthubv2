/**
 * Browser-only helpers for slip photos. The photo is redrawn onto a canvas and re-encoded as WebP, which drops
 * EXIF data (location, device) and shrinks it under the 5 MB bucket limit. Puntr's server then reads it
 * (ocr.server.ts); the image itself is never sent to an AI service.
 */

const MAX_EDGE = 1800;
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export async function prepareSlipImage(file: File): Promise<Blob> {
  if (!/^image\/(png|jpe?g|webp|heic|heif)$/i.test(file.type)) throw new Error("image_type");
  if (file.size > MAX_INPUT_BYTES) throw new Error("image_size");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("image_decode");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    if (blob && blob.size <= 5 * 1024 * 1024) return blob;
  }
  throw new Error("image_size");
}
