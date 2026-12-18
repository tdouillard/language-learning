import type { Translator } from "../content/types";

export interface Hop {
  src: string;
  tgt: string;
  model: string;
}

export type RouteResult = { ok: true; hops: Hop[] } | { ok: false; reason: "same-language" | "no-route" };

/* Direct model if present, otherwise a two-hop route through the registry's pivot language. */
export function planRoute(registry: Translator, src: string, tgt: string): RouteResult {
  if (src === tgt) return { ok: false, reason: "same-language" };
  const direct = registry.models[`${src}-${tgt}`];
  if (direct) return { ok: true, hops: [{ src, tgt, model: direct }] };
  const pivot = registry.pivot;
  if (pivot && pivot !== src && pivot !== tgt) {
    const first = registry.models[`${src}-${pivot}`];
    const second = registry.models[`${pivot}-${tgt}`];
    if (first && second) {
      return {
        ok: true,
        hops: [
          { src, tgt: pivot, model: first },
          { src: pivot, tgt, model: second },
        ],
      };
    }
  }
  return { ok: false, reason: "no-route" };
}

/* Distinct models a route needs (a pivot route never repeats a model, but be safe). */
export function modelsOf(hops: Hop[]): string[] {
  return [...new Set(hops.map((h) => h.model))];
}

/* Languages reachable as targets from `src`. */
export function targetsFrom(registry: Translator, src: string): string[] {
  return languagesOf(registry).filter((tgt) => planRoute(registry, src, tgt).ok);
}

export function languagesOf(registry: Translator): string[] {
  const set = new Set<string>();
  for (const key of Object.keys(registry.models)) for (const part of key.split("-")) set.add(part);
  return [...set].sort();
}
