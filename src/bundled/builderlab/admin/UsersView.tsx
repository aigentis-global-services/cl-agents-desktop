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
import { commonText } from "./common-text";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { OrgUser, UsersPage } from "./schema";
import { usePagedList } from "./use-load";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const usersText = plain(
  defineMessages({
    title: { id: "admin.users.title", defaultMessage: "Users" },
    subtitle: {
      id: "admin.users.subtitle",
      defaultMessage:
        "Everyone in your organization who has signed in to Colmenis, with their roles, the agents they own and what those agents spent this month.",
    },
    note: {
      id: "admin.users.note",
      defaultMessage:
        "Roles, administrator rights and revoked access are shown as of each person’s last sign-in. A change made in Keycloak appears here, and takes effect, at their next sign-in. People who haven’t signed in since your organization was set up in Colmenis aren’t listed.",
    },
    loading: { id: "admin.users.loading", defaultMessage: "Loading users" },
    loadWhat: { id: "admin.users.loadWhat", defaultMessage: "users" },
    noMatchTitle: {
      id: "admin.users.noMatchTitle",
      defaultMessage: "No one matches",
    },
    noneTitle: { id: "admin.users.noneTitle", defaultMessage: "No users yet" },
    noMatchDescription: {
      id: "admin.users.noMatchDescription",
      defaultMessage: "No one’s name or email starts with that.",
    },
    noneDescription: {
      id: "admin.users.noneDescription",
      defaultMessage:
        "People appear here after they sign in to Colmenis with your organization.",
    },
    spendSince: {
      id: "admin.users.spendSince",
      defaultMessage:
        "Spend since {since}, as of {asOf}, includes agents that were deleted. Only calls through the Colmenis model gateway are counted.",
    },
    spendUnavailable: {
      id: "admin.users.spendUnavailable",
      defaultMessage:
        "This month’s spend isn’t available right now. Try again later.",
    },
    orgAdmin: {
      id: "admin.users.orgAdmin",
      defaultMessage: "Organization administrator",
    },
    accessRevoked: {
      id: "admin.users.accessRevoked",
      defaultMessage: "Access revoked",
    },
    roles: { id: "admin.users.roles", defaultMessage: "Roles" },
    noRoles: { id: "admin.users.noRoles", defaultMessage: "No Colmenis roles" },
    lastSignIn: {
      id: "admin.users.lastSignIn",
      defaultMessage: "Last sign-in",
    },
    revokedOn: {
      id: "admin.users.revokedOn",
      defaultMessage:
        "Access revoked on {date}. They can’t use Colmenis until they sign in again.",
    },
  }),
);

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
  const intl = activeIntl();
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
        title={intl.formatMessage(usersText.title)}
        subtitle={intl.formatMessage(usersText.subtitle)}
      />
      <p className="m-0 text-caption text-subtle">
        {intl.formatMessage(usersText.note)}
      </p>
      {list.state.kind !== "failed" && (
        <SearchField
          label={intl.formatMessage(commonText.searchPeople)}
          placeholder={intl.formatMessage(commonText.nameOrEmail)}
          value={query}
          onValueChange={setQuery}
        />
      )}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(usersText.loading)}>
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(usersText.loadWhat)}
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<UsersIcon size={24} aria-hidden="true" />}
          title={
            search
              ? intl.formatMessage(usersText.noMatchTitle)
              : intl.formatMessage(usersText.noneTitle)
          }
          description={
            search
              ? intl.formatMessage(usersText.noMatchDescription)
              : intl.formatMessage(usersText.noneDescription)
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
            {intl.formatMessage(commonText.showMore)}
          </Button>
        </div>
      )}
      {list.moreError !== undefined && <ErrorLine error={list.moreError} />}
      {list.state.kind === "ready" && (
        <p className="m-0 text-caption text-subtle">
          {spend
            ? intl.formatMessage(usersText.spendSince, {
                since: date(spend.periodStart),
                asOf: dateTime(spend.asOf),
              })
            : intl.formatMessage(usersText.spendUnavailable)}
        </p>
      )}
    </div>
  );
}

function UserRow({ user }: { user: OrgUser }) {
  const intl = activeIntl();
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
            {user.orgAdmin && (
              <Badge>{intl.formatMessage(usersText.orgAdmin)}</Badge>
            )}
            {revoked && (
              <Badge>{intl.formatMessage(usersText.accessRevoked)}</Badge>
            )}
          </p>
        )}
      </div>
      <Facts
        items={[
          {
            label: intl.formatMessage(usersText.roles),
            value:
              user.roles.length === 0 ? (
                intl.formatMessage(usersText.noRoles)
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
          {
            label: intl.formatMessage(usersText.lastSignIn),
            value: dateTime(user.lastSignInAt),
          },
          {
            label: intl.formatMessage(commonText.agents),
            value: agentCount(user.agents),
          },
          {
            label: intl.formatMessage(commonText.spendThisMonth),
            value:
              user.spendUsd === null
                ? intl.formatMessage(commonText.notAvailable)
                : spendMoney(user.spendUsd),
          },
        ]}
      />
      {revoked && (
        <p className="m-0 text-body-sm">
          {intl.formatMessage(usersText.revokedOn, {
            date: dateTime(user.accessRevokedAt),
          })}
        </p>
      )}
    </li>
  );
}
