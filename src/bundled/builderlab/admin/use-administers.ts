import { useEffect, useState } from "react";
import type { AdminClient } from "./client";

/**
 * Whether the account administers at least one community, which is what
 * `orgs/list` lists for an account that is not an organization administrator:
 * the admin API names only the organizations the account administers, in
 * whole or in part. A courtesy for showing the panel's entry; the server
 * decides on every request. Nothing is read while `enabled` is false (an
 * organization administrator already has the entry, a signed-out one has no
 * credential), and a failed read offers nothing.
 */
export function useAdministersCommunity(
  client: Pick<AdminClient, "organizations">,
  subject: string | undefined,
  enabled: boolean,
): boolean {
  const [found, setFound] = useState<string>();
  useEffect(() => {
    if (!enabled || !subject) return;
    const controller = new AbortController();
    void client.organizations(controller.signal).then(
      (list) => {
        if (!controller.signal.aborted && list.length > 0) setFound(subject);
      },
      () => {},
    );
    return () => controller.abort();
  }, [client, subject, enabled]);
  return enabled && subject !== undefined && found === subject;
}
