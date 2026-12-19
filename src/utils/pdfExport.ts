import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export interface ExportPdfOptions {
  element: HTMLElement | null;
  fileName: string;
  orientation?: 'portrait' | 'landscape';
  pixelRatio?: number;
  backgroundColor?: string;
}

export interface ExportPdfResult {
  ok: boolean;
  fileName: string;
  pages?: number;
  error?: string;
}

/**
 * Captures any DOM section (including Arabic RTL text, SVG banners, KaTeX,
 * and Recharts SVGs rendered with Tailwind v4 colors) into a crisp multi-page
 * A4 PDF document and triggers a direct browser download.
 */
export async function downloadElementAsPdf({
  element,
  fileName,
  orientation = 'portrait',
  pixelRatio = 2,
  backgroundColor = '#ffffff'
}: ExportPdfOptions): Promise<ExportPdfResult> {
  const normalizedName = fileName.toLowerCase().endsWith('.pdf')
    ? fileName
    : `${fileName}.pdf`;

  if (!element) {
    return {
      ok: false,
      fileName: normalizedName,
      error: 'تعذّر العثور على محتوى التقرير لتصديره.'
    };
  }

  try {
    // Allow fonts & Recharts SVGs a moment to finish layout
    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await (document as Document & { fonts: { ready: Promise<unknown> } }).fonts.ready;
      } catch {
        // Ignore font readiness fallback
      }
    }
    await new Promise(resolve => setTimeout(resolve, 160));

    const captureWidth = Math.max(element.scrollWidth, element.offsetWidth, 820);
    const captureHeight = Math.max(element.scrollHeight, element.offsetHeight, 300);

    const dataUrl = await toPng(element, {
      cacheBust: true,
      pixelRatio,
      backgroundColor,
      width: captureWidth,
      height: captureHeight,
      style: {
        overflow: 'visible',
        maxHeight: 'none'
      },
      filter: node => {
        if (node instanceof HTMLElement) {
          if (
            node.classList.contains('no-print') ||
            node.classList.contains('pdf-exclude')
          ) {
            return false;
          }
        }
        return true;
      }
    });

    const img = await loadImage(dataUrl);
    const imgWidthPx = img.naturalWidth || img.width;
    const imgHeightPx = img.naturalHeight || img.height;

    if (!imgWidthPx || !imgHeightPx) {
      return {
        ok: false,
        fileName: normalizedName,
        error: 'فشل تحويل التقرير إلى صورة قابلة للحفظ.'
      };
    }

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginMm = 8;
    const printableWidthMm = pageWidthMm - marginMm * 2;
    const printableHeightMm = pageHeightMm - marginMm * 2;

    // Height in source pixels that maps to one printable A4 page height
    const pageSliceHeightPx = Math.max(
      1,
      Math.floor(imgWidthPx * (printableHeightMm / printableWidthMm))
    );

    const totalPages = Math.max(1, Math.ceil(imgHeightPx / pageSliceHeightPx));

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage();
      }

      const sy = pageIdx * pageSliceHeightPx;
      const sliceHeightPx = Math.min(pageSliceHeightPx, imgHeightPx - sy);
      const sliceHeightMm = (sliceHeightPx * printableWidthMm) / imgWidthPx;

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = imgWidthPx;
      sliceCanvas.height = sliceHeightPx;

      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(
          img,
          0,
          sy,
          imgWidthPx,
          sliceHeightPx,
          0,
          0,
          imgWidthPx,
          sliceHeightPx
        );
      }

      const sliceDataUrl = sliceCanvas.toDataURL('image/png', 0.96);
      pdf.addImage(
        sliceDataUrl,
        'PNG',
        marginMm,
        marginMm,
        printableWidthMm,
        sliceHeightMm,
        undefined,
        'FAST'
      );

      // Subtle footer stamp on every PDF page
      pdf.setFontSize(8);
      pdf.setTextColor(122, 99, 84);
      pdf.text(
        `${pageIdx + 1} / ${totalPages}`,
        pageWidthMm / 2,
        pageHeightMm - 3.5,
        { align: 'center' }
      );
    }

    pdf.save(normalizedName);
    return { ok: true, fileName: normalizedName, pages: totalPages };
  } catch (err) {
    console.error('PDF export error:', err);
    return {
      ok: false,
      fileName: normalizedName,
      error: 'حدث خطأ أثناء إنشاء ملف PDF. يمكنك استخدام خيار الطباعة كبديل.'
    };
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = e => reject(e);
    img.src = src;
  });
}

/**
 * Triggers clean browser print for containers using `.print-course-report-sheet`.
 */
export function triggerCourseReportPrint() {
  const cleanup = () => {
    document.body.classList.remove('printing-course-report');
    window.removeEventListener('afterprint', cleanup);
  };
  document.body.classList.add('printing-course-report');
  window.addEventListener('afterprint', cleanup);
  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 1200);
  }, 80);
}
