import { useSyncExternalStore } from "react";
import { useLoad } from "../admin/use-load";
import type { BuilderlabSession } from "../session";
import type { AccountStatus, OnboardingClient } from "./client";

/**
 * Whether the signed-in account must create an organization first, read from
 * `GET v1/auth/me` when the sign-in starts and again on `reload`. Absent while
 * signed out, while reading, or when the read failed: the screen then simply
 * is not offered, and the rest of the app works as before.
 */
export function useAccountStatus(
  client: OnboardingClient,
  session: BuilderlabSession,
): { status: AccountStatus | undefined; reload(): void } {
  const login = useSyncExternalStore(session.subscribe, session.snapshot);
  const subject =
    login.status === "signed-in" ? login.account?.subject : undefined;
  const { state, reload } = useLoad<AccountStatus | undefined>(
    (signal) =>
      subject === undefined
        ? Promise.resolve(undefined)
        : client.status(signal),
    subject ?? "",
  );
  return {
    status:
      subject !== undefined && state.kind === "ready" ? state.value : undefined,
    reload,
  };
}
