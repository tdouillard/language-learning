import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_FLAGS, type FlagKey, type FlagValue, type Flags } from "../../services/settings";

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export type SetFlag = <K extends FlagKey>(key: K, value: FlagValue<K>) => Promise<unknown>;

export interface AdminFlags {
  /** Server flags with the not-yet-confirmed changes on top, so a switch moves at once. */
  flags: Flags;
  status: SaveStatus;
  /** When the last successful change of each flag row happened, in this session. */
  changedAt: Partial<Record<FlagKey, Date>>;
  change: <K extends FlagKey>(key: K, value: FlagValue<K>) => Promise<void>;
  resetAll: () => Promise<void>;
}

/** Optimistic layer over `useFlags().setFlag`: apply now, confirm or roll back when the save settles. */
export function useAdminFlags(server: Flags, setFlag: SetFlag, now: () => Date = () => new Date()): AdminFlags {
  const [pending, setPending] = useState<Partial<Flags>>({});
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [changedAt, setChangedAt] = useState<Partial<Record<FlagKey, Date>>>({});
  const latest = useRef<Flags>(server);
  const flags: Flags = { ...server, ...pending };
  latest.current = flags;

  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const change = useCallback(async <K extends FlagKey>(key: K, value: FlagValue<K>) => {
    setPending((p) => ({ ...p, [key]: value }));
    latest.current = { ...latest.current, [key]: value };
    setStatus("saving");
    try {
      await setFlag(key, value);
      if (!mounted.current) return;
      setChangedAt((c) => ({ ...c, [key]: now() }));
      setStatus("saved");
    } catch {
      if (mounted.current) setStatus("error");
    } finally {
      if (mounted.current) setPending((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== key)));
    }
  }, [setFlag, now]);

  const resetAll = useCallback(async () => {
    await Promise.all(
      (Object.keys(DEFAULT_FLAGS) as FlagKey[]).map((k) => change(k, structuredClone(DEFAULT_FLAGS[k]) as never)),
    );
  }, [change]);

  return { flags, status, changedAt, change, resetAll };
}
