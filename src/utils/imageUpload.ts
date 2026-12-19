import { Question, QuestionImage } from '../types';

export interface ProcessedImageResult {
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  width: number;
  height: number;
  fileName: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]);

const MAX_RAW_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * Validates and compresses an uploaded image file so it fits cleanly in
 * browser storage and Firestore documents while keeping technical diagrams sharp.
 */
export async function processQuestionImageFile(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<ProcessedImageResult> {
  if (!file.type || !ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error(
      `نوع الملف غير مدعوم (${file.name}). يرجى اختيار صورة بصيغة PNG أو JPG أو WebP أو GIF.`
    );
  }

  if (file.size > MAX_RAW_FILE_SIZE_BYTES) {
    throw new Error(
      `حجم الصورة (${Math.round(file.size / (1024 * 1024))} ميجابايت) يتجاوز الحد الأقصى المسموح به (15 ميجابايت).`
    );
  }

  const maxWidth = options?.maxWidth ?? 1280;
  const maxHeight = options?.maxHeight ?? 960;
  const quality = options?.quality ?? 0.82;
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

  const rawDataUrl = await readFileAsDataUrl(file);

  // Keep small GIFs or SVGs intact without rasterizing
  if (
    file.type === 'image/svg+xml' ||
    (file.type === 'image/gif' && file.size <= 350 * 1024)
  ) {
    return {
      dataUrl: rawDataUrl,
      originalSizeKB,
      compressedSizeKB: originalSizeKB,
      width: 0,
      height: 0,
      fileName: file.name
    };
  }

  const img = await loadHtmlImage(rawDataUrl);
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (targetWidth > maxWidth || targetHeight > maxHeight) {
    const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
    targetWidth = Math.max(1, Math.round(targetWidth * ratio));
    targetHeight = Math.max(1, Math.round(targetHeight * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      originalSizeKB,
      compressedSizeKB: originalSizeKB,
      width: targetWidth,
      height: targetHeight,
      fileName: file.name
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Use WebP when supported (preserves transparency and achieves superior compression),
  // falling back to JPEG or PNG.
  let compressedDataUrl = canvas.toDataURL('image/webp', quality);
  if (!compressedDataUrl.startsWith('data:image/webp')) {
    const fallbackMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    compressedDataUrl = canvas.toDataURL(fallbackMime, quality);
  }

  // If compression unexpectedly produced a larger payload on an already-tiny image, keep original
  const compressedSizeKB = Math.max(1, Math.round((compressedDataUrl.length * 3) / 4 / 1024));
  const finalDataUrl =
    compressedDataUrl.length < rawDataUrl.length ? compressedDataUrl : rawDataUrl;
  const finalSizeKB =
    finalDataUrl === rawDataUrl ? originalSizeKB : compressedSizeKB;

  return {
    dataUrl: finalDataUrl,
    originalSizeKB,
    compressedSizeKB: finalSizeKB,
    width: targetWidth,
    height: targetHeight,
    fileName: file.name
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للمعالجة.'));
    img.src = src;
  });
}

/**
 * Validates that an external or data image URL uses a safe protocol.
 */
export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns the normalized array of images attached to a question, maintaining full
 * backward compatibility with questions that only set `imageUrl` / `imageCaption`.
 */
export function getQuestionImages(question: Pick<Question, 'imageUrl' | 'imageCaption' | 'images'>): QuestionImage[] {
  if (question.images && question.images.length > 0) {
    return question.images.filter(img => Boolean(img.url && img.url.trim()));
  }
  if (question.imageUrl && question.imageUrl.trim()) {
    return [
      {
        id: 'primary-img',
        url: question.imageUrl.trim(),
        caption: question.imageCaption?.trim() || undefined
      }
    ];
  }
  return [];
}

/**
 * Syncs `images`, `imageUrl`, and `imageCaption` on a Question object.
 */
export function syncQuestionImageFields(images: QuestionImage[]): Pick<Question, 'images' | 'imageUrl' | 'imageCaption'> {
  const clean = images.filter(img => img.url && img.url.trim());
  if (clean.length === 0) {
    return {
      images: undefined,
      imageUrl: undefined,
      imageCaption: undefined
    };
  }
  return {
    images: clean,
    imageUrl: clean[0].url,
    imageCaption: clean[0].caption || undefined
  };
}
