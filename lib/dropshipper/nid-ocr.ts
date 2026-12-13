/**
 * Browser-only NID OCR. Tesseract.js is loaded with a dynamic import the first
 * time an applicant picks an NID image, then runs inside its own worker.
 * Traineddata, the WASM core, and the worker script stay on Tesseract.js's
 * default jsDelivr URLs (no `langPath` / `corePath` / `workerPath` override).
 * A failure or timeout returns an empty result and never throws, so submit
 * can still send `needs_review`.
 */

import { NID_OCR_LANGS, clampNidConfidence, type NidOcrSideResult } from "@/lib/dropshipper/nid-check";

export const NID_OCR_TIMEOUT_MS = 45_000;

export type NidOcrImageResult = NidOcrSideResult;

type RecognizeOptions = {
  timeoutMs?: number;
  onProgress?: (progress: number) => void;
};

type OcrWorker = {
  recognize: (image: Blob) => Promise<{ data: { text?: string; confidence?: number } }>;
  terminate: () => Promise<unknown>;
};

const failed: NidOcrImageResult = { text: "", confidence: null, ok: false };

let chain: Promise<unknown> = Promise.resolve();

function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout();
      reject(new Error("nid_ocr_timeout"));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function recognizeOnce(file: Blob, options?: RecognizeOptions): Promise<NidOcrImageResult> {
  if (typeof window === "undefined" || typeof Worker === "undefined") return failed;

  const timeoutMs = options?.timeoutMs ?? NID_OCR_TIMEOUT_MS;
  const holder: { worker: OcrWorker | null } = { worker: null };
  try {
    return await withTimeout(
      (async () => {
        const loaded = await import("tesseract.js");
        const createWorker = loaded.createWorker;
        if (typeof createWorker !== "function") return failed;
        const created = (await createWorker(NID_OCR_LANGS, 1, {
          logger: (message: { progress?: number }) => {
            if (typeof message.progress === "number" && options?.onProgress) {
              options.onProgress(Math.max(0, Math.min(1, message.progress)));
            }
          },
        })) as OcrWorker;
        holder.worker = created;
        const result = await created.recognize(file);
        return {
          text: result.data.text ?? "",
          confidence: clampNidConfidence(result.data.confidence),
          ok: true,
        };
      })(),
      timeoutMs,
      () => {
        void holder.worker?.terminate();
      },
    );
  } catch {
    return failed;
  } finally {
    try {
      await holder.worker?.terminate();
    } catch {
      /* The timeout path may already have stopped the worker. */
    }
  }
}

/** One image at a time so two NID photos do not start two WASM workers. */
export function recognizeNidImage(
  file: Blob,
  options?: RecognizeOptions,
): Promise<NidOcrImageResult> {
  const run = chain.then(
    () => recognizeOnce(file, options),
    () => recognizeOnce(file, options),
  );
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
