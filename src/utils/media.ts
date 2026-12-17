/**
 * Compresses and scales down large images client-side before upload
 * so multi-photo uploads from mobile cameras succeed reliably.
 */
export async function prepareImageForUpload(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Tệp được chọn không phải là ảnh hợp lệ.');
  }

  // Skip re-encoding small GIFs to keep animation, or small JPEGs/WebPs under 600KB
  if (file.type === 'image/gif' && file.size <= 8 * 1024 * 1024) {
    return file;
  }

  const maxDim = 1600;
  let objectUrl: string | null = null;

  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh.'));
      el.src = objectUrl!;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return file;
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    if (scale === 1 && file.size <= 900 * 1024 && (file.type === 'image/jpeg' || file.type === 'image/webp')) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    return blob || file;
  } catch {
    // Fall back to raw file if browser cannot decode (e.g., server will validate)
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
