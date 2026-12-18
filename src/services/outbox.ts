/* Offline-tolerant writes of a finished session. The write is stored in localStorage first, then sent; it leaves the
   queue only once the server accepted it, so a closed tab or a lost connection loses nothing. Retried writes are safe:
   sessions and game results carry client ids, and item states are upserts. */
import type { Repo } from "./repo";
import type { ItemStateInput, SessionRecord } from "./schemas";
import { newId } from "./ids";

export type OutboxEntry =
  | { key: string; kind: "session"; record: SessionRecord }
  | { key: string; kind: "itemStates"; courseId: string; items: ItemStateInput[] };

export type NewOutboxEntry = Omit<Extract<OutboxEntry, { kind: "session" }>, "key"> | Omit<Extract<OutboxEntry, { kind: "itemStates" }>, "key">;

export const OUTBOX_KEY_PREFIX = "learnings.outbox.";
/** Keeps the newest entries when the queue grows past this (a long offline stretch). */
const MAX_QUEUE = 200;
/** HTTP statuses worth retrying; any other 4xx means the server refuses the data for good. */
const RETRYABLE = new Set([0, 401, 408, 425, 429]);

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function isRetryable(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status !== "number") return true; // not an HTTP error (network, parse): try again later
  return status >= 500 || RETRYABLE.has(status);
}

export interface Outbox {
  pending(): OutboxEntry[];
  enqueue(entry: NewOutboxEntry): void;
  /** Sends the queue in order. Stops at the first retryable failure. Returns how many entries are still queued. */
  flush(repo: Repo): Promise<number>;
}

export function createOutbox(userId: string, store: Store | null = safeStorage()): Outbox {
  const key = OUTBOX_KEY_PREFIX + userId;
  let flushing: Promise<number> | null = null;

  const read = (): OutboxEntry[] => {
    try {
      const parsed: unknown = JSON.parse(store?.getItem(key) ?? "[]");
      return Array.isArray(parsed) ? (parsed as OutboxEntry[]) : [];
    } catch {
      return [];
    }
  };
  const write = (entries: OutboxEntry[]) => {
    try {
      if (!entries.length) store?.removeItem(key);
      else store?.setItem(key, JSON.stringify(entries));
    } catch {
      /* storage full or blocked: the in-flight attempt still runs, only the retry is lost */
    }
  };

  const send = (repo: Repo, e: OutboxEntry) =>
    e.kind === "session" ? repo.saveSession(e.record) : repo.upsertItemStates(e.courseId, e.items);

  async function run(repo: Repo): Promise<number> {
    for (;;) {
      const [head] = read();
      if (!head) return 0;
      try {
        await send(repo, head);
      } catch (error) {
        if (isRetryable(error)) return read().length;
      }
      write(read().filter((e) => e.key !== head.key)); // sent, or refused for good
    }
  }

  return {
    pending: read,
    enqueue(entry) {
      const next = [...read(), { ...entry, key: newId() } as OutboxEntry];
      write(next.slice(-MAX_QUEUE));
    },
    flush(repo) {
      flushing ??= run(repo).finally(() => { flushing = null; });
      return flushing;
    },
  };
}

function safeStorage(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export interface SessionSave {
  record: SessionRecord;
  /** Cards updated during the session, written once at its end. */
  itemStates: ItemStateInput[];
}

/** Queues the session (and its cards), then tries to send them. `synced` is false when something stays queued. */
export async function persistSession(repo: Repo, outbox: Outbox, save: SessionSave): Promise<{ synced: boolean }> {
  outbox.enqueue({ kind: "session", record: save.record });
  if (save.itemStates.length) outbox.enqueue({ kind: "itemStates", courseId: save.record.course_id, items: save.itemStates });
  return { synced: (await outbox.flush(repo)) === 0 };
}
