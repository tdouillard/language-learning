/* "Saving…", "Saved" and error feedback shared by every section. Changes are optimistic (the hooks update the cache first);
   a failure is shown here while the hook puts the old value back. */
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import config from "./settings.config.json";

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export interface SaveApi {
  status: SaveStatus;
  /** Runs a save and reports its outcome. Never throws. */
  run: (work: () => Promise<unknown>) => Promise<boolean>;
  /** Shows a refusal (for example "keep at least one theme") without saving anything. */
  note: (message: string | null) => void;
  message: string | null;
}

const SaveContext = createContext<SaveApi | null>(null);

export function SaveProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "saved") return;
    const id = setTimeout(() => setStatus("idle"), config.savedToastMs);
    return () => clearTimeout(id);
  }, [status]);

  const run = useCallback(async (work: () => Promise<unknown>) => {
    setStatus("saving");
    setMessage(null);
    try {
      await work();
      setStatus("saved");
      return true;
    } catch {
      setStatus("error");
      return false;
    }
  }, []);
  const note = useCallback((m: string | null) => { setMessage(m); if (m) setStatus("idle"); }, []);

  const value = useMemo(() => ({ status, run, note, message }), [status, run, note, message]);
  return createElement(SaveContext.Provider, { value }, children);
}

export function useSave(): SaveApi {
  const v = useContext(SaveContext);
  if (!v) throw new Error("useSave must be used inside <SaveProvider>");
  return v;
}
