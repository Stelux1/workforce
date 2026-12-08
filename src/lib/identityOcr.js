import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import modelPath from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";
import { createWorker } from "tesseract.js";
import { parseIdentityMrz } from "./identityMrz";

export async function readIdentityDocument(file, kind) {
  if (file.size > 15 * 1024 * 1024) throw new Error("file-size");
  const absolute = (path) => new URL(path, window.location.href).href;
  let worker;
  const readImage = async (image) => {
    worker ??= await createWorker("eng", 1, {
      langPath: new URL(".", absolute(modelPath)).href,
      workerPath: absolute(workerPath),
      corePath: absolute(corePath),
      workerBlobURL: false,
      cacheMethod: "none",
    });
    const { data } = await worker.recognize(image);
    return parseIdentityMrz(data.text, kind);
  };

  try {
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return await readImage(file);
    const pdfjs = await import("pdfjs-dist");
    const { default: pdfWorker } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
    const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
    try {
      const pdf = await loadingTask.promise;
      for (let index = 1; index <= Math.min(pdf.numPages, 2); index++) {
        const page = await pdf.getPage(index);
        const content = await page.getTextContent();
        const lines = new Map();
        for (const item of content.items) {
          if (!item.str?.trim()) continue;
          const y = Math.round(item.transform[5]);
          if (!lines.has(y)) lines.set(y, []);
          lines.get(y).push(item);
        }
        const text = [...lines.keys()].sort((a, b) => b - a).map((y) =>
          lines.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map((item) => item.str).join("")
        ).join("\n");
        const embedded = parseIdentityMrz(text, kind);
        if (Object.keys(embedded).length) return embedded;

        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise;
        const fields = await readImage(canvas);
        if (Object.keys(fields).length) return fields;
      }
      return {};
    } finally {
      await loadingTask.destroy();
    }
  } finally {
    await worker?.terminate();
  }
}
