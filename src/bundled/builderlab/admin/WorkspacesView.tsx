import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import {
  CaretLeftIcon,
  FolderSimpleIcon,
  PlusIcon,
} from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import { date, harnessLabel, workspaceStatusLabel } from "./format";
import { MembersView } from "./MembersView";
import { ErrorLine, LoadFailure } from "./parts";
import type { Connection, Workspace } from "./schema";
import { useLoad, usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";
import { WorkspaceForm } from "./WorkspaceForm";

type Dialogs =
  | { kind: "create" }
  | { kind: "edit"; workspace: Workspace; notice?: string }
  | { kind: "delete"; workspace: Workspace };

/** Workspaces: list, create, edit, delete and restore, and each one's members. */
export function WorkspacesView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const list = usePagedList(
    (cursor, signal) => client.listWorkspaces(orgId, { cursor }, signal),
    orgId,
  );
  // The form offers these connections, so it waits for them.
  const connections = useLoad<Connection[]>(async (signal) => {
    const all: Connection[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.listConnections(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  }, orgId);
  const [dialog, setDialog] = useState<Dialogs>();
  const [membersOf, setMembersOf] = useState<string>();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState<string>();
  const restore = async (workspace: Workspace) => {
    setBusy(workspace.workspaceId);
    setFailure(undefined);
    try {
      await client.restoreWorkspace(
        orgId,
        workspace.workspaceId,
        new AbortController().signal,
      );
      list.reload();
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(undefined);
    }
  };

  const open = membersOf
    ? list.items.find((w) => w.workspaceId === membersOf)
    : undefined;
  if (open)
    return (
      <div className="grid gap-4">
        <div>
          <Button variant="ghost" onClick={() => setMembersOf(undefined)}>
            <CaretLeftIcon size={16} aria-hidden="true" /> Back to communities
          </Button>
        </div>
        <MembersView
          client={client}
          orgId={orgId}
          workspace={open}
          onChanged={list.reload}
        />
      </div>
    );

  const canCreate =
    connections.state.kind === "ready" && connections.state.value.length > 0;
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Communities"
        subtitle="Where agents run. Each has its own members, harnesses and model access."
        actions={
          <Button
            variant="prominent"
            disabled={!canCreate}
            onClick={() => setDialog({ kind: "create" })}
          >
            <PlusIcon size={16} aria-hidden="true" /> New community
          </Button>
        }
      />
      {failure !== undefined && <ErrorLine error={failure} />}
      {connections.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          Model connections couldn’t be loaded, so communities can’t be created
          or edited right now.
        </p>
      )}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading communities">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="communities"
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<FolderSimpleIcon size={24} aria-hidden="true" />}
          title="No communities yet"
          description="Create a community so people can run agents on the server."
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.items.map((workspace) => {
            const deleting = workspace.status === "deleting";
            const model = workspace.defaultModel?.modelId;
            return (
              <li key={workspace.workspaceId}>
                <ManagementRow
                  icon={<FolderSimpleIcon size={20} />}
                  title={workspace.name}
                  detail={[
                    workspace.allowedHarnesses.map(harnessLabel).join(", "),
                    model,
                    `${workspace.agentCount} ${workspace.agentCount === 1 ? "agent" : "agents"}`,
                    `${workspace.memberCount} ${workspace.memberCount === 1 ? "member" : "members"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  status={
                    deleting
                      ? `${workspaceStatusLabel(workspace.status)}${
                          workspace.purgeAfter
                            ? `, removed after ${date(workspace.purgeAfter)}`
                            : ""
                        }`
                      : workspace.status === "unknown"
                        ? workspaceStatusLabel("unknown")
                        : undefined
                  }
                  actions={
                    <>
                      <Button
                        size="sm"
                        aria-label={`Members of ${workspace.name}`}
                        onClick={() => setMembersOf(workspace.workspaceId)}
                      >
                        Members
                      </Button>
                      {deleting ? (
                        <Button
                          size="sm"
                          aria-label={`Restore ${workspace.name}`}
                          loading={busy === workspace.workspaceId}
                          onClick={() => void restore(workspace)}
                        >
                          Restore
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            aria-label={`Edit ${workspace.name}`}
                            disabled={!canCreate}
                            onClick={() =>
                              setDialog({ kind: "edit", workspace })
                            }
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            aria-label={`Delete ${workspace.name}`}
                            onClick={() =>
                              setDialog({ kind: "delete", workspace })
                            }
                          >
                            Delete
                          </Button>
                        </>
                      )}
                    </>
                  }
                />
              </li>
            );
          })}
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
      {dialog &&
        dialog.kind !== "delete" &&
        connections.state.kind === "ready" && (
          <WorkspaceForm
            key={
              dialog.kind === "edit"
                ? `${dialog.workspace.workspaceId}:${dialog.workspace.revision}`
                : "create"
            }
            client={client}
            orgId={orgId}
            workspace={dialog.kind === "edit" ? dialog.workspace : undefined}
            notice={dialog.kind === "edit" ? dialog.notice : undefined}
            connections={connections.state.value}
            onClose={() => setDialog(undefined)}
            onSaved={() => {
              setDialog(undefined);
              list.reload();
            }}
            onLatest={(latest) => {
              list.reload();
              setDialog({
                kind: "edit",
                workspace: latest,
                notice:
                  "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
              });
            }}
          />
        )}
      {dialog?.kind === "delete" && (
        <DeleteWorkspace
          client={client}
          orgId={orgId}
          workspace={dialog.workspace}
          onClose={() => setDialog(undefined)}
          onDeleted={() => {
            setDialog(undefined);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function DeleteWorkspace({
  client,
  orgId,
  workspace,
  onClose,
  onDeleted,
}: {
  client: AdminClient;
  orgId: string;
  workspace: Workspace;
  onClose(): void;
  onDeleted(): void;
}) {
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={`Delete ${workspace.name}?`}
      description="Its files are kept for 30 days and then removed for good. Until then you can restore it. Its members stay listed but can’t use it."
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
                await client.deleteWorkspace(
                  orgId,
                  workspace.workspaceId,
                  signal,
                );
              }).then((done) => done && onDeleted())
            }
          >
            Delete community
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
