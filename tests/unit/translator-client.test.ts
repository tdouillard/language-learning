import { describe, expect, it, vi } from "vitest";
import { TranslatorClient, CancelledError, type WorkerLike } from "../../src/translator/client";
import type { WorkerRequest, WorkerResponse } from "../../src/translator/protocol";

type Reply = (msg: WorkerRequest, send: (r: WorkerResponse) => void) => void;

function fakeWorker(reply: Reply) {
  const w = {
    terminated: false,
    sent: [] as WorkerRequest[],
    onmessage: null,
    onerror: null,
    terminate() {
      w.terminated = true;
    },
    postMessage(msg: WorkerRequest) {
      w.sent.push(msg);
      reply(msg, (r) => queueMicrotask(() => w.onmessage?.({ data: r })));
    },
  } as WorkerLike & { terminated: boolean; sent: WorkerRequest[] };
  return w;
}

describe("TranslatorClient (mocked worker)", () => {
  it("chains hops, feeding each result into the next and reporting progress", async () => {
    const w = fakeWorker((m, send) => {
      if (m.type !== "translate") return;
      send({ type: "progress", id: m.id, model: m.model, loaded: 5, total: 10, file: "f" });
      send({ type: "result", id: m.id, text: `${m.text}|${m.model}` });
    });
    const progress = vi.fn();
    const hops = [
      { src: "de", tgt: "en", model: "A" },
      { src: "en", tgt: "nl", model: "B" },
    ];
    const out = await new TranslatorClient(() => w).translate(hops, "hallo", progress);
    expect(out).toBe("hallo|A|B");
    expect(progress).toHaveBeenCalledWith({ hop: 1, hops: 2, model: "B", loaded: 5, total: 10 });
  });

  it("rejects on a worker error message", async () => {
    const w = fakeWorker((m, send) => send({ type: "error", id: m.id, message: "boom" }));
    await expect(new TranslatorClient(() => w).translate([{ src: "a", tgt: "b", model: "M" }], "x")).rejects.toThrow("boom");
  });

  it("cancel terminates the worker and rejects", async () => {
    const w = fakeWorker(() => undefined);
    const client = new TranslatorClient(() => w);
    const p = client.translate([{ src: "a", tgt: "b", model: "M" }], "x");
    client.cancel();
    await expect(p).rejects.toBeInstanceOf(CancelledError);
    expect(w.terminated).toBe(true);
  });
});
