import { useEffect, useRef, useState } from "react";
import type { AdminClient } from "./client";
import { personLabel } from "./format";
import type { Person, Workspace } from "./schema";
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
    return person ? personLabel(person) : `Unknown person (${subject})`;
  };
}

/** Every workspace of the organization, for names and for finding owners. */
export function useAllWorkspaces(client: AdminClient, orgId: string) {
  return useLoad<Workspace[]>(async (signal) => {
    const all: Workspace[] = [];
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
