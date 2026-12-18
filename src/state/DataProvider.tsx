import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createOutbox, type Outbox } from "../services/outbox";
import type { Repo } from "../services/repo";
import { readActiveCourseId, writeActiveCourseId } from "./activeCourse";
import { DataContext, keys } from "./dataContext";

const STALE_MS = 60_000;
const MAX_RETRIES = 2;
const NO_RETRY_BELOW = 500;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_MS,
        // Retry network and server errors, not 4xx (RLS refusals, bad requests).
        retry: (count, error) => {
          const status = (error as { status?: number } | null)?.status ?? 0;
          return count < MAX_RETRIES && (status === 0 || status >= NO_RETRY_BELOW);
        },
      },
    },
  });
}

export interface DataProviderProps {
  repo: Repo;
  /** The signed-in user's id: scopes the cache, the offline queue and the active-course choice. */
  userId: string;
  children: ReactNode;
  queryClient?: QueryClient;
  outbox?: Outbox;
}

export function DataProvider({ repo, userId, children, queryClient, outbox: given }: DataProviderProps) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  const outbox = useMemo(() => given ?? createOutbox(userId), [given, userId]);
  const [activeCourseId, setStored] = useState<string | null>(() => readActiveCourseId(userId));

  useEffect(() => setStored(readActiveCourseId(userId)), [userId]);

  const setActiveCourseId = useCallback(
    (id: string | null) => {
      writeActiveCourseId(userId, id);
      setStored(id);
    },
    [userId],
  );

  // Retry queued session writes at start, when the connection returns and when the tab is shown again.
  useEffect(() => {
    const flush = () => {
      void outbox.flush(repo).then(() => client.invalidateQueries({ queryKey: keys.all(userId) }));
    };
    if (outbox.pending().length) flush();
    const onVisible = () => document.visibilityState === "visible" && outbox.pending().length && flush();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [outbox, repo, client, userId]);

  const value = useMemo(
    () => ({ repo, userId, outbox, activeCourseId, setActiveCourseId }),
    [repo, userId, outbox, activeCourseId, setActiveCourseId],
  );
  return (
    <QueryClientProvider client={client}>
      <DataContext.Provider value={value}>{children}</DataContext.Provider>
    </QueryClientProvider>
  );
}
