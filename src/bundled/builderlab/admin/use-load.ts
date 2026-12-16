import { useCallback, useEffect, useRef, useState } from "react";
import type { Page } from "./schema";

export type Loaded<T> =
  | { kind: "loading" }
  | { kind: "ready"; value: T }
  | { kind: "failed"; error: unknown };

const aborted = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

/** Runs `load` when `key` changes and on `reload`, and drops a late answer. A
 * reload keeps the value on screen until the new one arrives. */
export function useLoad<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string,
) {
  const [state, setState] = useState<Loaded<T>>({ kind: "loading" });
  const [round, setRound] = useState(0);
  const latest = useRef(load);
  latest.current = load;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` and `round` are the triggers.
  useEffect(() => {
    const controller = new AbortController();
    setState((previous) =>
      previous.kind === "ready" ? previous : { kind: "loading" },
    );
    latest.current(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setState({ kind: "ready", value });
      },
      (error: unknown) => {
        if (!aborted(error) && !controller.signal.aborted)
          setState({ kind: "failed", error });
      },
    );
    return () => controller.abort();
  }, [key, round]);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { state, reload, set: setState };
}

/** A paginated list that follows `next_cursor` on request. */
export function usePagedList<T>(
  fetchPage: (
    cursor: string | undefined,
    signal: AbortSignal,
  ) => Promise<Page<T>>,
  key: string,
) {
  const first = useLoad((signal) => fetchPage(undefined, signal), key);
  const head = first.state.kind === "ready" ? first.state.value : undefined;
  // Pages after the first belong to the first page they followed.
  const [after, setAfter] = useState<{
    head: Page<T> | undefined;
    items: T[];
    next: string | undefined;
  }>();
  const appended = after?.head === head ? after : undefined;
  const next = appended ? appended.next : head?.nextCursor;
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>();
  const latest = useRef(fetchPage);
  latest.current = fetchPage;
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const loadMore = useCallback(async () => {
    const signal = lifetime.current.signal;
    if (!next) return;
    setLoadingMore(true);
    setMoreError(undefined);
    try {
      const page = await latest.current(next, signal);
      if (signal.aborted) return;
      setAfter((previous) => ({
        head,
        items: [
          ...(previous && previous.head === head ? previous.items : []),
          ...page.items,
        ],
        next: page.nextCursor,
      }));
    } catch (error) {
      if (!aborted(error) && !signal.aborted) setMoreError(error);
    } finally {
      if (!signal.aborted) setLoadingMore(false);
    }
  }, [next, head]);
  return {
    state: first.state,
    items: head ? [...head.items, ...(appended?.items ?? [])] : [],
    hasMore: next !== undefined,
    loadMore,
    loadingMore,
    moreError,
    reload: first.reload,
  };
}
