// File: images.ts
// Turning photos you pick into small JPEGs the app can store and sync.
// Phone photos are often 4000 pixels wide and several megabytes; these
// shrink them first.

// A square JPEG, `size` x `size` pixels, cut from the middle of the photo
// (for portraits).
export async function squarePhoto(file: File, size: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas
    .getContext("2d")!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// The whole photo as a JPEG, shrunk so its longest side is at most
// `longest` pixels (for scene and location reference pictures).
export async function shrunkPhoto(file: File, longest = 1280): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}
