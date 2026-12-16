import { useCallback, useEffect, useRef, useState } from "react";

/** One write at a time for a form: its pending state and its failure. The
 * write is dropped, not cancelled on the server, when the form goes away. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const run = useCallback(
    async (write: (signal: AbortSignal) => Promise<void>): Promise<boolean> => {
      const signal = lifetime.current.signal;
      setPending(true);
      setError(undefined);
      try {
        await write(signal);
        return true;
      } catch (failure) {
        if (!signal.aborted) setError(failure);
        return false;
      } finally {
        if (!signal.aborted) setPending(false);
      }
    },
    [],
  );
  return { pending, error, run, clearError: () => setError(undefined) };
}

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * The idempotency key of a create. A retry of the same request, such as after
 * a lost reply, must carry the same key; a changed request needs a new one
 * (the server refuses a key reused with a different body). Two requests are the
 * same when their canonical bodies hash alike. Only that hash is kept, in
 * memory, never the body: it may hold a secret.
 */
export function useIdempotencyKey() {
  const attempt = useRef<{ key: string; digest: string }>(undefined);
  return {
    async keyFor(body: unknown): Promise<string> {
      const next = await digest(JSON.stringify(body));
      if (attempt.current?.digest !== next)
        attempt.current = { key: crypto.randomUUID(), digest: next };
      return attempt.current.key;
    },
    /** After a success, the next create is a new one. */
    forget() {
      attempt.current = undefined;
    },
  };
}
