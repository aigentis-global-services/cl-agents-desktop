import { useEffect, useRef, useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Field } from "../../../shared/design-system/ui/Field";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { Input } from "../../../shared/design-system/ui/Input";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { SearchField } from "../../../shared/design-system/ui/SearchField";
import { Select } from "../../../shared/design-system/ui/Select";
import { UsersPlusIcon } from "../../../shared/design-system/icons";
import { AdminApiError, type AdminClient } from "./client";
import { personLabel, roleLabel } from "./format";
import { commonText } from "./common-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Member, Person, Workspace } from "./schema";
import { useLoad, usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const membersText = plain(
  defineMessages({
    title: { id: "admin.members.title", defaultMessage: "Members of {name}" },
    addMember: {
      id: "admin.members.addMember",
      defaultMessage: "Add a member",
    },
    deleting: {
      id: "admin.members.deleting",
      defaultMessage:
        "This community is being deleted. Restore it to change its members.",
    },
    loading: { id: "admin.members.loading", defaultMessage: "Loading members" },
    loadWhat: { id: "admin.members.loadWhat", defaultMessage: "members" },
    emptyTitle: {
      id: "admin.members.emptyTitle",
      defaultMessage: "No members yet",
    },
    emptyDescription: {
      id: "admin.members.emptyDescription",
      defaultMessage: "Add the people who may run agents in this community.",
    },
    defaultCommunity: {
      id: "admin.members.defaultCommunity",
      defaultMessage: "Default community",
    },
    makeDefault: {
      id: "admin.members.makeDefault",
      defaultMessage: "Make default",
    },
    makeMember: {
      id: "admin.members.makeMember",
      defaultMessage: "Make member",
    },
    makeAdmin: { id: "admin.members.makeAdmin", defaultMessage: "Make admin" },
    removeAria: {
      id: "admin.members.removeAria",
      defaultMessage: "Remove {name}",
    },
    removeTitle: {
      id: "admin.members.removeTitle",
      defaultMessage: "Remove {name}?",
    },
    removeDescription: {
      id: "admin.members.removeDescription",
      defaultMessage:
        "They will no longer be able to run agents in {community}.",
    },
    removeConfirm: {
      id: "admin.members.removeConfirm",
      defaultMessage: "Remove member",
    },
    addTitle: {
      id: "admin.members.addTitle",
      defaultMessage: "Add a member to {name}",
    },
    directoryDown: {
      id: "admin.members.directoryDown",
      defaultMessage:
        "The member directory isn’t available, so enter the account’s subject.",
    },
    directorySearch: {
      id: "admin.members.directorySearch",
      defaultMessage: "Search your organization by name or email.",
    },
    addMemberConfirm: {
      id: "admin.members.addMemberConfirm",
      defaultMessage: "Add member",
    },
    accountSubject: {
      id: "admin.members.accountSubject",
      defaultMessage: "Account subject",
    },
    accountSubjectHint: {
      id: "admin.members.accountSubjectHint",
      defaultMessage:
        "The account’s identifier in Colmenis, exactly as it appears there.",
    },
    searching: { id: "admin.members.searching", defaultMessage: "Searching…" },
    noOneFound: {
      id: "admin.members.noOneFound",
      defaultMessage: "No one found.",
    },
    alreadyMember: {
      id: "admin.members.alreadyMember",
      defaultMessage: "Already a member",
    },
    addAria: { id: "admin.members.addAria", defaultMessage: "Add {name}" },
  }),
);

type Role = "member" | "admin";
const roleGroup = () => [
  {
    label: "",
    options: [
      { value: "member", label: roleLabel("member") },
      { value: "admin", label: roleLabel("admin") },
    ],
  },
];

/** The accounts in one workspace: add, change a role, make it their default, remove. */
export function MembersView({
  client,
  orgId,
  workspace,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  workspace: Workspace;
  /** Member counts changed; the workspace list should read them again. */
  onChanged(): void;
}) {
  const intl = activeIntl();
  const list = usePagedList(
    (cursor, signal) =>
      client.listMembers(orgId, workspace.workspaceId, { cursor }, signal),
    workspace.workspaceId,
  );
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Member>();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState<string>();
  const act = async (
    subject: string,
    write: (signal: AbortSignal) => Promise<unknown>,
  ) => {
    setBusy(subject);
    setFailure(undefined);
    try {
      await write(new AbortController().signal);
      list.reload();
      onChanged();
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(undefined);
    }
  };
  const readOnly = workspace.status !== "active";
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(membersText.title, { name: workspace.name })}
        actions={
          <Button
            variant="prominent"
            disabled={readOnly}
            onClick={() => setAdding(true)}
          >
            <UsersPlusIcon size={16} aria-hidden="true" />{" "}
            {intl.formatMessage(membersText.addMember)}
          </Button>
        }
      />
      {readOnly && (
        <p role="status" className="m-0 text-body-sm">
          {intl.formatMessage(membersText.deleting)}
        </p>
      )}
      {failure !== undefined && <ErrorLine error={failure} />}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(membersText.loading)}>
          <div className="min-h-16" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(membersText.loadWhat)}
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<UsersPlusIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(membersText.emptyTitle)}
          description={intl.formatMessage(membersText.emptyDescription)}
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.items.map((member) => (
            <li
              key={member.subject}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-default p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="m-0 break-words text-label-sm">
                  {personLabel(member)}
                </p>
                <p className="m-0 flex flex-wrap gap-2 text-caption text-subtle">
                  <Badge>{roleLabel(member.role)}</Badge>
                  {member.isDefault && (
                    <Badge tone="success">
                      {intl.formatMessage(membersText.defaultCommunity)}
                    </Badge>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!member.isDefault && (
                  <Button
                    size="sm"
                    disabled={readOnly || busy === member.subject}
                    onClick={() =>
                      void act(member.subject, (signal) =>
                        client.setDefaultWorkspace(
                          orgId,
                          member.subject,
                          workspace.workspaceId,
                          signal,
                        ),
                      )
                    }
                  >
                    {intl.formatMessage(membersText.makeDefault)}
                  </Button>
                )}
                {member.role !== "unknown" && (
                  <Button
                    size="sm"
                    disabled={readOnly || busy === member.subject}
                    onClick={() =>
                      void act(member.subject, (signal) =>
                        client.updateMember(
                          orgId,
                          workspace.workspaceId,
                          member.subject,
                          member.role === "admin" ? "member" : "admin",
                          signal,
                        ),
                      )
                    }
                  >
                    {member.role === "admin"
                      ? intl.formatMessage(membersText.makeMember)
                      : intl.formatMessage(membersText.makeAdmin)}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={readOnly || busy === member.subject}
                  aria-label={intl.formatMessage(membersText.removeAria, {
                    name: personLabel(member),
                  })}
                  onClick={() => setRemoving(member)}
                >
                  {intl.formatMessage(commonText.remove)}
                </Button>
              </div>
            </li>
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
      {adding && (
        <AddMember
          client={client}
          orgId={orgId}
          workspace={workspace}
          existing={list.items.map((m) => m.subject)}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            list.reload();
            onChanged();
          }}
        />
      )}
      {removing && (
        <RemoveMember
          client={client}
          orgId={orgId}
          workspace={workspace}
          member={removing}
          onClose={() => setRemoving(undefined)}
          onRemoved={() => {
            setRemoving(undefined);
            list.reload();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function RemoveMember({
  client,
  orgId,
  workspace,
  member,
  onClose,
  onRemoved,
}: {
  client: AdminClient;
  orgId: string;
  workspace: Workspace;
  member: Member;
  onClose(): void;
  onRemoved(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(membersText.removeTitle, {
        name: personLabel(member),
      })}
      description={intl.formatMessage(membersText.removeDescription, {
        community: workspace.name,
      })}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                await client.removeMember(
                  orgId,
                  workspace.workspaceId,
                  member.subject,
                  signal,
                );
              }).then((done) => done && onRemoved())
            }
          >
            {intl.formatMessage(membersText.removeConfirm)}
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}

/** Finds an account in the organization's directory; without one, takes its subject. */
function AddMember({
  client,
  orgId,
  workspace,
  existing,
  onClose,
  onAdded,
}: {
  client: AdminClient;
  orgId: string;
  workspace: Workspace;
  existing: readonly string[];
  onClose(): void;
  onAdded(): void;
}) {
  const intl = activeIntl();
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [directoryDown, setDirectoryDown] = useState(false);
  const { pending, error, run } = useSubmit();
  // Search as the person types, after a short pause; the newest query wins.
  const found = useLoad<Person[]>(async (signal) => {
    if (directoryDown) return [];
    await new Promise((resolve) => setTimeout(resolve, query ? 250 : 0));
    signal.throwIfAborted();
    return (await client.searchDirectory(orgId, query.trim(), {}, signal))
      .items;
  }, `${query}|${directoryDown}`);
  useEffect(() => {
    if (
      found.state.kind === "failed" &&
      found.state.error instanceof AdminApiError &&
      ["directory_unavailable", "api_unavailable"].includes(
        found.state.error.code,
      )
    )
      setDirectoryDown(true);
  }, [found.state]);
  const add = (who: string) =>
    run(async (signal) => {
      await client.addMember(orgId, workspace.workspaceId, who, role, signal);
    }).then((done) => done && onAdded());
  const first = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="default"
      preventClose={pending}
      title={intl.formatMessage(membersText.addTitle, { name: workspace.name })}
      description={
        directoryDown
          ? intl.formatMessage(membersText.directoryDown)
          : intl.formatMessage(membersText.directorySearch)
      }
      initialFocus={first}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          {directoryDown && (
            <Button
              variant="prominent"
              loading={pending}
              disabled={!subject.trim() || pending}
              onClick={() => void add(subject.trim())}
            >
              {intl.formatMessage(membersText.addMemberConfirm)}
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <Select
          variant="field"
          label={intl.formatMessage(commonText.role)}
          value={role}
          onValueChange={(value) =>
            setRole(value === "admin" ? "admin" : "member")
          }
          groups={roleGroup()}
        />
        {directoryDown ? (
          <Field
            label={intl.formatMessage(membersText.accountSubject)}
            description={intl.formatMessage(membersText.accountSubjectHint)}
          >
            <Input
              ref={first}
              autoComplete="off"
              spellCheck={false}
              value={subject}
              onValueChange={setSubject}
            />
          </Field>
        ) : (
          <>
            <SearchField
              inputRef={first}
              label={intl.formatMessage(commonText.searchPeople)}
              placeholder={intl.formatMessage(commonText.nameOrEmail)}
              value={query}
              onValueChange={setQuery}
            />
            <div className="grid gap-2">
              {found.state.kind === "loading" && (
                <p className="m-0 text-body-sm text-subtle">
                  {intl.formatMessage(membersText.searching)}
                </p>
              )}
              {found.state.kind === "ready" &&
                found.state.value.length === 0 && (
                  <p className="m-0 text-body-sm text-subtle">
                    {intl.formatMessage(membersText.noOneFound)}
                  </p>
                )}
              {found.state.kind === "failed" && !directoryDown && (
                <ErrorLine error={found.state.error} />
              )}
              {found.state.kind === "ready" && (
                <ul className="m-0 grid list-none gap-2 p-0">
                  {found.state.value.map((person) => (
                    <li
                      key={person.subject}
                      className="flex items-center gap-3 rounded-lg border border-default p-2"
                    >
                      <span className="min-w-0 flex-1 break-words text-body-sm">
                        {personLabel(person)}
                      </span>
                      {existing.includes(person.subject) ? (
                        <Badge>
                          {intl.formatMessage(membersText.alreadyMember)}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          disabled={pending}
                          aria-label={intl.formatMessage(membersText.addAria, {
                            name: personLabel(person),
                          })}
                          onClick={() => void add(person.subject)}
                        >
                          {intl.formatMessage(commonText.add)}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
        {error !== undefined && <ErrorLine error={error} />}
      </div>
    </Dialog>
  );
}
