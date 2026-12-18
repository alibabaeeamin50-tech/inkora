import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob);
    else reject(new Error("تبدیل صفحهٔ PDF به تصویر انجام نشد."));
  }, "image/png"));
}

/** Rasterize PDF pages to high-resolution A4 portrait images for appending as editable document pages. */
export async function rasterizePdfPages(file: File): Promise<File[]> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("فایل انتخاب‌شده PDF نیست.");
  }
  if (file.size > 200 * 1024 * 1024) throw new Error("حجم PDF نباید بیشتر از ۲۰۰ مگابایت باشد.");
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    if (!pdf.numPages) throw new Error("PDF صفحه‌ای ندارد.");
    if (pdf.numPages > 250) throw new Error("برای افزودن، تعداد صفحه‌های PDF نباید بیشتر از ۲۵۰ باشد.");
    const output: File[] = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = 1588;
      canvas.height = 2246;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("ساخت تصویر صفحهٔ PDF در این مرورگر ممکن نشد.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      const fit = Math.min(canvas.width / viewport.width, canvas.height / viewport.height);
      const width = viewport.width * fit;
      const height = viewport.height * fit;
      await page.render({ canvas, canvasContext: context, viewport, transform: [fit, 0, 0, fit, (canvas.width - width) / 2, (canvas.height - height) / 2], background: "#ffffff" }).promise;
      const blob = await canvasToBlob(canvas);
      output.push(new File([blob], `${file.name.replace(/\.pdf$/i, "")}-page-${index}.png`, { type: "image/png" }));
      canvas.width = 1; canvas.height = 1;
      page.cleanup();
    }
    return output;
  } finally {
    await task.destroy();
  }
}
