/** Unified actions: pointer, touch and keyboard all reduce to these. */
export type InputAction =
  | { type: "select"; index: number }
  | { type: "point"; x: number; y: number }
  /** Pointer moved while pressed: the segment from (x0,y0) to (x1,y1), in internal coordinates. */
  | { type: "swipe"; x0: number; y0: number; x1: number; y1: number }
  | { type: "move"; dx: -1 | 0 | 1; dy: -1 | 0 | 1 }
  | { type: "char"; char: string }
  | { type: "confirm" }
  | { type: "back" }
  | { type: "pause" };

const MOVES: Record<string, { dx: -1 | 0 | 1; dy: -1 | 0 | 1 }> = {
  ArrowLeft: { dx: -1, dy: 0 }, ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 }, ArrowDown: { dx: 0, dy: 1 },
};

/** Digits 1-9 select option 0-8. */
export function keyToAction(key: string): InputAction | null {
  if (key in MOVES) return { type: "move", ...MOVES[key] };
  if (key === "Enter" || key === " ") return { type: "confirm" };
  if (key === "Backspace") return { type: "back" };
  if (key === "Escape") return { type: "pause" };
  if (/^[1-9]$/.test(key)) return { type: "select", index: Number(key) - 1 };
  if (key.length === 1) return { type: "char", char: key.toLowerCase() };
  return null;
}

export interface Box { left: number; top: number; width: number; height: number }

/** Map client (CSS pixel) coordinates to internal game coordinates. */
export function clientToInternal(
  box: Box, internalW: number, internalH: number, clientX: number, clientY: number,
): { x: number; y: number } {
  return {
    x: ((clientX - box.left) / box.width) * internalW,
    y: ((clientY - box.top) / box.height) * internalH,
  };
}

export function pointInRect(
  p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number },
): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Wire DOM events to `emit`. `keyTarget` should be focusable. Returns the unbind function. */
export function bindInput(
  keyTarget: HTMLElement, canvas: HTMLCanvasElement, size: Resolution, emit: (a: InputAction) => void,
): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const action = keyToAction(e.key);
    if (!action) return;
    e.preventDefault();
    emit(action);
  };
  // Pointer position in internal coordinates. `last` is set while a press is held, so movement becomes a swipe.
  let last: { x: number; y: number } | null = null;
  const toInternal = (e: PointerEvent) =>
    clientToInternal(canvas.getBoundingClientRect(), size.width, size.height, e.clientX, e.clientY);
  const onPointer = (e: PointerEvent) => {
    e.preventDefault();
    const p = toInternal(e);
    last = p;
    emit({ type: "point", ...p });
  };
  const onMove = (e: PointerEvent) => {
    if (!last) return;
    const p = toInternal(e);
    emit({ type: "swipe", x0: last.x, y0: last.y, x1: p.x, y1: p.y });
    last = p;
  };
  const onRelease = () => { last = null; };
  keyTarget.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onPointer);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onRelease);
  canvas.addEventListener("pointercancel", onRelease);
  canvas.addEventListener("pointerleave", onRelease);
  return () => {
    keyTarget.removeEventListener("keydown", onKey);
    canvas.removeEventListener("pointerdown", onPointer);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onRelease);
    canvas.removeEventListener("pointercancel", onRelease);
    canvas.removeEventListener("pointerleave", onRelease);
  };
}

interface Resolution { width: number; height: number }
