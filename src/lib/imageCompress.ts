/**
 * Compresses large phone photos/screenshots client-side via <canvas>
 * before uploading to serverless APIs (fast on mobile data & avoids
 * Vercel's 4.5 MB request body limit).
 */
export async function compressImageForUpload(
  file: File,
  options: { maxDimension?: number; quality?: number; keepPng?: boolean } = {}
): Promise<File> {
  const { maxDimension = 1400, quality = 0.84, keepPng = false } = options;

  // Skip tiny images (< 350 KB)
  if (file.size <= 350 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputMime =
        keepPng && file.type === "image/png" ? "image/png" : "image/jpeg";

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const ext = outputMime === "image/png" ? ".png" : ".jpg";
          const base = file.name.replace(/\.[^.]+$/, "") || "upload";
          resolve(new File([blob], `${base}${ext}`, { type: outputMime }));
        },
        outputMime,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
