import type { Hop } from "./pivot";
import { isWorkerResponse, type WorkerRequest, type WorkerResponse } from "./protocol";

export interface WorkerLike {
  postMessage(msg: WorkerRequest): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export interface Progress {
  hop: number;
  hops: number;
  model: string;
  loaded: number;
  total: number;
}

export class CancelledError extends Error {
  constructor() {
    super("cancelled");
  }
}

/* Drives a translation worker. Cancelling terminates the worker (the only way to stop a running download/inference);
   the next call spins up a fresh one, and already-cached model files are reused from the browser cache. */
export class TranslatorClient {
  private worker: WorkerLike | null = null;
  private nextId = 1;
  private abort: (() => void) | null = null;

  constructor(private readonly createWorker: () => WorkerLike) {}

  cancel(): void {
    this.abort?.();
    this.abort = null;
    this.worker?.terminate();
    this.worker = null;
  }

  dispose(): void {
    this.cancel();
  }

  async translate(hops: Hop[], text: string, onProgress?: (p: Progress) => void): Promise<string> {
    let current = text;
    for (let i = 0; i < hops.length; i++) {
      current = await this.run(hops[i].model, current, (loaded, total) =>
        onProgress?.({ hop: i, hops: hops.length, model: hops[i].model, loaded, total }),
      );
    }
    return current;
  }

  private run(model: string, text: string, onBytes: (loaded: number, total: number) => void): Promise<string> {
    const worker = (this.worker ??= this.createWorker());
    const id = this.nextId++;
    return new Promise<string>((resolve, reject) => {
      const finish = () => {
        worker.onmessage = null;
        worker.onerror = null;
        this.abort = null;
      };
      this.abort = () => {
        finish();
        reject(new CancelledError());
      };
      worker.onerror = (e) => {
        finish();
        reject(new Error(e.message ?? "worker error"));
      };
      worker.onmessage = (event) => {
        if (!isWorkerResponse(event.data) || event.data.id !== id) return;
        const msg: WorkerResponse = event.data;
        if (msg.type === "progress") onBytes(msg.loaded, msg.total);
        else if (msg.type === "result") {
          finish();
          resolve(msg.text);
        } else if (msg.type === "error") {
          finish();
          reject(new Error(msg.message));
        }
      };
      worker.postMessage({ type: "translate", id, model, text });
    });
  }
}

export function createBrowserWorker(): WorkerLike {
  return new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike;
}
