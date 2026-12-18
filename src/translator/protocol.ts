/* Typed messages between the page and the translation worker. */
export type WorkerRequest =
  | { type: "translate"; id: number; model: string; text: string }
  | { type: "cancel"; id: number };

export type WorkerResponse =
  | { type: "progress"; id: number; model: string; loaded: number; total: number; file: string }
  | { type: "ready"; id: number; model: string }
  | { type: "result"; id: number; text: string }
  | { type: "error"; id: number; message: string };

export function isWorkerResponse(value: unknown): value is WorkerResponse {
  if (typeof value !== "object" || value === null) return false;
  const v = value as { type?: unknown; id?: unknown };
  return (
    typeof v.id === "number" &&
    (v.type === "progress" || v.type === "ready" || v.type === "result" || v.type === "error")
  );
}

export function isWorkerRequest(value: unknown): value is WorkerRequest {
  if (typeof value !== "object" || value === null) return false;
  const v = value as { type?: unknown; id?: unknown };
  return typeof v.id === "number" && (v.type === "translate" || v.type === "cancel");
}
