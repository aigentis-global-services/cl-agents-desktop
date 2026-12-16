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
import { ErrorLine, LoadFailure } from "./parts";
import type { Member, Person, Workspace } from "./schema";
import { useLoad, usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

type Role = "member" | "admin";
const ROLE_GROUP = [
  {
    label: "",
    options: [
      { value: "member", label: "Member" },
      { value: "admin", label: "Admin" },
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
        title={`Members of ${workspace.name}`}
        actions={
          <Button
            variant="prominent"
            disabled={readOnly}
            onClick={() => setAdding(true)}
          >
            <UsersPlusIcon size={16} aria-hidden="true" /> Add a member
          </Button>
        }
      />
      {readOnly && (
        <p role="status" className="m-0 text-body-sm">
          This workspace is being deleted. Restore it to change its members.
        </p>
      )}
      {failure !== undefined && <ErrorLine error={failure} />}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading members">
          <div className="min-h-16" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="members"
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<UsersPlusIcon size={24} aria-hidden="true" />}
          title="No members yet"
          description="Add the people who may run agents in this workspace."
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
                    <Badge tone="success">Default workspace</Badge>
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
                    Make default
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
                    {member.role === "admin" ? "Make member" : "Make admin"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={readOnly || busy === member.subject}
                  aria-label={`Remove ${personLabel(member)}`}
                  onClick={() => setRemoving(member)}
                >
                  Remove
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
            Show more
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
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={`Remove ${personLabel(member)}?`}
      description={`They will no longer be able to run agents in ${workspace.name}.`}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            Cancel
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
            Remove member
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
      title={`Add a member to ${workspace.name}`}
      description={
        directoryDown
          ? "The member directory isn’t available, so enter the account’s subject."
          : "Search your organization by name or email."
      }
      initialFocus={first}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          {directoryDown && (
            <Button
              variant="prominent"
              loading={pending}
              disabled={!subject.trim() || pending}
              onClick={() => void add(subject.trim())}
            >
              Add member
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <Select
          variant="field"
          label="Role"
          value={role}
          onValueChange={(value) =>
            setRole(value === "admin" ? "admin" : "member")
          }
          groups={ROLE_GROUP}
        />
        {directoryDown ? (
          <Field
            label="Account subject"
            description="The account’s identifier in Colmenis, exactly as it appears there."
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
              label="Search people"
              placeholder="Name or email"
              value={query}
              onValueChange={setQuery}
            />
            <div className="grid gap-2">
              {found.state.kind === "loading" && (
                <p className="m-0 text-body-sm text-subtle">Searching…</p>
              )}
              {found.state.kind === "ready" &&
                found.state.value.length === 0 && (
                  <p className="m-0 text-body-sm text-subtle">No one found.</p>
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
                        <Badge>Already a member</Badge>
                      ) : (
                        <Button
                          size="sm"
                          disabled={pending}
                          aria-label={`Add ${personLabel(person)}`}
                          onClick={() => void add(person.subject)}
                        >
                          Add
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
