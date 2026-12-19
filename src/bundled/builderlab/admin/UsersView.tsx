import { useEffect, useState } from "react";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { SearchField } from "../../../shared/design-system/ui/SearchField";
import { UsersIcon } from "../../../shared/design-system/icons";
import type { AdminClient } from "./client";
import {
  agentCount,
  date,
  dateTime,
  keycloakRoleLabel,
  spendMoney,
} from "./format";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { OrgUser, UsersPage } from "./schema";
import { usePagedList } from "./use-load";

/**
 * The people of the organization, read-only: their Keycloak roles as of their
 * last sign-in, the agents they own and what those spent this month. Roles are
 * changed in Keycloak; nothing here edits them.
 */
export function UsersView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const [query, setQuery] = useState("");
  // Search as the person types, after a short pause; the newest query wins.
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  // The period of the first page: every page reads the same month.
  const [spend, setSpend] = useState<UsersPage["spend"]>();
  const list = usePagedList(async (cursor, signal) => {
    const page = await client.listUsers(
      orgId,
      { cursor, query: search || undefined },
      signal,
    );
    if (!cursor) setSpend(page.spend);
    return page;
  }, `${orgId}|${search}`);

  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Users"
        subtitle="Everyone in your organization who has signed in to Colmenis, with their roles, the agents they own and what those agents spent this month."
      />
      <p className="m-0 text-caption text-subtle">
        Roles, administrator rights and revoked access are shown as of each
        person’s last sign-in. A change made in Keycloak appears here, and takes
        effect, at their next sign-in. People who haven’t signed in since your
        organization was set up in Colmenis aren’t listed.
      </p>
      {list.state.kind !== "failed" && (
        <SearchField
          label="Search people"
          placeholder="Name or email"
          value={query}
          onValueChange={setQuery}
        />
      )}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading users">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="users"
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<UsersIcon size={24} aria-hidden="true" />}
          title={search ? "No one matches" : "No users yet"}
          description={
            search
              ? "No one’s name or email starts with that."
              : "People appear here after they sign in to Colmenis with your organization."
          }
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.items.map((user) => (
            <UserRow key={user.subject} user={user} />
          ))}
        </ul>
      )}
      {list.hasMore && (
        <div>
          <Button
            loading={list.loadingMore}
            onClick={() => void list.loadMore()}
          >
            Show more
          </Button>
        </div>
      )}
      {list.moreError !== undefined && <ErrorLine error={list.moreError} />}
      {list.state.kind === "ready" && (
        <p className="m-0 text-caption text-subtle">
          {spend
            ? `Spend since ${date(spend.periodStart)}, as of ${dateTime(spend.asOf)}, includes agents that were deleted. Only calls through the Colmenis model gateway are counted.`
            : "This month’s spend isn’t available right now. Try again later."}
        </p>
      )}
    </div>
  );
}

function UserRow({ user }: { user: OrgUser }) {
  const revoked = user.accessRevokedAt !== null;
  return (
    <li className="grid gap-3 rounded-lg border border-default p-3">
      <div className="min-w-0">
        <p className="m-0 break-words text-label-sm">
          {user.name ?? user.email ?? user.subject}
        </p>
        {user.name && user.email && (
          <p className="m-0 break-words text-caption text-subtle">
            {user.email}
          </p>
        )}
        {(user.orgAdmin || revoked) && (
          <p className="m-0 mt-1 flex flex-wrap gap-2">
            {user.orgAdmin && <Badge>Organization administrator</Badge>}
            {revoked && <Badge>Access revoked</Badge>}
          </p>
        )}
      </div>
      <Facts
        items={[
          {
            label: "Roles",
            value:
              user.roles.length === 0 ? (
                "No Colmenis roles"
              ) : (
                <>
                  <span className="flex flex-wrap gap-1">
                    {user.roles.map((role) => (
                      <Badge key={role}>{keycloakRoleLabel(role)}</Badge>
                    ))}
                  </span>
                  <span className="block text-caption text-subtle">
                    {user.roles.join(", ")}
                  </span>
                </>
              ),
          },
          { label: "Last sign-in", value: dateTime(user.lastSignInAt) },
          { label: "Agents", value: agentCount(user.agents) },
          {
            label: "Spend this month",
            value:
              user.spendUsd === null
                ? "Not available"
                : spendMoney(user.spendUsd),
          },
        ]}
      />
      {revoked && (
        <p className="m-0 text-body-sm">
          Access revoked on {dateTime(user.accessRevokedAt)}. They can’t use
          Colmenis until they sign in again.
        </p>
      )}
    </li>
  );
}
