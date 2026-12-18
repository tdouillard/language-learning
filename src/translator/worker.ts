/// <reference lib="webworker" />
import { env, pipeline, type TranslationPipeline } from "@huggingface/transformers";
import wasmUrl from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
import mjsUrl from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import { isWorkerRequest, type WorkerResponse } from "./protocol";

/* Runs Opus-MT in a worker. The ONNX runtime is served from our own origin (CSP: no CDN); models come from the
   Hugging Face hub and are kept in the browser cache (transformers.js default). Nothing else leaves the device. */
env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = false; // load the runtime straight from 'self' instead of through a blob: script
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };

const pipelines = new Map<string, Promise<TranslationPipeline>>();
const cancelled = new Set<number>();
const post = (msg: WorkerResponse) => self.postMessage(msg);

function load(model: string, id: number): Promise<TranslationPipeline> {
  let pending = pipelines.get(model);
  if (!pending) {
    pending = pipeline("translation", model, {
      dtype: "q8",
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === "progress" && p.total) {
          post({ type: "progress", id, model, loaded: p.loaded ?? 0, total: p.total, file: p.file ?? "" });
        }
      },
    }) as Promise<TranslationPipeline>;
    pending.catch(() => pipelines.delete(model));
    pipelines.set(model, pending);
  }
  return pending;
}

self.onmessage = async (event: MessageEvent<unknown>) => {
  const msg = event.data;
  if (!isWorkerRequest(msg)) return;
  if (msg.type === "cancel") {
    cancelled.add(msg.id);
    return;
  }
  try {
    const translator = await load(msg.model, msg.id);
    if (cancelled.has(msg.id)) return;
    post({ type: "ready", id: msg.id, model: msg.model });
    const out = await translator(msg.text, { max_length: 512 });
    if (cancelled.has(msg.id)) return;
    const first = Array.isArray(out) ? out[0] : out;
    post({ type: "result", id: msg.id, text: (first as { translation_text: string }).translation_text });
  } catch (err) {
    if (!cancelled.has(msg.id)) post({ type: "error", id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
