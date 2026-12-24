/**
 * Client-side image compressor converting uploaded product photos into
 * small WebP thumbnails (<= 640px, <= ~150 KB) for low-end Android phones
 * and fast QR catalog loading on 3G/4G networks.
 */
export async function compressProductImage(
  file: File,
  maxDimension = 640,
  quality = 0.78
): Promise<File> {
  if (typeof window === "undefined") return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/webp", quality);
  });

  if (!blob) {
    return file;
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
  return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}

