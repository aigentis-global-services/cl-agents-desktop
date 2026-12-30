import { useEffect, useRef, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import type { AdminClient } from "./client";
import { commonText } from "./common-text";
import { personLabel } from "./format";
import type { OrgUser, Person, Workspace } from "./schema";
import { useLoad } from "./use-load";

/**
 * Names for the owners of agents. The contract's agent carries only the
 * owner's subject; the members of its workspace carry names, and an owner is
 * always a member of the workspace the agent runs in. Each workspace is read
 * once, and a workspace that fails to read just leaves its owners unnamed.
 */
export function useOwnerNames(
  client: AdminClient,
  orgId: string,
  workspaceIds: readonly string[],
) {
  const [people, setPeople] = useState<ReadonlyMap<string, Person>>(new Map());
  const done = useRef(new Set<string>());
  const key = [...new Set(workspaceIds)].sort().join(",");
  useEffect(() => {
    const controller = new AbortController();
    const todo = key.split(",").filter((id) => id && !done.current.has(id));
    for (const workspaceId of todo)
      void (async () => {
        const found: Person[] = [];
        let cursor: string | undefined;
        do {
          const page = await client.listMembers(
            orgId,
            workspaceId,
            { cursor, limit: 100 },
            controller.signal,
          );
          found.push(...page.items);
          cursor = page.nextCursor;
        } while (cursor);
        done.current.add(workspaceId);
        setPeople((previous) => {
          const next = new Map(previous);
          for (const person of found) next.set(person.subject, person);
          return next;
        });
      })().catch(() => {
        /* Unnamed owners show their subject. */
      });
    return () => controller.abort();
  }, [client, orgId, key]);
  return (subject: string) => {
    const person = people.get(subject);
    return person
      ? personLabel(person)
      : activeIntl().formatMessage(commonText.unknownPerson, { subject });
  };
}

/** Every workspace of the organization, for names and for finding owners. */
export function useAllWorkspaces(
  client: AdminClient,
  orgId: string,
  enabled = true,
) {
  return useLoad<Workspace[]>(async (signal) => {
    const all: Workspace[] = [];
    if (!enabled) return all;
    let cursor: string | undefined;
    do {
      const page = await client.listWorkspaces(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  }, orgId);
}

/**
 * Names for the owners of local agents. Most of them are in no workspace, so
 * the organization's people are read first; an owner not found there, or a
 * people list that cannot be read, falls back to `fallback`.
 */
export function useUserNames(
  client: AdminClient,
  orgId: string,
  fallback: (subject: string) => string,
) {
  const users = useLoad<ReadonlyMap<string, OrgUser>>(async (signal) => {
    const found = new Map<string, OrgUser>();
    let cursor: string | undefined;
    do {
      const page = await client.listUsers(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      for (const user of page.items) found.set(user.subject, user);
      cursor = page.nextCursor;
    } while (cursor);
    return found;
  }, orgId);
  const known = users.state.kind === "ready" ? users.state.value : undefined;
  return (subject: string) => {
    const user = known?.get(subject);
    return user ? personLabel(user) : fallback(subject);
  };
}
